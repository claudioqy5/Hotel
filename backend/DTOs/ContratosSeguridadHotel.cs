using System.ComponentModel.DataAnnotations;

namespace HotelPms.Api.DTOs;

public record SolicitudIngreso(
    [Required] string Username,
    [Required] string Contrasena
);

public record UsuarioResumenDto(
    int UsuarioId,
    string Nombres,
    string Apellidos,
    string Username,
    string? Email,
    string Rol,
    bool Activo,
    DateTime FechaCreacion
);

public record RespuestaIngreso(
    string Token,
    DateTime ExpiraEn,
    UsuarioResumenDto Usuario
);

public record SolicitudCrearUsuario(
    [Required, MaxLength(100)] string Nombres,
    [Required, MaxLength(100)] string Apellidos,
    [Required, MaxLength(50)] string Username,
    [Required, MinLength(6)] string Contrasena,
    [MaxLength(120)] string? Email,
    [Required] string Rol
);

public record SolicitudActualizarUsuario(
    [Required, MaxLength(100)] string Nombres,
    [Required, MaxLength(100)] string Apellidos,
    [MaxLength(120)] string? Email,
    [Required] string Rol,
    bool Activo
);

public record SolicitudCambiarContrasena(
    [Required, MinLength(6)] string NuevaContrasena
);

public record SolicitudTipoHabitacion(
    [Required, MaxLength(80)] string Nombre,
    [MaxLength(300)] string? Descripcion,
    int CapacidadAdultos,
    int CapacidadNinos,
    decimal PrecioBaseNoche,
    bool Activo = true
);

public record SolicitudHabitacion(
    int TipoHabitacionId,
    [Required, MaxLength(20)] string Numero,
    int Piso,
    [MaxLength(300)] string? Notas,
    bool Activo = true
);

public record SolicitudCambiarEstadoHabitacion(
    string? EstadoOperativo,
    string? EstadoLimpieza,
    string? Notas
);

public record SolicitudTarifa(
    int TipoHabitacionId,
    [Required, MaxLength(100)] string Nombre,
    [Required] string Modalidad,
    int? CantidadHoras,
    decimal Precio,
    DateTime? FechaInicio,
    DateTime? FechaFin,
    bool Activo = true
);

public record SolicitudHuesped(
    [Required, MaxLength(20)] string TipoDocumento,
    [Required, MaxLength(30)] string NumeroDocumento,
    [Required, MaxLength(100)] string Nombres,
    [Required, MaxLength(100)] string Apellidos,
    [MaxLength(60)] string? Nacionalidad,
    DateTime? FechaNacimiento,
    [MaxLength(30)] string? Telefono,
    [MaxLength(120)] string? Email,
    [MaxLength(20)] string? TipoObservacion = null,
    [MaxLength(500)] string? Observacion = null
);

public record SolicitudActualizarConfiguracion(
    int? ToleranciaMinutos = null,
    decimal? TipoCambioUsd = null,
    decimal? TipoCambioEur = null
);
