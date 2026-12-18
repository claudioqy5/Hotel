using HotelPms.Api.DTOs;
using HotelPms.Api.Data;
using HotelPms.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HotelPms.Api.Services;

public class ServicioFolios
{
    private readonly ContextoHotel _contexto;
    private readonly ServicioAuditoria _auditoria;
    private readonly ServicioCaja _caja;
    private readonly IConfiguration _configuracion;

    public ServicioFolios(
        ContextoHotel contexto,
        ServicioAuditoria auditoria,
        ServicioCaja caja,
        IConfiguration configuracion)
    {
        _contexto = contexto;
        _auditoria = auditoria;
        _caja = caja;
        _configuracion = configuracion;
    }

    public async Task RecalcularTotalesAsync(int folioId)
    {
        var folio = await _contexto.Folios.FirstOrDefaultAsync(f => f.FolioId == folioId)
            ?? throw new ExcepcionNegocio("Folio no encontrado.", 404);

        var cargosActivos = await _contexto.FolioCargos
            .Where(c => c.FolioId == folioId && !c.Anulado)
            .ToListAsync();

        var pagosActivos = await _contexto.Pagos
            .Where(p => p.FolioId == folioId && !p.Anulado)
            .ToListAsync();

        folio.TotalCargos = Math.Round(cargosActivos.Sum(c => (c.Cantidad * c.PrecioUnitario) - c.Descuento), 2);
        folio.TotalPagos = Math.Round(pagosActivos.Sum(p => Math.Round(p.MontoOriginal * p.TipoCambio, 2)), 2);

        if (!_contexto.Database.IsSqlServer())
            folio.SaldoPendiente = Math.Round(folio.TotalCargos - folio.TotalPagos, 2);

        await _contexto.SaveChangesAsync();
    }

    public async Task<FolioCargo> AgregarCargoAsync(int folioId, int usuarioId, SolicitudAgregarCargo solicitud)
    {
        var folio = await _contexto.Folios.FirstOrDefaultAsync(f => f.FolioId == folioId)
            ?? throw new ExcepcionNegocio("Folio no encontrado.", 404);

        if (folio.Estado != "ABIERTO")
            throw new ExcepcionNegocio("Solo se pueden agregar cargos a un folio ABIERTO.");

        if (solicitud.Cantidad <= 0 || solicitud.PrecioUnitario < 0 || solicitud.Descuento < 0)
            throw new ExcepcionNegocio("Cantidad, precio unitario y descuento deben tener valores válidos.");

        var subtotal = Math.Round((solicitud.Cantidad * solicitud.PrecioUnitario) - solicitud.Descuento, 2);
        if (subtotal < 0)
            throw new ExcepcionNegocio("El descuento no puede superar el total del cargo.");

        var cargo = new FolioCargo
        {
            FolioId = folioId,
            ProductoId = solicitud.ProductoId,
            UsuarioId = usuarioId,
            TipoCargo = solicitud.TipoCargo,
            Descripcion = solicitud.Descripcion.Trim(),
            Cantidad = solicitud.Cantidad,
            PrecioUnitario = solicitud.PrecioUnitario,
            Descuento = solicitud.Descuento,
            Subtotal = subtotal,
            FechaCargo = DateTime.Now,
            Anulado = false
        };

        _contexto.FolioCargos.Add(cargo);
        await _contexto.SaveChangesAsync();
        await RecalcularTotalesAsync(folioId);

        if (solicitud.Descuento > 0)
        {
            await _auditoria.RegistrarAsync(
                usuarioId,
                "FolioCargos",
                cargo.FolioCargoId.ToString(),
                "DESCUENTO",
                $"Cargo '{cargo.Descripcion}' con descuento de {solicitud.Descuento:N2} en Folio #{folioId}");
        }

        return cargo;
    }

    public async Task<FolioCargo> AplicarDescuentoCargoAsync(int folioCargoId, int usuarioId, SolicitudDescuentoCargo solicitud)
    {
        var cargo = await _contexto.FolioCargos
            .Include(c => c.Folio)
            .Include(c => c.Comprobante)
            .FirstOrDefaultAsync(c => c.FolioCargoId == folioCargoId)
            ?? throw new ExcepcionNegocio("Cargo no encontrado.", 404);

        if (cargo.Anulado)
            throw new ExcepcionNegocio("No se puede aplicar descuento a un cargo anulado.");

        if (cargo.Comprobante != null && cargo.Comprobante.Estado == "EMITIDO")
            throw new ExcepcionNegocio($"Este cargo ya tiene el comprobante {cargo.Comprobante.Serie}-{cargo.Comprobante.Numero:D6} emitido. Anule primero el comprobante para modificarlo.");

        if (cargo.Folio?.Estado != "ABIERTO")
            throw new ExcepcionNegocio("El folio no está abierto.");

        if (solicitud.Descuento < 0 || solicitud.Descuento > cargo.Cantidad * cargo.PrecioUnitario)
            throw new ExcepcionNegocio("Monto de descuento inválido.");

        var descuentoAnterior = cargo.Descuento;
        cargo.Descuento = solicitud.Descuento;
        await _contexto.SaveChangesAsync();
        await RecalcularTotalesAsync(cargo.FolioId);

        await _auditoria.RegistrarAsync(
            usuarioId,
            "FolioCargos",
            cargo.FolioCargoId.ToString(),
            "DESCUENTO",
            $"Descuento actualizado de {descuentoAnterior:N2} a {solicitud.Descuento:N2}. Motivo: {solicitud.Motivo ?? "Sin motivo"}");

        return cargo;
    }

    public async Task AnularCargoAsync(int folioCargoId, int usuarioId, string motivo)
    {
        var cargo = await _contexto.FolioCargos
            .Include(c => c.Folio)
            .Include(c => c.Comprobante)
            .FirstOrDefaultAsync(c => c.FolioCargoId == folioCargoId)
            ?? throw new ExcepcionNegocio("Cargo no encontrado.", 404);

        if (cargo.Anulado)
            throw new ExcepcionNegocio("El cargo ya está anulado.");

        if (cargo.Comprobante != null && cargo.Comprobante.Estado == "EMITIDO")
            throw new ExcepcionNegocio($"Este cargo ya tiene el comprobante {cargo.Comprobante.Serie}-{cargo.Comprobante.Numero:D6} emitido. Anule primero el comprobante para anular el cargo.");

        if (cargo.Folio?.Estado == "ANULADO")
            throw new ExcepcionNegocio("El folio está anulado.");

        cargo.Anulado = true;
        await _contexto.SaveChangesAsync();
        await RecalcularTotalesAsync(cargo.FolioId);

        await _auditoria.RegistrarAsync(
            usuarioId,
            "FolioCargos",
            cargo.FolioCargoId.ToString(),
            "ANULACION",
            $"Anulación de cargo '{cargo.Descripcion}' por {cargo.Subtotal:N2}. Motivo: {motivo}");
    }

    public async Task<Pago> RegistrarPagoAsync(int folioId, int usuarioId, SolicitudRegistrarPago solicitud)
    {
        var folio = await _contexto.Folios.FirstOrDefaultAsync(f => f.FolioId == folioId)
            ?? throw new ExcepcionNegocio("Folio no encontrado.", 404);

        if (folio.Estado == "ANULADO")
            throw new ExcepcionNegocio("No se puede registrar pagos en un folio anulado.");

        if (solicitud.MontoOriginal <= 0 || solicitud.TipoCambio <= 0)
            throw new ExcepcionNegocio("El monto y el tipo de cambio deben ser mayores a cero.");

        var metodosValidos = new[] { "EFECTIVO", "TARJETA_POS", "YAPE_PLIN", "TRANSFERENCIA" };
        if (!metodosValidos.Contains(solicitud.MetodoPago))
            throw new ExcepcionNegocio("Método de pago inválido.");

        var turno = await _caja.ExigirTurnoActivoAsync(usuarioId);
        var montoBase = Math.Round(solicitud.MontoOriginal * solicitud.TipoCambio, 2);

        var pago = new Pago
        {
            FolioId = folioId,
            TurnoCajaId = turno.TurnoCajaId,
            ComprobanteId = solicitud.ComprobanteId,
            UsuarioId = usuarioId,
            MetodoPago = solicitud.MetodoPago,
            Moneda = solicitud.Moneda.ToUpperInvariant(),
            TipoCambio = solicitud.TipoCambio,
            MontoOriginal = solicitud.MontoOriginal,
            MontoMonedaBase = montoBase,
            NumeroReferencia = solicitud.NumeroReferencia?.Trim(),
            FechaPago = DateTime.Now,
            Anulado = false
        };

        _contexto.Pagos.Add(pago);

        if (solicitud.MetodoPago == "EFECTIVO")
            turno.TotalIngresosEfectivo += montoBase;

        await _contexto.SaveChangesAsync();
        await RecalcularTotalesAsync(folioId);

        return pago;
    }

    public async Task AnularPagoAsync(int pagoId, int usuarioId, string motivo)
    {
        var pago = await _contexto.Pagos
            .Include(p => p.TurnoCaja)
            .FirstOrDefaultAsync(p => p.PagoId == pagoId)
            ?? throw new ExcepcionNegocio("Pago no encontrado.", 404);

        if (pago.Anulado)
            throw new ExcepcionNegocio("El pago ya fue anulado.");

        pago.Anulado = true;
        if (pago.MetodoPago == "EFECTIVO" && pago.TurnoCaja != null)
        {
            var montoBase = Math.Round(pago.MontoOriginal * pago.TipoCambio, 2);
            pago.TurnoCaja.TotalIngresosEfectivo = Math.Max(0, pago.TurnoCaja.TotalIngresosEfectivo - montoBase);
        }

        await _contexto.SaveChangesAsync();
        await RecalcularTotalesAsync(pago.FolioId);

        await _auditoria.RegistrarAsync(
            usuarioId,
            "Pagos",
            pago.PagoId.ToString(),
            "ANULACION",
            $"Anulación de pago {pago.MetodoPago} {pago.Moneda} {pago.MontoOriginal:N2}. Motivo: {motivo}");
    }

    public async Task<Comprobante> EmitirComprobanteAsync(int folioId, int usuarioId, SolicitudEmitirComprobante solicitud)
    {
        var folio = await _contexto.Folios.FirstOrDefaultAsync(f => f.FolioId == folioId)
            ?? throw new ExcepcionNegocio("Folio no encontrado.", 404);

        if (folio.Estado == "ANULADO")
            throw new ExcepcionNegocio("No se puede emitir comprobante para un folio anulado.");

        var tiposValidos = new[] { "BOLETA", "FACTURA", "NOTA_CREDITO", "TICKET" };
        if (!tiposValidos.Contains(solicitud.TipoComprobante))
            throw new ExcepcionNegocio("Tipo de comprobante inválido.");

        var serie = !string.IsNullOrWhiteSpace(solicitud.Serie)
            ? solicitud.Serie.Trim().ToUpperInvariant()
            : solicitud.TipoComprobante switch
            {
                "BOLETA" => "B001",
                "FACTURA" => "F001",
                "NOTA_CREDITO" => "NC01",
                _ => "T001"
            };

        var ultimoNumero = await _contexto.Comprobantes
            .Where(c => c.TipoComprobante == solicitud.TipoComprobante && c.Serie == serie)
            .Select(c => (int?)c.Numero)
            .MaxAsync() ?? 0;

        var cargosSeleccionados = new List<FolioCargo>();
        decimal total;

        if (solicitud.TipoComprobante != "NOTA_CREDITO")
        {
            var cargosFolio = await _contexto.FolioCargos
                .Include(c => c.Comprobante)
                .Where(c => c.FolioId == folioId && !c.Anulado)
                .OrderBy(c => c.FechaCargo)
                .ToListAsync();

            var cargosDisponibles = cargosFolio
                .Where(c => c.ComprobanteId == null || c.Comprobante?.Estado == "ANULADO")
                .ToList();

            if (solicitud.FolioCargoIds != null && solicitud.FolioCargoIds.Count > 0)
            {
                var idsSolicitados = solicitud.FolioCargoIds.Distinct().ToList();
                foreach (var cargoId in idsSolicitados)
                {
                    var cargo = cargosFolio.FirstOrDefault(c => c.FolioCargoId == cargoId)
                        ?? throw new ExcepcionNegocio($"El cargo #{cargoId} no pertenece a esta cuenta o está anulado.");

                    if (cargo.ComprobanteId != null && cargo.Comprobante?.Estado == "EMITIDO")
                        throw new ExcepcionNegocio($"El cargo '{cargo.Descripcion}' ya fue asignado al comprobante {cargo.Comprobante.Serie}-{cargo.Comprobante.Numero:D6}.");

                    cargosSeleccionados.Add(cargo);
                }
            }
            else
            {
                cargosSeleccionados = cargosDisponibles;
            }

            if (cargosSeleccionados.Count == 0)
                throw new ExcepcionNegocio("Debe asignar al menos un producto o cargo pendiente para emitir el comprobante.");

            total = Math.Round(cargosSeleccionados.Sum(c => (c.Cantidad * c.PrecioUnitario) - c.Descuento), 2);
        }
        else
        {
            total = solicitud.MontoTotal ?? folio.TotalCargos;
        }

        if (total <= 0)
            throw new ExcepcionNegocio("El monto total del comprobante debe ser mayor a cero.");

        string? metodoCobro = null;
        string? monedaCobro = null;
        decimal tcCobro = 1m;
        decimal montoOriginalCobro = 0m;

        if (solicitud.RegistrarPago && solicitud.TipoComprobante != "NOTA_CREDITO")
        {
            await RecalcularTotalesAsync(folioId);
            var saldoPendiente = Math.Round(folio.TotalCargos - folio.TotalPagos, 2);
            if (saldoPendiente <= 0.01m)
                throw new ExcepcionNegocio("Esta cuenta ya no tiene saldo pendiente por cobrar.");

            metodoCobro = string.IsNullOrWhiteSpace(solicitud.MetodoPago) ? "EFECTIVO" : solicitud.MetodoPago;
            var metodosValidos = new[] { "EFECTIVO", "TARJETA_POS", "YAPE_PLIN", "TRANSFERENCIA" };
            if (!metodosValidos.Contains(metodoCobro))
                throw new ExcepcionNegocio("Método de pago inválido.");

            monedaCobro = string.IsNullOrWhiteSpace(solicitud.Moneda) ? "PEN" : solicitud.Moneda.ToUpperInvariant();
            tcCobro = solicitud.TipoCambio is > 0 ? solicitud.TipoCambio.Value : 1m;

            var montoBaseDef = Math.Round(Math.Min(total, saldoPendiente), 2);
            montoOriginalCobro = solicitud.MontoPagoOriginal is > 0
                ? solicitud.MontoPagoOriginal.Value
                : Math.Round(montoBaseDef / tcCobro, 2);

            if (montoOriginalCobro <= 0)
                throw new ExcepcionNegocio("El monto a cobrar debe ser mayor a cero.");

            await _caja.ExigirTurnoActivoAsync(usuarioId);
        }

        var tasa = decimal.TryParse(_configuracion["ConfiguracionHotel:TasaImpuesto"], out var t) ? t : 0.18m;
        var subtotal = solicitud.TipoComprobante == "TICKET"
            ? total
            : Math.Round(total / (1 + tasa), 2);
        var impuesto = Math.Round(total - subtotal, 2);

        var comprobante = new Comprobante
        {
            FolioId = folioId,
            UsuarioId = usuarioId,
            TipoComprobante = solicitud.TipoComprobante,
            Serie = serie,
            Numero = ultimoNumero + 1,
            DocumentoCliente = solicitud.DocumentoCliente.Trim(),
            NombreCliente = solicitud.NombreCliente.Trim(),
            Subtotal = subtotal,
            Impuesto = impuesto,
            Total = total,
            Estado = "EMITIDO",
            FechaEmision = DateTime.Now
        };

        _contexto.Comprobantes.Add(comprobante);
        await _contexto.SaveChangesAsync();

        if (cargosSeleccionados.Count > 0)
        {
            foreach (var cargo in cargosSeleccionados)
            {
                cargo.ComprobanteId = comprobante.ComprobanteId;
            }
            await _contexto.SaveChangesAsync();
            comprobante.Cargos = cargosSeleccionados;
        }

        // Vincular pagos sin comprobante de este folio si aplica
        var pagosSinComprobante = await _contexto.Pagos
            .Where(p => p.FolioId == folioId && !p.Anulado && p.ComprobanteId == null)
            .ToListAsync();
        foreach (var pago in pagosSinComprobante)
        {
            pago.ComprobanteId = comprobante.ComprobanteId;
        }
        if (pagosSinComprobante.Count > 0)
            await _contexto.SaveChangesAsync();

        if (solicitud.RegistrarPago && solicitud.TipoComprobante != "NOTA_CREDITO" && metodoCobro != null && monedaCobro != null)
        {
            await RegistrarPagoAsync(folioId, usuarioId, new SolicitudRegistrarPago(
                metodoCobro,
                monedaCobro,
                tcCobro,
                montoOriginalCobro,
                solicitud.NumeroReferencia,
                comprobante.ComprobanteId
            ));
        }

        return comprobante;
    }

    public async Task AnularComprobanteAsync(int comprobanteId, int usuarioId, string motivo)
    {
        var comprobante = await _contexto.Comprobantes.FirstOrDefaultAsync(c => c.ComprobanteId == comprobanteId)
            ?? throw new ExcepcionNegocio("Comprobante no encontrado.", 404);

        if (comprobante.Estado == "ANULADO")
            throw new ExcepcionNegocio("El comprobante ya se encuentra anulado.");

        comprobante.Estado = "ANULADO";
        var cargosVinculados = await _contexto.FolioCargos
            .Where(c => c.ComprobanteId == comprobanteId)
            .ToListAsync();
        foreach (var cargo in cargosVinculados)
        {
            cargo.ComprobanteId = null;
        }

        await _contexto.SaveChangesAsync();

        await _auditoria.RegistrarAsync(
            usuarioId,
            "Comprobantes",
            comprobante.ComprobanteId.ToString(),
            "ANULACION",
            $"Anulación de {comprobante.TipoComprobante} {comprobante.Serie}-{comprobante.Numero:D6} por {comprobante.Total:N2}. Motivo: {motivo}");
    }

    public async Task CerrarFolioAsync(int folioId)
    {
        var folio = await _contexto.Folios.FirstOrDefaultAsync(f => f.FolioId == folioId)
            ?? throw new ExcepcionNegocio("Folio no encontrado.", 404);

        await RecalcularTotalesAsync(folioId);
        if (folio.TotalCargos - folio.TotalPagos > 0.01m)
            throw new ExcepcionNegocio($"El folio aún tiene saldo pendiente de {folio.TotalCargos - folio.TotalPagos:N2}.");

        folio.Estado = "CERRADO";
        folio.FechaCierre = DateTime.Now;
        await _contexto.SaveChangesAsync();
    }
}
