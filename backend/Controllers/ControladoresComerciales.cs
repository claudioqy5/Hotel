using HotelPms.Api.DTOs;
using HotelPms.Api.Data;
using HotelPms.Api.Models;
using HotelPms.Api.Security;
using HotelPms.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HotelPms.Api.Controllers;

[ApiController]
[Route("api/productos")]
[Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA,HOUSEKEEPING")]
public class ProductosControlador : ControllerBase
{
    private readonly ContextoHotel _contexto;
    private readonly ServicioAuditoria _auditoria;

    public ProductosControlador(ContextoHotel contexto, ServicioAuditoria auditoria)
    {
        _contexto = contexto;
        _auditoria = auditoria;
    }

    [HttpGet]
    public async Task<IActionResult> Listar(
        [FromQuery] string? categoria = null,
        [FromQuery] bool? soloVendibles = null,
        [FromQuery] bool? soloStockBajo = null,
        [FromQuery] bool ordenarPorVentas = false)
    {
        var q = _contexto.Productos.AsQueryable();
        if (!string.IsNullOrWhiteSpace(categoria)) q = q.Where(p => p.Categoria == categoria);
        if (soloVendibles.HasValue) q = q.Where(p => p.EsVendible == soloVendibles.Value && p.Activo);
        if (soloStockBajo == true) q = q.Where(p => p.Activo && p.StockActual <= p.StockMinimo);

        var lista = await q.OrderBy(p => p.Categoria).ThenBy(p => p.Nombre).ToListAsync();

        if (ordenarPorVentas)
        {
            var ventasPorProducto = await _contexto.FolioCargos
                .Where(c => !c.Anulado && c.ProductoId.HasValue && (c.TipoCargo == "PRODUCTO_POS" || c.TipoCargo == "MINIBAR"))
                .GroupBy(c => c.ProductoId!.Value)
                .Select(g => new { ProductoId = g.Key, Cantidad = g.Sum(x => x.Cantidad) })
                .ToDictionaryAsync(x => x.ProductoId, x => x.Cantidad);

            lista = lista
                .OrderByDescending(p => ventasPorProducto.GetValueOrDefault(p.ProductoId, 0m))
                .ThenBy(p => p.Categoria)
                .ThenBy(p => p.Nombre)
                .ToList();
        }

        return Ok(lista);
    }

    [HttpPost]
    [Authorize(Roles = "ADMINISTRADOR")]
    public async Task<IActionResult> Crear([FromBody] SolicitudProducto solicitud)
    {
        var producto = new Producto
        {
            Categoria = solicitud.Categoria.Trim(),
            CodigoBarras = solicitud.CodigoBarras?.Trim(),
            Nombre = solicitud.Nombre.Trim(),
            CostoCompra = solicitud.CostoCompra,
            PrecioVenta = solicitud.PrecioVenta,
            StockActual = solicitud.StockActual,
            StockMinimo = solicitud.StockMinimo,
            EsVendible = solicitud.EsVendible,
            FotoUrl = string.IsNullOrWhiteSpace(solicitud.FotoUrl) ? null : solicitud.FotoUrl.Trim(),
            Activo = solicitud.Activo
        };

        _contexto.Productos.Add(producto);
        await _contexto.SaveChangesAsync();

        if (producto.StockActual > 0)
        {
            _contexto.KardexInventario.Add(new KardexInventario
            {
                ProductoId = producto.ProductoId,
                UsuarioId = User.ObtenerUsuarioId(),
                TipoMovimiento = "COMPRA",
                Cantidad = producto.StockActual,
                StockAnterior = 0,
                StockNuevo = producto.StockActual,
                Motivo = "Stock inicial de catálogo",
                FechaMovimiento = DateTime.Now
            });
            await _contexto.SaveChangesAsync();
        }

        return Ok(producto);
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "ADMINISTRADOR")]
    public async Task<IActionResult> Actualizar(int id, [FromBody] SolicitudProducto solicitud)
    {
        var producto = await _contexto.Productos.FirstOrDefaultAsync(p => p.ProductoId == id);
        if (producto == null) return NotFound(new { mensaje = "Producto no encontrado." });

        var precioAnterior = producto.PrecioVenta;
        producto.Categoria = solicitud.Categoria.Trim();
        producto.CodigoBarras = solicitud.CodigoBarras?.Trim();
        producto.Nombre = solicitud.Nombre.Trim();
        producto.CostoCompra = solicitud.CostoCompra;
        producto.PrecioVenta = solicitud.PrecioVenta;
        producto.StockMinimo = solicitud.StockMinimo;
        producto.EsVendible = solicitud.EsVendible;
        producto.FotoUrl = string.IsNullOrWhiteSpace(solicitud.FotoUrl) ? null : solicitud.FotoUrl.Trim();
        producto.Activo = solicitud.Activo;

        await _contexto.SaveChangesAsync();

        if (precioAnterior != producto.PrecioVenta)
        {
            await _auditoria.RegistrarAsync(
                User.ObtenerUsuarioId(),
                "Productos",
                producto.ProductoId.ToString(),
                "UPDATE",
                $"Cambio de precio de venta en '{producto.Nombre}': {precioAnterior:N2} -> {producto.PrecioVenta:N2}");
        }

        return Ok(producto);
    }

    [HttpPatch("{id:int}/estado")]
    [Authorize(Roles = "ADMINISTRADOR")]
    public async Task<IActionResult> CambiarEstado(int id, [FromBody] SolicitudEstadoProducto solicitud)
    {
        var producto = await _contexto.Productos.FirstOrDefaultAsync(p => p.ProductoId == id);
        if (producto == null) return NotFound(new { mensaje = "Producto no encontrado." });

        producto.Activo = solicitud.Activo;
        await _contexto.SaveChangesAsync();

        await _auditoria.RegistrarAsync(
            User.ObtenerUsuarioId(),
            "Productos",
            producto.ProductoId.ToString(),
            "UPDATE",
            $"Producto '{producto.Nombre}' {(producto.Activo ? "activado" : "desactivado")}");

        return Ok(producto);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "ADMINISTRADOR")]
    public async Task<IActionResult> Eliminar(int id)
    {
        var producto = await _contexto.Productos.FirstOrDefaultAsync(p => p.ProductoId == id);
        if (producto == null) return NotFound(new { mensaje = "Producto no encontrado." });

        var tieneCargos = await _contexto.FolioCargos.AnyAsync(c => c.ProductoId == id);
        if (tieneCargos)
            return BadRequest(new { mensaje = "No se puede eliminar porque tiene ventas o cargos en cuentas asociados. Puedes desactivarlo." });

        var movimientos = await _contexto.KardexInventario
            .Where(k => k.ProductoId == id)
            .ToListAsync();

        var tieneHistorialReal = movimientos.Any(m => m.Motivo != "Stock inicial de catálogo") || movimientos.Count > 1;
        if (tieneHistorialReal)
            return BadRequest(new { mensaje = "No se puede eliminar porque tiene historial de movimientos en Kardex. Puedes desactivarlo." });

        if (movimientos.Count > 0)
            _contexto.KardexInventario.RemoveRange(movimientos);

        _contexto.Productos.Remove(producto);
        await _contexto.SaveChangesAsync();

        await _auditoria.RegistrarAsync(
            User.ObtenerUsuarioId(),
            "Productos",
            id.ToString(),
            "DELETE",
            $"Eliminación de producto '{producto.Nombre}'");

        return Ok(new { mensaje = "Producto eliminado." });
    }
}

[ApiController]
[Route("api/inventario")]
[Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA,HOUSEKEEPING")]
public class InventarioControlador : ControllerBase
{
    private readonly ContextoHotel _contexto;
    private readonly ServicioInventario _servicioInventario;

    public InventarioControlador(ContextoHotel contexto, ServicioInventario servicioInventario)
    {
        _contexto = contexto;
        _servicioInventario = servicioInventario;
    }

    [HttpGet("kardex")]
    public async Task<IActionResult> ListarKardex([FromQuery] int? productoId = null, [FromQuery] string? tipoMovimiento = null, [FromQuery] int limite = 200)
    {
        var q = _contexto.KardexInventario
            .Include(k => k.Producto)
            .Include(k => k.Usuario)
            .AsQueryable();

        if (productoId.HasValue) q = q.Where(k => k.ProductoId == productoId.Value);
        if (!string.IsNullOrWhiteSpace(tipoMovimiento)) q = q.Where(k => k.TipoMovimiento == tipoMovimiento);

        var lista = await q
            .OrderByDescending(k => k.FechaMovimiento)
            .Take(Math.Clamp(limite, 1, 500))
            .Select(k => new
            {
                k.MovimientoId,
                k.ProductoId,
                ProductoNombre = k.Producto != null ? k.Producto.Nombre : "",
                Categoria = k.Producto != null ? k.Producto.Categoria : "",
                k.TipoMovimiento,
                k.Cantidad,
                k.StockAnterior,
                k.StockNuevo,
                k.Motivo,
                k.FolioCargoId,
                Usuario = k.Usuario != null ? $"{k.Usuario.Nombres} {k.Usuario.Apellidos}" : "",
                k.FechaMovimiento
            })
            .ToListAsync();

        return Ok(lista);
    }

    [HttpPost("movimientos")]
    [Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA,HOUSEKEEPING")]
    public async Task<IActionResult> RegistrarMovimiento([FromBody] SolicitudMovimientoInventario solicitud)
    {
        var rol = User.ObtenerRol();
        if (rol == "HOUSEKEEPING" && solicitud.TipoMovimiento != "USO_INTERNO")
            return Forbid();

        var mov = await _servicioInventario.RegistrarMovimientoAsync(
            solicitud.ProductoId,
            User.ObtenerUsuarioId(),
            solicitud.TipoMovimiento,
            solicitud.Cantidad,
            solicitud.Motivo);

        return Ok(mov);
    }

    [HttpPost("pos/venta")]
    [Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA")]
    public async Task<IActionResult> VentaPos([FromBody] SolicitudVentaPos solicitud)
    {
        var resultado = await _servicioInventario.ProcesarVentaPosAsync(User.ObtenerUsuarioId(), solicitud);
        return Ok(resultado);
    }
}

[ApiController]
[Route("api/folios")]
[Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA")]
public class FoliosControlador : ControllerBase
{
    private readonly ContextoHotel _contexto;
    private readonly ServicioFolios _servicioFolios;

    public FoliosControlador(ContextoHotel contexto, ServicioFolios servicioFolios)
    {
        _contexto = contexto;
        _servicioFolios = servicioFolios;
    }

    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] string? estado = null, [FromQuery] string? tipoFolio = null)
    {
        var q = _contexto.Folios
            .Include(f => f.Reserva)
            .Include(f => f.ReservaHabitacion).ThenInclude(rh => rh!.Habitacion)
            .Include(f => f.Huesped)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(estado)) q = q.Where(f => f.Estado == estado);
        if (!string.IsNullOrWhiteSpace(tipoFolio)) q = q.Where(f => f.TipoFolio == tipoFolio);

        var lista = await q
            .OrderByDescending(f => f.FechaApertura)
            .Take(150)
            .Select(f => new
            {
                f.FolioId,
                f.ReservaId,
                CodigoReserva = f.Reserva != null ? f.Reserva.CodigoReserva : null,
                HabitacionNumero = f.ReservaHabitacion != null && f.ReservaHabitacion.Habitacion != null
                    ? f.ReservaHabitacion.Habitacion.Numero
                    : null,
                Huesped = f.Huesped != null ? $"{f.Huesped.Nombres} {f.Huesped.Apellidos}" : "Cliente Varios",
                DocumentoHuesped = f.Huesped != null ? f.Huesped.NumeroDocumento : null,
                f.TipoFolio,
                f.Estado,
                f.TotalCargos,
                f.TotalPagos,
                SaldoPendiente = f.TotalCargos - f.TotalPagos,
                f.FechaApertura,
                f.FechaCierre
            })
            .ToListAsync();

        return Ok(lista);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> ObtenerDetalle(int id)
    {
        var folio = await _contexto.Folios
            .Include(f => f.Reserva)
            .Include(f => f.ReservaHabitacion).ThenInclude(rh => rh!.Habitacion)
            .Include(f => f.Huesped)
            .FirstOrDefaultAsync(f => f.FolioId == id);

        if (folio == null) return NotFound(new { mensaje = "Folio no encontrado." });

        var cargosRaw = await _contexto.FolioCargos
            .Include(c => c.Usuario)
            .Include(c => c.Comprobante)
            .Where(c => c.FolioId == id)
            .OrderBy(c => c.FechaCargo)
            .Select(c => new
            {
                c.FolioCargoId,
                c.ProductoId,
                c.ComprobanteId,
                ComprobanteSerie = c.Comprobante != null && c.Comprobante.Estado == "EMITIDO" ? c.Comprobante.Serie : null,
                ComprobanteNumero = c.Comprobante != null && c.Comprobante.Estado == "EMITIDO" ? (int?)c.Comprobante.Numero : null,
                c.TipoCargo,
                c.Descripcion,
                c.Cantidad,
                c.PrecioUnitario,
                c.Descuento,
                Subtotal = (c.Cantidad * c.PrecioUnitario) - c.Descuento,
                c.FechaCargo,
                c.Anulado,
                Usuario = c.Usuario != null ? $"{c.Usuario.Nombres} {c.Usuario.Apellidos}" : ""
            })
            .ToListAsync();

        var cargos = cargosRaw.Select(c => new
        {
            c.FolioCargoId,
            c.ProductoId,
            ComprobanteId = c.ComprobanteNumero.HasValue ? c.ComprobanteId : null,
            ComprobanteCodigo = c.ComprobanteNumero.HasValue ? $"{c.ComprobanteSerie}-{c.ComprobanteNumero.Value:D6}" : null,
            c.TipoCargo,
            c.Descripcion,
            c.Cantidad,
            c.PrecioUnitario,
            c.Descuento,
            c.Subtotal,
            c.FechaCargo,
            c.Anulado,
            c.Usuario
        }).ToList();

        var pagos = await _contexto.Pagos
            .Include(p => p.Usuario)
            .Where(p => p.FolioId == id)
            .OrderBy(p => p.FechaPago)
            .Select(p => new
            {
                p.PagoId,
                p.TurnoCajaId,
                p.ComprobanteId,
                p.MetodoPago,
                p.Moneda,
                p.TipoCambio,
                p.MontoOriginal,
                MontoMonedaBase = Math.Round(p.MontoOriginal * p.TipoCambio, 2),
                p.NumeroReferencia,
                p.FechaPago,
                p.Anulado,
                Usuario = p.Usuario != null ? $"{p.Usuario.Nombres} {p.Usuario.Apellidos}" : ""
            })
            .ToListAsync();

        var comprobantes = await _contexto.Comprobantes
            .Include(c => c.Cargos)
            .Where(c => c.FolioId == id)
            .OrderByDescending(c => c.FechaEmision)
            .Select(c => new
            {
                c.ComprobanteId,
                c.FolioId,
                c.UsuarioId,
                c.TipoComprobante,
                c.Serie,
                c.Numero,
                c.DocumentoCliente,
                c.NombreCliente,
                c.Subtotal,
                c.Impuesto,
                c.Total,
                c.Estado,
                c.FechaEmision,
                Items = c.Cargos.OrderBy(fc => fc.FechaCargo).Select(fc => new
                {
                    fc.FolioCargoId,
                    fc.TipoCargo,
                    fc.Descripcion,
                    fc.Cantidad,
                    fc.PrecioUnitario,
                    fc.Descuento,
                    Subtotal = (fc.Cantidad * fc.PrecioUnitario) - fc.Descuento
                })
            })
            .ToListAsync();

        return Ok(new
        {
            folio.FolioId,
            folio.ReservaId,
            CodigoReserva = folio.Reserva?.CodigoReserva,
            EstadoReserva = folio.Reserva?.Estado,
            HabitacionNumero = folio.ReservaHabitacion?.Habitacion?.Numero,
            Huesped = folio.Huesped == null ? null : new
            {
                folio.Huesped.HuespedId,
                folio.Huesped.TipoDocumento,
                folio.Huesped.NumeroDocumento,
                NombreCompleto = $"{folio.Huesped.Nombres} {folio.Huesped.Apellidos}"
            },
            folio.TipoFolio,
            folio.Estado,
            folio.TotalCargos,
            folio.TotalPagos,
            SaldoPendiente = folio.TotalCargos - folio.TotalPagos,
            folio.FechaApertura,
            folio.FechaCierre,
            Cargos = cargos,
            Pagos = pagos,
            Comprobantes = comprobantes
        });
    }

    [HttpPost("{id:int}/cargos")]
    public async Task<IActionResult> AgregarCargo(int id, [FromBody] SolicitudAgregarCargo solicitud)
    {
        var cargo = await _servicioFolios.AgregarCargoAsync(id, User.ObtenerUsuarioId(), solicitud);
        return Ok(cargo);
    }

    [HttpPatch("cargos/{cargoId:int}/descuento")]
    public async Task<IActionResult> AplicarDescuento(int cargoId, [FromBody] SolicitudDescuentoCargo solicitud)
    {
        var cargo = await _servicioFolios.AplicarDescuentoCargoAsync(cargoId, User.ObtenerUsuarioId(), solicitud);
        return Ok(cargo);
    }

    [HttpPost("cargos/{cargoId:int}/anular")]
    public async Task<IActionResult> AnularCargo(int cargoId, [FromBody] SolicitudAnulacion solicitud)
    {
        await _servicioFolios.AnularCargoAsync(cargoId, User.ObtenerUsuarioId(), solicitud.Motivo);
        return Ok(new { mensaje = "Cargo anulado correctamente." });
    }

    [HttpPost("{id:int}/pagos")]
    public async Task<IActionResult> RegistrarPago(int id, [FromBody] SolicitudRegistrarPago solicitud)
    {
        var pago = await _servicioFolios.RegistrarPagoAsync(id, User.ObtenerUsuarioId(), solicitud);
        return Ok(pago);
    }

    [HttpPost("{id:int}/comprobantes")]
    public async Task<IActionResult> EmitirComprobante(int id, [FromBody] SolicitudEmitirComprobante solicitud)
    {
        var comp = await _servicioFolios.EmitirComprobanteAsync(id, User.ObtenerUsuarioId(), solicitud);
        return Ok(new
        {
            comp.ComprobanteId,
            comp.FolioId,
            comp.UsuarioId,
            comp.TipoComprobante,
            comp.Serie,
            comp.Numero,
            comp.DocumentoCliente,
            comp.NombreCliente,
            comp.Subtotal,
            comp.Impuesto,
            comp.Total,
            comp.Estado,
            comp.FechaEmision,
            Items = comp.Cargos.OrderBy(fc => fc.FechaCargo).Select(fc => new
            {
                fc.FolioCargoId,
                fc.TipoCargo,
                fc.Descripcion,
                fc.Cantidad,
                fc.PrecioUnitario,
                fc.Descuento,
                Subtotal = Math.Round((fc.Cantidad * fc.PrecioUnitario) - fc.Descuento, 2)
            })
        });
    }

    [HttpPost("{id:int}/cerrar")]
    public async Task<IActionResult> Cerrar(int id)
    {
        await _servicioFolios.CerrarFolioAsync(id);
        return Ok(new { mensaje = "Folio cerrado correctamente." });
    }
}

[ApiController]
[Route("api/pagos")]
[Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA")]
public class PagosControlador : ControllerBase
{
    private readonly ServicioFolios _servicioFolios;

    public PagosControlador(ServicioFolios servicioFolios)
    {
        _servicioFolios = servicioFolios;
    }

    [HttpPost("{id:int}/anular")]
    public async Task<IActionResult> Anular(int id, [FromBody] SolicitudAnulacion solicitud)
    {
        await _servicioFolios.AnularPagoAsync(id, User.ObtenerUsuarioId(), solicitud.Motivo);
        return Ok(new { mensaje = "Pago anulado correctamente." });
    }
}

[ApiController]
[Route("api/comprobantes")]
[Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA")]
public class ComprobantesControlador : ControllerBase
{
    private readonly ContextoHotel _contexto;
    private readonly ServicioFolios _servicioFolios;

    public ComprobantesControlador(ContextoHotel contexto, ServicioFolios servicioFolios)
    {
        _contexto = contexto;
        _servicioFolios = servicioFolios;
    }

    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] string? tipo = null)
    {
        var q = _contexto.Comprobantes.Include(c => c.Cargos).AsQueryable();
        if (!string.IsNullOrWhiteSpace(tipo)) q = q.Where(c => c.TipoComprobante == tipo);

        var lista = await q
            .OrderByDescending(c => c.FechaEmision)
            .Take(200)
            .Select(c => new
            {
                c.ComprobanteId,
                c.FolioId,
                c.UsuarioId,
                c.TipoComprobante,
                c.Serie,
                c.Numero,
                c.DocumentoCliente,
                c.NombreCliente,
                c.Subtotal,
                c.Impuesto,
                c.Total,
                c.Estado,
                c.FechaEmision,
                Items = c.Cargos.OrderBy(fc => fc.FechaCargo).Select(fc => new
                {
                    fc.FolioCargoId,
                    fc.TipoCargo,
                    fc.Descripcion,
                    fc.Cantidad,
                    fc.PrecioUnitario,
                    fc.Descuento,
                    Subtotal = (fc.Cantidad * fc.PrecioUnitario) - fc.Descuento
                })
            })
            .ToListAsync();
        return Ok(lista);
    }

    [HttpPost("{id:int}/anular")]
    public async Task<IActionResult> Anular(int id, [FromBody] SolicitudAnulacion solicitud)
    {
        await _servicioFolios.AnularComprobanteAsync(id, User.ObtenerUsuarioId(), solicitud.Motivo);
        return Ok(new { mensaje = "Comprobante anulado correctamente." });
    }
}
