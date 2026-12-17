using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HotelPms.Api.Models;

[Table("TurnosCaja")]
public class TurnoCaja
{
    [Key]
    public int TurnoCajaId { get; set; }

    public int UsuarioId { get; set; }

    [ForeignKey(nameof(UsuarioId))]
    public Usuario? Usuario { get; set; }

    public DateTime FechaApertura { get; set; } = DateTime.Now;

    public DateTime? FechaCierre { get; set; }

    [Column(TypeName = "decimal(12,2)")]
    public decimal MontoInicial { get; set; } = 0;

    [Column(TypeName = "decimal(12,2)")]
    public decimal TotalIngresosEfectivo { get; set; } = 0;

    [Column(TypeName = "decimal(12,2)")]
    public decimal TotalEgresosEfectivo { get; set; } = 0;

    [Column(TypeName = "decimal(12,2)")]
    public decimal? MontoFinalEsperado { get; set; }

    [Column(TypeName = "decimal(12,2)")]
    public decimal? MontoFinalReal { get; set; }

    [Column(TypeName = "decimal(12,2)")]
    public decimal? Diferencia { get; set; }

    [Required, MaxLength(20)]
    public string Estado { get; set; } = "ABIERTO";

    [MaxLength(500)]
    public string? Observaciones { get; set; }
}

[Table("MovimientosCajaChica")]
public class MovimientoCajaChica
{
    [Key]
    public int MovimientoCajaId { get; set; }

    public int TurnoCajaId { get; set; }

    [ForeignKey(nameof(TurnoCajaId))]
    public TurnoCaja? TurnoCaja { get; set; }

    public int UsuarioId { get; set; }

    [ForeignKey(nameof(UsuarioId))]
    public Usuario? Usuario { get; set; }

    [Required, MaxLength(15)]
    public string Tipo { get; set; } = "EGRESO";

    [Required, MaxLength(200)]
    public string Concepto { get; set; } = string.Empty;

    [Column(TypeName = "decimal(12,2)")]
    public decimal Monto { get; set; }

    [MaxLength(50)]
    public string? NumeroComprobante { get; set; }

    public DateTime FechaHora { get; set; } = DateTime.Now;
}

[Table("Productos")]
public class Producto
{
    [Key]
    public int ProductoId { get; set; }

    [Required, MaxLength(60)]
    public string Categoria { get; set; } = string.Empty;

    [MaxLength(50)]
    public string? CodigoBarras { get; set; }

    [Required, MaxLength(120)]
    public string Nombre { get; set; } = string.Empty;

    [Column(TypeName = "decimal(12,2)")]
    public decimal CostoCompra { get; set; } = 0;

    [Column(TypeName = "decimal(12,2)")]
    public decimal PrecioVenta { get; set; } = 0;

    public int StockActual { get; set; } = 0;

    public int StockMinimo { get; set; } = 5;

    public bool EsVendible { get; set; } = true;

    public string? FotoUrl { get; set; }

    public bool Activo { get; set; } = true;
}

[Table("Folios")]
public class Folio
{
    [Key]
    public int FolioId { get; set; }

    public int? ReservaId { get; set; }

    [ForeignKey(nameof(ReservaId))]
    public Reserva? Reserva { get; set; }

    public int? ReservaHabitacionId { get; set; }

    [ForeignKey(nameof(ReservaHabitacionId))]
    public ReservaHabitacion? ReservaHabitacion { get; set; }

    public int? HuespedId { get; set; }

    [ForeignKey(nameof(HuespedId))]
    public Huesped? Huesped { get; set; }

    [Required, MaxLength(20)]
    public string TipoFolio { get; set; } = "INDIVIDUAL";

    [Required, MaxLength(20)]
    public string Estado { get; set; } = "ABIERTO";

    [Column(TypeName = "decimal(12,2)")]
    public decimal TotalCargos { get; set; } = 0;

    [Column(TypeName = "decimal(12,2)")]
    public decimal TotalPagos { get; set; } = 0;

    [Column(TypeName = "decimal(12,2)")]
    public decimal SaldoPendiente { get; set; }

    public DateTime FechaApertura { get; set; } = DateTime.Now;

    public DateTime? FechaCierre { get; set; }

    public ICollection<FolioCargo> Cargos { get; set; } = new List<FolioCargo>();
    public ICollection<Pago> Pagos { get; set; } = new List<Pago>();
    public ICollection<Comprobante> Comprobantes { get; set; } = new List<Comprobante>();
}

[Table("FolioCargos")]
public class FolioCargo
{
    [Key]
    public int FolioCargoId { get; set; }

    public int FolioId { get; set; }

    [ForeignKey(nameof(FolioId))]
    public Folio? Folio { get; set; }

    public int? ProductoId { get; set; }

    [ForeignKey(nameof(ProductoId))]
    public Producto? Producto { get; set; }

    public int UsuarioId { get; set; }

    [ForeignKey(nameof(UsuarioId))]
    public Usuario? Usuario { get; set; }

    [Required, MaxLength(30)]
    public string TipoCargo { get; set; } = "HOSPEDAJE";

    [Required, MaxLength(200)]
    public string Descripcion { get; set; } = string.Empty;

    [Column(TypeName = "decimal(10,2)")]
    public decimal Cantidad { get; set; } = 1;

    [Column(TypeName = "decimal(12,2)")]
    public decimal PrecioUnitario { get; set; }

    [Column(TypeName = "decimal(12,2)")]
    public decimal Descuento { get; set; } = 0;

    [Column(TypeName = "decimal(12,2)")]
    public decimal Subtotal { get; set; }

    public DateTime FechaCargo { get; set; } = DateTime.Now;

    public bool Anulado { get; set; } = false;

    public int? ComprobanteId { get; set; }

    [ForeignKey(nameof(ComprobanteId))]
    [System.Text.Json.Serialization.JsonIgnore]
    public Comprobante? Comprobante { get; set; }
}

[Table("KardexInventario")]
public class KardexInventario
{
    [Key]
    public long MovimientoId { get; set; }

    public int ProductoId { get; set; }

    [ForeignKey(nameof(ProductoId))]
    public Producto? Producto { get; set; }

    public int UsuarioId { get; set; }

    [ForeignKey(nameof(UsuarioId))]
    public Usuario? Usuario { get; set; }

    public int? FolioCargoId { get; set; }

    [ForeignKey(nameof(FolioCargoId))]
    public FolioCargo? FolioCargo { get; set; }

    [Required, MaxLength(30)]
    public string TipoMovimiento { get; set; } = "AJUSTE";

    public int Cantidad { get; set; }

    public int StockAnterior { get; set; }

    public int StockNuevo { get; set; }

    [MaxLength(250)]
    public string? Motivo { get; set; }

    public DateTime FechaMovimiento { get; set; } = DateTime.Now;
}

[Table("Comprobantes")]
public class Comprobante
{
    [Key]
    public int ComprobanteId { get; set; }

    public int FolioId { get; set; }

    [ForeignKey(nameof(FolioId))]
    public Folio? Folio { get; set; }

    public int UsuarioId { get; set; }

    [ForeignKey(nameof(UsuarioId))]
    public Usuario? Usuario { get; set; }

    [Required, MaxLength(20)]
    public string TipoComprobante { get; set; } = "BOLETA";

    [Required, MaxLength(10)]
    public string Serie { get; set; } = "B001";

    public int Numero { get; set; }

    [Required, MaxLength(20)]
    public string DocumentoCliente { get; set; } = string.Empty;

    [Required, MaxLength(150)]
    public string NombreCliente { get; set; } = string.Empty;

    [Column(TypeName = "decimal(12,2)")]
    public decimal Subtotal { get; set; }

    [Column(TypeName = "decimal(12,2)")]
    public decimal Impuesto { get; set; }

    [Column(TypeName = "decimal(12,2)")]
    public decimal Total { get; set; }

    [Required, MaxLength(20)]
    public string Estado { get; set; } = "EMITIDO";

    public DateTime FechaEmision { get; set; } = DateTime.Now;

    public ICollection<FolioCargo> Cargos { get; set; } = new List<FolioCargo>();
}

[Table("Pagos")]
public class Pago
{
    [Key]
    public int PagoId { get; set; }

    public int FolioId { get; set; }

    [ForeignKey(nameof(FolioId))]
    public Folio? Folio { get; set; }

    public int TurnoCajaId { get; set; }

    [ForeignKey(nameof(TurnoCajaId))]
    public TurnoCaja? TurnoCaja { get; set; }

    public int? ComprobanteId { get; set; }

    [ForeignKey(nameof(ComprobanteId))]
    public Comprobante? Comprobante { get; set; }

    public int UsuarioId { get; set; }

    [ForeignKey(nameof(UsuarioId))]
    public Usuario? Usuario { get; set; }

    [Required, MaxLength(30)]
    public string MetodoPago { get; set; } = "EFECTIVO";

    [Required, MaxLength(10)]
    public string Moneda { get; set; } = "PEN";

    [Column(TypeName = "decimal(10,4)")]
    public decimal TipoCambio { get; set; } = 1.0000m;

    [Column(TypeName = "decimal(12,2)")]
    public decimal MontoOriginal { get; set; }

    [Column(TypeName = "decimal(12,2)")]
    public decimal MontoMonedaBase { get; set; }

    [MaxLength(80)]
    public string? NumeroReferencia { get; set; }

    public DateTime FechaPago { get; set; } = DateTime.Now;

    public bool Anulado { get; set; } = false;
}
