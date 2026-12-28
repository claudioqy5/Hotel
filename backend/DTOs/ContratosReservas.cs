using System.ComponentModel.DataAnnotations;

namespace HotelPms.Api.DTOs;

public record HabitacionReservaItem(
    int HabitacionId,
    int? TarifaId,
    decimal PrecioPactado,
    int CantidadLlavesEntregadas = 1,
    string? PlacaVehiculo = null,
    string? VehiculoDetalle = null,
    string? EspacioCochera = null
);

public record SolicitudCrearReserva(
    int HuespedTitularId,
    [Required] string Canal,
    DateTime FechaEntradaProgramada,
    DateTime FechaSalidaProgramada,
    bool EsReservaGrupal,
    bool UsarFolioMaestro,
    string? Observaciones,
    [Required] List<HabitacionReservaItem> Habitaciones
);

public record SolicitudWalkIn(
    int HuespedTitularId,
    string Canal,
    DateTime FechaSalidaProgramada,
    bool EsReservaGrupal,
    bool UsarFolioMaestro,
    string? Observaciones,
    [Required] List<HabitacionReservaItem> Habitaciones
);

public record SolicitudCheckInHabitacion(
    int ReservaHabitacionId,
    int CantidadLlavesEntregadas = 1,
    string? PlacaVehiculo = null,
    string? VehiculoDetalle = null,
    string? EspacioCochera = null
);

public record SolicitudCheckIn(
    bool UsarFolioMaestro = false,
    List<SolicitudCheckInHabitacion>? DetalleHabitaciones = null
);

public record SolicitudCheckOut(
    string? TipoObservacion = null,
    [MaxLength(500)] string? Observacion = null
);

public record SolicitudCambioHabitacion(
    int NuevaHabitacionId,
    int? NuevaTarifaId,
    decimal? NuevoPrecioPactado,
    [Required, MaxLength(250)] string MotivoCambio
);

public record SolicitudLlavesCochera(
    int CantidadLlavesEntregadas,
    string? PlacaVehiculo,
    string? VehiculoDetalle,
    string? EspacioCochera
);

public record SolicitudAcompanante(
    int? HuespedId,
    SolicitudHuesped? NuevoHuesped
);
