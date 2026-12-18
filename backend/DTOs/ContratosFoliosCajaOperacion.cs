using System.ComponentModel.DataAnnotations;

namespace HotelPms.Api.DTOs;

public record SolicitudProducto(
    [Required, MaxLength(60)] string Categoria,
    [MaxLength(50)] string? CodigoBarras,
    [Required, MaxLength(120)] string Nombre,
    decimal CostoCompra,
    decimal PrecioVenta,
    int StockActual,
    int StockMinimo,
    bool EsVendible = true,
    bool Activo = true,
    string? FotoUrl = null
);

public record SolicitudEstadoProducto(bool Activo);

public record SolicitudMovimientoInventario(
    int ProductoId,
    [Required] string TipoMovimiento,
    int Cantidad,
    [MaxLength(250)] string? Motivo
);

public record ItemVentaPos(
    int ProductoId,
    int Cantidad,
    decimal? Descuento
);

public record SolicitudVentaPos(
    int? FolioIdHabitacion,
    int? HuespedId,
    string TipoCargo,
    [Required] List<ItemVentaPos> Items,
    bool CobrarInmediato,
    string? MetodoPago,
    string? Moneda,
    decimal? TipoCambio,
    string? NumeroReferencia,
    string? TipoComprobante,
    string? DocumentoCliente,
    string? NombreCliente
);

public record SolicitudAgregarCargo(
    int? ProductoId,
    [Required] string TipoCargo,
    [Required, MaxLength(200)] string Descripcion,
    decimal Cantidad,
    decimal PrecioUnitario,
    decimal Descuento = 0
);

public record SolicitudDescuentoCargo(
    decimal Descuento,
    [MaxLength(250)] string? Motivo
);

public record SolicitudAnulacion(
    [Required, MaxLength(250)] string Motivo
);

public record SolicitudRegistrarPago(
    [Required] string MetodoPago,
    [Required] string Moneda,
    decimal TipoCambio,
    decimal MontoOriginal,
    string? NumeroReferencia,
    int? ComprobanteId
);

public record SolicitudEmitirComprobante(
    [Required] string TipoComprobante,
    string? Serie,
    [Required, MaxLength(20)] string DocumentoCliente,
    [Required, MaxLength(150)] string NombreCliente,
    decimal? MontoTotal,
    List<int>? FolioCargoIds = null,
    bool RegistrarPago = false,
    string? MetodoPago = null,
    string? Moneda = null,
    decimal? TipoCambio = null,
    decimal? MontoPagoOriginal = null,
    string? NumeroReferencia = null
);

public record SolicitudAbrirCaja(
    decimal MontoInicial,
    [MaxLength(500)] string? Observaciones
);

public record SolicitudCerrarCaja(
    decimal MontoFinalReal,
    [MaxLength(500)] string? Observaciones
);

public record SolicitudMovimientoCajaChica(
    [Required] string Tipo,
    [Required, MaxLength(200)] string Concepto,
    decimal Monto,
    [MaxLength(50)] string? NumeroComprobante
);

public record SolicitudIncidencia(
    int HabitacionId,
    int? UsuarioAsignadoId,
    [Required, MaxLength(400)] string Descripcion,
    [Required] string Prioridad,
    bool BloqueaHabitacion
);

public record SolicitudActualizarIncidencia(
    int? UsuarioAsignadoId,
    string? Prioridad,
    string? Estado,
    bool? BloqueaHabitacion
);

public record SolicitudBitacora(
    int? HabitacionId,
    [Required, MaxLength(500)] string Mensaje,
    bool EsPendiente = true
);

public record SolicitudObjetoPerdido(
    int? HabitacionId,
    int? HuespedId,
    [Required, MaxLength(300)] string Descripcion,
    [MaxLength(150)] string? LugarHallazgo
);

public record SolicitudActualizarObjetoPerdido(
    [Required] string Estado
);
