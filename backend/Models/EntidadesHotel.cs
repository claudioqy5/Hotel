using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HotelPms.Api.Models;

[Table("TiposHabitacion")]
public class TipoHabitacion
{
    [Key]
    public int TipoHabitacionId { get; set; }

    [Required, MaxLength(80)]
    public string Nombre { get; set; } = string.Empty;

    [MaxLength(300)]
    public string? Descripcion { get; set; }

    public int CapacidadAdultos { get; set; } = 2;

    public int CapacidadNinos { get; set; } = 0;

    [Column(TypeName = "decimal(12,2)")]
    public decimal PrecioBaseNoche { get; set; }

    public bool Activo { get; set; } = true;

    public ICollection<Habitacion> Habitaciones { get; set; } = new List<Habitacion>();
    public ICollection<Tarifa> Tarifas { get; set; } = new List<Tarifa>();
}

[Table("Habitaciones")]
public class Habitacion
{
    [Key]
    public int HabitacionId { get; set; }

    public int TipoHabitacionId { get; set; }

    [ForeignKey(nameof(TipoHabitacionId))]
    public TipoHabitacion? TipoHabitacion { get; set; }

    [Required, MaxLength(20)]
    public string Numero { get; set; } = string.Empty;

    public int Piso { get; set; }

    [Required, MaxLength(25)]
    public string EstadoOperativo { get; set; } = "DISPONIBLE";

    [Required, MaxLength(25)]
    public string EstadoLimpieza { get; set; } = "LIMPIA";

    [MaxLength(300)]
    public string? Notas { get; set; }

    public bool Activo { get; set; } = true;
}

[Table("Tarifas")]
public class Tarifa
{
    [Key]
    public int TarifaId { get; set; }

    public int TipoHabitacionId { get; set; }

    [ForeignKey(nameof(TipoHabitacionId))]
    public TipoHabitacion? TipoHabitacion { get; set; }

    [Required, MaxLength(100)]
    public string Nombre { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Modalidad { get; set; } = "NOCHE";

    public int? CantidadHoras { get; set; }

    [Column(TypeName = "decimal(12,2)")]
    public decimal Precio { get; set; }

    [Column(TypeName = "date")]
    public DateTime? FechaInicio { get; set; }

    [Column(TypeName = "date")]
    public DateTime? FechaFin { get; set; }

    public bool Activo { get; set; } = true;
}

[Table("Huespedes")]
public class Huesped
{
    [Key]
    public int HuespedId { get; set; }

    [Required, MaxLength(20)]
    public string TipoDocumento { get; set; } = "DNI";

    [Required, MaxLength(30)]
    public string NumeroDocumento { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Nombres { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Apellidos { get; set; } = string.Empty;

    [MaxLength(60)]
    public string? Nacionalidad { get; set; }

    [Column(TypeName = "date")]
    public DateTime? FechaNacimiento { get; set; }

    [MaxLength(30)]
    public string? Telefono { get; set; }

    [MaxLength(120)]
    public string? Email { get; set; }

    public DateTime FechaRegistro { get; set; } = DateTime.Now;

    public bool Activo { get; set; } = true;

    [MaxLength(20)]
    public string? TipoObservacion { get; set; }

    [MaxLength(500)]
    public string? Observacion { get; set; }

    public DateTime? FechaObservacion { get; set; }
}

[Table("ConfiguracionHotel")]
public class ConfiguracionHotel
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.None)]
    public int ConfiguracionHotelId { get; set; } = 1;

    public int ToleranciaMinutos { get; set; } = 15;

    [Column(TypeName = "decimal(10,4)")]
    public decimal TipoCambioUsd { get; set; } = 3.75m;

    [Column(TypeName = "decimal(10,4)")]
    public decimal TipoCambioEur { get; set; } = 4.05m;

    public DateTime FechaActualizacion { get; set; } = DateTime.Now;
}
