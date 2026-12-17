using HotelPms.Api.DTOs;
using HotelPms.Api.Data;
using HotelPms.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HotelPms.Api.Services;

public class ServicioInventario
{
    private readonly ContextoHotel _contexto;
    private readonly ServicioAuditoria _auditoria;
    private readonly ServicioFolios _servicioFolios;

    public ServicioInventario(
        ContextoHotel contexto,
        ServicioAuditoria auditoria,
        ServicioFolios servicioFolios)
    {
        _contexto = contexto;
        _auditoria = auditoria;
        _servicioFolios = servicioFolios;
    }

    public async Task<KardexInventario> RegistrarMovimientoAsync(
        int productoId,
        int usuarioId,
        string tipoMovimiento,
        int cantidad,
        string? motivo,
        int? folioCargoId = null)
    {
        var tiposValidos = new[] { "COMPRA", "VENTA_DIRECTA", "CARGO_HABITACION", "MERMA", "CORTESIA", "USO_INTERNO", "AJUSTE" };
        if (!tiposValidos.Contains(tipoMovimiento))
            throw new ExcepcionNegocio("Tipo de movimiento de inventario inválido.");

        if (cantidad == 0)
            throw new ExcepcionNegocio("La cantidad del movimiento no puede ser cero.");

        var producto = await _contexto.Productos.FirstOrDefaultAsync(p => p.ProductoId == productoId)
            ?? throw new ExcepcionNegocio("Producto no encontrado.", 404);

        int delta = tipoMovimiento switch
        {
            "COMPRA" => Math.Abs(cantidad),
            "AJUSTE" => cantidad,
            _ => -Math.Abs(cantidad)
        };

        var stockAnterior = producto.StockActual;
        var stockNuevo = stockAnterior + delta;
        if (stockNuevo < 0)
            throw new ExcepcionNegocio($"Stock insuficiente para '{producto.Nombre}'. Disponible: {stockAnterior}.");

        producto.StockActual = stockNuevo;

        var kardex = new KardexInventario
        {
            ProductoId = productoId,
            UsuarioId = usuarioId,
            FolioCargoId = folioCargoId,
            TipoMovimiento = tipoMovimiento,
            Cantidad = delta,
            StockAnterior = stockAnterior,
            StockNuevo = stockNuevo,
            Motivo = motivo?.Trim(),
            FechaMovimiento = DateTime.Now
        };

        _contexto.KardexInventario.Add(kardex);
        await _contexto.SaveChangesAsync();

        if (tipoMovimiento is "AJUSTE" or "MERMA" or "CORTESIA")
        {
            await _auditoria.RegistrarAsync(
                usuarioId,
                "KardexInventario",
                kardex.MovimientoId.ToString(),
                tipoMovimiento,
                $"Producto '{producto.Nombre}': {stockAnterior} -> {stockNuevo} ({delta:+#;-#;0}). Motivo: {motivo ?? "Sin motivo"}");
        }

        return kardex;
    }

    public async Task<object> ProcesarVentaPosAsync(int usuarioId, SolicitudVentaPos solicitud)
    {
        if (solicitud.Items == null || solicitud.Items.Count == 0)
            throw new ExcepcionNegocio("Debe incluir al menos un producto en la venta.");

        var esCargoHabitacion = solicitud.FolioIdHabitacion.HasValue;
        Folio folio;

        if (esCargoHabitacion)
        {
            folio = await _contexto.Folios.FirstOrDefaultAsync(f => f.FolioId == solicitud.FolioIdHabitacion!.Value)
                ?? throw new ExcepcionNegocio("Folio de habitación no encontrado.", 404);

            if (folio.Estado != "ABIERTO")
                throw new ExcepcionNegocio("El folio seleccionado no está abierto.");
        }
        else
        {
            folio = new Folio
            {
                HuespedId = solicitud.HuespedId,
                TipoFolio = "VENTA_DIRECTA",
                Estado = "ABIERTO",
                FechaApertura = DateTime.Now
            };
            _contexto.Folios.Add(folio);
            await _contexto.SaveChangesAsync();
        }

        var tipoCargo = esCargoHabitacion
            ? (solicitud.TipoCargo == "MINIBAR" ? "MINIBAR" : "PRODUCTO_POS")
            : "PRODUCTO_POS";
        var tipoMovimiento = esCargoHabitacion ? "CARGO_HABITACION" : "VENTA_DIRECTA";
        var cargosCreadosIds = new List<int>();

        foreach (var item in solicitud.Items)
        {
            if (item.Cantidad <= 0)
                throw new ExcepcionNegocio("La cantidad de cada producto debe ser mayor a cero.");

            var producto = await _contexto.Productos.FirstOrDefaultAsync(p => p.ProductoId == item.ProductoId && p.Activo)
                ?? throw new ExcepcionNegocio($"Producto #{item.ProductoId} no encontrado o inactivo.", 404);

            if (!producto.EsVendible)
                throw new ExcepcionNegocio($"El insumo '{producto.Nombre}' no está habilitado para venta POS.");

            if (producto.StockActual < item.Cantidad)
                throw new ExcepcionNegocio($"Stock insuficiente para '{producto.Nombre}'. Disponible: {producto.StockActual}.");

            var descuento = item.Descuento ?? 0m;
            var cargo = await _servicioFolios.AgregarCargoAsync(folio.FolioId, usuarioId, new SolicitudAgregarCargo(
                producto.ProductoId,
                tipoCargo,
                producto.Nombre,
                item.Cantidad,
                producto.PrecioVenta,
                descuento
            ));
            cargosCreadosIds.Add(cargo.FolioCargoId);

            await RegistrarMovimientoAsync(
                producto.ProductoId,
                usuarioId,
                tipoMovimiento,
                item.Cantidad,
                esCargoHabitacion ? $"Cargo a Folio #{folio.FolioId}" : $"Venta directa POS Folio #{folio.FolioId}",
                cargo.FolioCargoId
            );
        }

        Pago? pagoRegistrado = null;
        Comprobante? comprobanteEmitido = null;

        if (!esCargoHabitacion && solicitud.CobrarInmediato)
        {
            await _servicioFolios.RecalcularTotalesAsync(folio.FolioId);
            var metodo = string.IsNullOrWhiteSpace(solicitud.MetodoPago) ? "EFECTIVO" : solicitud.MetodoPago;
            var moneda = string.IsNullOrWhiteSpace(solicitud.Moneda) ? "PEN" : solicitud.Moneda;
            var tipoCambio = solicitud.TipoCambio is > 0 ? solicitud.TipoCambio.Value : 1m;
            var montoOriginal = Math.Round(folio.TotalCargos / tipoCambio, 2);

            pagoRegistrado = await _servicioFolios.RegistrarPagoAsync(folio.FolioId, usuarioId, new SolicitudRegistrarPago(
                metodo,
                moneda,
                tipoCambio,
                montoOriginal,
                solicitud.NumeroReferencia,
                null
            ));

            if (!string.IsNullOrWhiteSpace(solicitud.TipoComprobante))
            {
                comprobanteEmitido = await _servicioFolios.EmitirComprobanteAsync(folio.FolioId, usuarioId, new SolicitudEmitirComprobante(
                    solicitud.TipoComprobante,
                    null,
                    string.IsNullOrWhiteSpace(solicitud.DocumentoCliente) ? "00000000" : solicitud.DocumentoCliente,
                    string.IsNullOrWhiteSpace(solicitud.NombreCliente) ? "CLIENTE VARIOS" : solicitud.NombreCliente,
                    folio.TotalCargos,
                    cargosCreadosIds
                ));
            }

            await _servicioFolios.CerrarFolioAsync(folio.FolioId);
        }

        return new
        {
            folio.FolioId,
            folio.TipoFolio,
            folio.Estado,
            folio.TotalCargos,
            folio.TotalPagos,
            folio.SaldoPendiente,
            PagoId = pagoRegistrado?.PagoId,
            Comprobante = comprobanteEmitido == null ? null : new
            {
                comprobanteEmitido.ComprobanteId,
                comprobanteEmitido.TipoComprobante,
                comprobanteEmitido.Serie,
                comprobanteEmitido.Numero,
                comprobanteEmitido.Total,
                Items = comprobanteEmitido.Cargos.Select(c => new
                {
                    c.FolioCargoId,
                    c.TipoCargo,
                    c.Descripcion,
                    c.Cantidad,
                    c.PrecioUnitario,
                    c.Descuento,
                    Subtotal = Math.Round((c.Cantidad * c.PrecioUnitario) - c.Descuento, 2)
                })
            }
        };
    }
}
