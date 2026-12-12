using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HotelPms.Api.Models;

[Table("Reservas")]
public class Reserva
{
    [Key]
    public int ReservaId { get; set; }

    [Required, MaxLength(20)]
    public string CodigoReserva { get; set; } = string.Empty;

    public int HuespedTitularId { get; set; }

    [ForeignKey(nameof(HuespedTitularId))]
    public Huesped? HuespedTitular { get; set; }

    public int UsuarioRegistroId { get; set; }

    [ForeignKey(nameof(UsuarioRegistroId))]
    public Usuario? UsuarioRegistro { get; set; }

    [Required, MaxLength(30)]
    public string Canal { get; set; } = "DIRECTO";

    public DateTime FechaCreacion { get; set; } = DateTime.Now;

    public DateTime FechaEntradaProgramada { get; set; }

    public DateTime FechaSalidaProgramada { get; set; }

    public DateTime? FechaCheckInReal { get; set; }

    public DateTime? FechaCheckOutReal { get; set; }

    [Required, MaxLength(25)]
    public string Estado { get; set; } = "CONFIRMADA";

    public bool EsReservaGrupal { get; set; } = false;

    [MaxLength(500)]
    public string? Observaciones { get; set; }

    public ICollection<ReservaHabitacion> HabitacionesAsignadas { get; set; } = new List<ReservaHabitacion>();
}

[Table("ReservaHabitaciones")]
public class ReservaHabitacion
{
    [Key]
    public int ReservaHabitacionId { get; set; }

    public int ReservaId { get; set; }

    [ForeignKey(nameof(ReservaId))]
    public Reserva? Reserva { get; set; }

    public int HabitacionId { get; set; }

    [ForeignKey(nameof(HabitacionId))]
    public Habitacion? Habitacion { get; set; }

    public int? TarifaId { get; set; }

    [ForeignKey(nameof(TarifaId))]
    public Tarifa? Tarifa { get; set; }

    public DateTime FechaInicio { get; set; }

    public DateTime FechaFin { get; set; }

    [Column(TypeName = "decimal(12,2)")]
    public decimal PrecioPactado { get; set; }

    public int CantidadLlavesEntregadas { get; set; } = 1;

    [MaxLength(20)]
    public string? PlacaVehiculo { get; set; }

    [MaxLength(80)]
    public string? VehiculoDetalle { get; set; }

    [MaxLength(20)]
    public string? EspacioCochera { get; set; }

    [Required, MaxLength(25)]
    public string Estado { get; set; } = "ACTIVA";

    [MaxLength(250)]
    public string? MotivoCambio { get; set; }

    public ICollection<EstadiaAcompanante> Acompanantes { get; set; } = new List<EstadiaAcompanante>();
}

[Table("EstadiaAcompanantes")]
public class EstadiaAcompanante
{
    [Key]
    public int AcompananteId { get; set; }

    public int ReservaHabitacionId { get; set; }

    [ForeignKey(nameof(ReservaHabitacionId))]
    public ReservaHabitacion? ReservaHabitacion { get; set; }

    public int HuespedId { get; set; }

    [ForeignKey(nameof(HuespedId))]
    public Huesped? Huesped { get; set; }

    public DateTime FechaIngreso { get; set; } = DateTime.Now;

    public DateTime? FechaSalida { get; set; }
}
