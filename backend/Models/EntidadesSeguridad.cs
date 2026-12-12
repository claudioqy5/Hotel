using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HotelPms.Api.Models;

[Table("Usuarios")]
public class Usuario
{
    [Key]
    public int UsuarioId { get; set; }

    [Required, MaxLength(100)]
    public string Nombres { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Apellidos { get; set; } = string.Empty;

    [Required, MaxLength(50)]
    public string Username { get; set; } = string.Empty;

    [Required, MaxLength(255)]
    public string PasswordHash { get; set; } = string.Empty;

    [MaxLength(120)]
    public string? Email { get; set; }

    [Required, MaxLength(20)]
    public string Rol { get; set; } = "RECEPCIONISTA";

    public bool Activo { get; set; } = true;

    public DateTime FechaCreacion { get; set; } = DateTime.Now;
}

[Table("AuditoriaLogs")]
public class AuditoriaLog
{
    [Key]
    public long LogId { get; set; }

    public int UsuarioId { get; set; }

    [ForeignKey(nameof(UsuarioId))]
    public Usuario? Usuario { get; set; }

    [Required, MaxLength(80)]
    public string TablaAfectada { get; set; } = string.Empty;

    [Required, MaxLength(50)]
    public string RegistroId { get; set; } = string.Empty;

    [Required, MaxLength(30)]
    public string Accion { get; set; } = string.Empty;

    public string? Detalle { get; set; }

    public DateTime FechaHora { get; set; } = DateTime.Now;
}
