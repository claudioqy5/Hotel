using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HotelPms.Api.Models;

[Table("IncidenciasMantenimiento")]
public class IncidenciaMantenimiento
{
    [Key]
    public int IncidenciaId { get; set; }

    public int HabitacionId { get; set; }

    [ForeignKey(nameof(HabitacionId))]
    public Habitacion? Habitacion { get; set; }

    public int UsuarioReportaId { get; set; }

    [ForeignKey(nameof(UsuarioReportaId))]
    public Usuario? UsuarioReporta { get; set; }

    public int? UsuarioAsignadoId { get; set; }

    [ForeignKey(nameof(UsuarioAsignadoId))]
    public Usuario? UsuarioAsignado { get; set; }

    [Required, MaxLength(400)]
    public string Descripcion { get; set; } = string.Empty;

    [Required, MaxLength(15)]
    public string Prioridad { get; set; } = "MEDIA";

    public bool BloqueaHabitacion { get; set; } = false;

    [Required, MaxLength(20)]
    public string Estado { get; set; } = "ABIERTA";

    public DateTime FechaReporte { get; set; } = DateTime.Now;

    public DateTime? FechaResolucion { get; set; }
}

[Table("BitacoraTurnos")]
public class BitacoraTurno
{
    [Key]
    public int BitacoraId { get; set; }

    public int? TurnoCajaId { get; set; }

    [ForeignKey(nameof(TurnoCajaId))]
    public TurnoCaja? TurnoCaja { get; set; }

    public int UsuarioId { get; set; }

    [ForeignKey(nameof(UsuarioId))]
    public Usuario? Usuario { get; set; }

    public int? HabitacionId { get; set; }

    [ForeignKey(nameof(HabitacionId))]
    public Habitacion? Habitacion { get; set; }

    [Required, MaxLength(500)]
    public string Mensaje { get; set; } = string.Empty;

    public bool EsPendiente { get; set; } = true;

    public bool Resuelto { get; set; } = false;

    public DateTime FechaRegistro { get; set; } = DateTime.Now;
}

[Table("ObjetosPerdidos")]
public class ObjetoPerdido
{
    [Key]
    public int ObjetoId { get; set; }

    public int? HabitacionId { get; set; }

    [ForeignKey(nameof(HabitacionId))]
    public Habitacion? Habitacion { get; set; }

    public int? HuespedId { get; set; }

    [ForeignKey(nameof(HuespedId))]
    public Huesped? Huesped { get; set; }

    public int UsuarioRegistroId { get; set; }

    [ForeignKey(nameof(UsuarioRegistroId))]
    public Usuario? UsuarioRegistro { get; set; }

    [Required, MaxLength(300)]
    public string Descripcion { get; set; } = string.Empty;

    [MaxLength(150)]
    public string? LugarHallazgo { get; set; }

    [Required, MaxLength(20)]
    public string Estado { get; set; } = "EN_CUSTODIA";

    public DateTime FechaHallazgo { get; set; } = DateTime.Now;

    public DateTime? FechaEntrega { get; set; }
}
