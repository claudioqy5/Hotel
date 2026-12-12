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
[Route("api/reservas")]
[Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA")]
public class ReservasControlador : ControllerBase
{
    private readonly ContextoHotel _contexto;
    private readonly ServicioReservas _servicioReservas;

    public ReservasControlador(ContextoHotel contexto, ServicioReservas servicioReservas)
    {
        _contexto = contexto;
        _servicioReservas = servicioReservas;
    }

    [HttpGet("rack")]
    public async Task<IActionResult> ObtenerRack([FromQuery] DateTime? fechaInicio = null, [FromQuery] int dias = 14)
    {
        var inicio = (fechaInicio ?? DateTime.Today).Date;
        var cantDias = Math.Clamp(dias, 3, 31);
        var fin = inicio.AddDays(cantDias);

        var habitaciones = await _contexto.Habitaciones
            .Include(h => h.TipoHabitacion)
            .Where(h => h.Activo)
            .OrderBy(h => h.Piso).ThenBy(h => h.Numero)
            .Select(h => new
            {
                h.HabitacionId,
                h.Numero,
                h.Piso,
                h.TipoHabitacionId,
                TipoNombre = h.TipoHabitacion != null ? h.TipoHabitacion.Nombre : "",
                PrecioBaseNoche = h.TipoHabitacion != null ? h.TipoHabitacion.PrecioBaseNoche : 0m,
                h.EstadoOperativo,
                h.EstadoLimpieza
            })
            .ToListAsync();

        var asignaciones = await _contexto.ReservaHabitaciones
            .Include(rh => rh.Reserva).ThenInclude(r => r!.HuespedTitular)
            .Where(rh => rh.Estado == "ACTIVA"
                && rh.Reserva != null
                && rh.Reserva.Estado != "CANCELADA"
                && rh.Reserva.Estado != "NO_SHOW"
                && rh.FechaInicio < fin
                && rh.FechaFin > inicio)
            .Select(rh => new
            {
                rh.ReservaHabitacionId,
                rh.ReservaId,
                rh.HabitacionId,
                rh.Reserva!.CodigoReserva,
                rh.Reserva.Estado,
                rh.Reserva.Canal,
                rh.Reserva.EsReservaGrupal,
                Huesped = rh.Reserva.HuespedTitular != null
                    ? $"{rh.Reserva.HuespedTitular.Nombres} {rh.Reserva.HuespedTitular.Apellidos}"
                    : "",
                rh.FechaInicio,
                rh.FechaFin,
                rh.PrecioPactado
            })
            .ToListAsync();

        return Ok(new
        {
            FechaInicio = inicio,
            FechaFin = fin,
            Dias = cantDias,
            Habitaciones = habitaciones,
            Asignaciones = asignaciones
        });
    }

    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] string? estado = null, [FromQuery] string? buscar = null)
    {
        var q = _contexto.Reservas
            .Include(r => r.HuespedTitular)
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Habitacion)
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Tarifa)
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Acompanantes).ThenInclude(a => a.Huesped)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(estado))
            q = q.Where(r => r.Estado == estado);

        if (!string.IsNullOrWhiteSpace(buscar))
        {
            var term = buscar.Trim().ToLower();
            q = q.Where(r =>
                r.CodigoReserva.ToLower().Contains(term) ||
                (r.HuespedTitular != null && (
                    r.HuespedTitular.Nombres.ToLower().Contains(term) ||
                    r.HuespedTitular.Apellidos.ToLower().Contains(term) ||
                    r.HuespedTitular.NumeroDocumento.ToLower().Contains(term))));
        }

        var lista = await q
            .OrderByDescending(r => r.FechaCreacion)
            .Take(150)
            .Select(r => new
            {
                r.ReservaId,
                r.CodigoReserva,
                r.HuespedTitularId,
                HuespedTitular = r.HuespedTitular == null ? null : new
                {
                    r.HuespedTitular.HuespedId,
                    r.HuespedTitular.TipoDocumento,
                    r.HuespedTitular.NumeroDocumento,
                    NombreCompleto = r.HuespedTitular.Nombres + " " + r.HuespedTitular.Apellidos,
                    r.HuespedTitular.Telefono,
                    r.HuespedTitular.Nacionalidad
                },
                r.Canal,
                r.FechaCreacion,
                r.FechaEntradaProgramada,
                r.FechaSalidaProgramada,
                r.FechaCheckInReal,
                r.FechaCheckOutReal,
                r.Estado,
                r.EsReservaGrupal,
                r.Observaciones,
                Habitaciones = r.HabitacionesAsignadas.Select(rh => new
                {
                    rh.ReservaHabitacionId,
                    rh.HabitacionId,
                    NumeroHabitacion = rh.Habitacion != null ? rh.Habitacion.Numero : "",
                    rh.TarifaId,
                    TarifaNombre = rh.Tarifa != null ? rh.Tarifa.Nombre : null,
                    Modalidad = rh.Tarifa != null ? rh.Tarifa.Modalidad : "NOCHE",
                    rh.FechaInicio,
                    rh.FechaFin,
                    rh.PrecioPactado,
                    rh.CantidadLlavesEntregadas,
                    rh.PlacaVehiculo,
                    rh.VehiculoDetalle,
                    rh.EspacioCochera,
                    rh.Estado,
                    rh.MotivoCambio,
                    Acompanantes = rh.Acompanantes.Select(a => new
                    {
                        a.AcompananteId,
                        a.HuespedId,
                        NombreCompleto = a.Huesped != null ? a.Huesped.Nombres + " " + a.Huesped.Apellidos : "",
                        Documento = a.Huesped != null ? a.Huesped.TipoDocumento + " " + a.Huesped.NumeroDocumento : "",
                        a.FechaIngreso,
                        a.FechaSalida
                    })
                })
            })
            .ToListAsync();

        return Ok(lista);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> ObtenerDetalle(int id)
    {
        var reserva = await _contexto.Reservas
            .Include(r => r.HuespedTitular)
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Habitacion)
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Tarifa)
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Acompanantes).ThenInclude(a => a.Huesped)
            .FirstOrDefaultAsync(r => r.ReservaId == id);

        if (reserva == null) return NotFound(new { mensaje = "Reserva no encontrada." });

        var folios = await _contexto.Folios
            .Where(f => f.ReservaId == id)
            .Select(f => new
            {
                f.FolioId,
                f.TipoFolio,
                f.Estado,
                f.ReservaHabitacionId,
                f.TotalCargos,
                f.TotalPagos,
                SaldoPendiente = f.TotalCargos - f.TotalPagos
            })
            .ToListAsync();

        return Ok(new
        {
            reserva.ReservaId,
            reserva.CodigoReserva,
            reserva.Canal,
            reserva.Estado,
            reserva.EsReservaGrupal,
            reserva.FechaEntradaProgramada,
            reserva.FechaSalidaProgramada,
            reserva.FechaCheckInReal,
            reserva.FechaCheckOutReal,
            reserva.Observaciones,
            HuespedTitular = reserva.HuespedTitular,
            Habitaciones = reserva.HabitacionesAsignadas.Select(rh => new
            {
                rh.ReservaHabitacionId,
                rh.HabitacionId,
                NumeroHabitacion = rh.Habitacion?.Numero,
                rh.TarifaId,
                TarifaNombre = rh.Tarifa?.Nombre,
                rh.FechaInicio,
                rh.FechaFin,
                rh.PrecioPactado,
                rh.CantidadLlavesEntregadas,
                rh.PlacaVehiculo,
                rh.VehiculoDetalle,
                rh.EspacioCochera,
                rh.Estado,
                rh.MotivoCambio,
                Acompanantes = rh.Acompanantes.Select(a => new
                {
                    a.AcompananteId,
                    a.HuespedId,
                    NombreCompleto = a.Huesped != null ? $"{a.Huesped.Nombres} {a.Huesped.Apellidos}" : "",
                    Documento = a.Huesped != null ? $"{a.Huesped.TipoDocumento} {a.Huesped.NumeroDocumento}" : "",
                    a.FechaIngreso,
                    a.FechaSalida
                })
            }),
            Folios = folios
        });
    }

    [HttpPost]
    public async Task<IActionResult> Crear([FromBody] SolicitudCrearReserva solicitud)
    {
        var reserva = await _servicioReservas.CrearReservaAsync(User.ObtenerUsuarioId(), solicitud);
        return Ok(new { reserva.ReservaId, reserva.CodigoReserva, reserva.Estado });
    }

    [HttpPost("walk-in")]
    public async Task<IActionResult> RegistrarWalkIn([FromBody] SolicitudWalkIn solicitud)
    {
        var reserva = await _servicioReservas.RegistrarWalkInAsync(User.ObtenerUsuarioId(), solicitud);
        return Ok(new { reserva.ReservaId, reserva.CodigoReserva, reserva.Estado });
    }

    [HttpPost("{id:int}/check-in")]
    public async Task<IActionResult> CheckIn(int id, [FromBody] SolicitudCheckIn solicitud)
    {
        var reserva = await _servicioReservas.HacerCheckInAsync(id, User.ObtenerUsuarioId(), solicitud);
        return Ok(new { reserva.ReservaId, reserva.CodigoReserva, reserva.Estado, reserva.FechaCheckInReal });
    }

    [HttpPost("{id:int}/check-out")]
    public async Task<IActionResult> CheckOut(int id)
    {
        var reserva = await _servicioReservas.HacerCheckOutAsync(id, User.ObtenerUsuarioId());
        return Ok(new { reserva.ReservaId, reserva.CodigoReserva, reserva.Estado, reserva.FechaCheckOutReal });
    }

    [HttpPost("{id:int}/cancelar")]
    public async Task<IActionResult> Cancelar(int id)
    {
        await _servicioReservas.ActualizarEstadoReservaAsync(id, "CANCELADA", User.ObtenerUsuarioId());
        return Ok(new { mensaje = "Reserva cancelada." });
    }

    [HttpPost("{id:int}/no-show")]
    public async Task<IActionResult> MarcarNoShow(int id)
    {
        await _servicioReservas.ActualizarEstadoReservaAsync(id, "NO_SHOW", User.ObtenerUsuarioId());
        return Ok(new { mensaje = "Reserva marcada como NO_SHOW." });
    }

    [HttpPost("asignaciones/{reservaHabitacionId:int}/cambiar-habitacion")]
    public async Task<IActionResult> CambiarHabitacion(int reservaHabitacionId, [FromBody] SolicitudCambioHabitacion solicitud)
    {
        var nueva = await _servicioReservas.CambiarHabitacionAsync(reservaHabitacionId, User.ObtenerUsuarioId(), solicitud);
        return Ok(new { nueva.ReservaHabitacionId, nueva.HabitacionId, nueva.Estado });
    }

    [HttpPut("asignaciones/{reservaHabitacionId:int}/llaves-cochera")]
    public async Task<IActionResult> ActualizarLlavesCochera(int reservaHabitacionId, [FromBody] SolicitudLlavesCochera solicitud)
    {
        var rh = await _contexto.ReservaHabitaciones.FirstOrDefaultAsync(x => x.ReservaHabitacionId == reservaHabitacionId);
        if (rh == null) return NotFound(new { mensaje = "Asignación no encontrada." });

        rh.CantidadLlavesEntregadas = Math.Max(1, solicitud.CantidadLlavesEntregadas);
        rh.PlacaVehiculo = solicitud.PlacaVehiculo?.Trim().ToUpperInvariant();
        rh.VehiculoDetalle = solicitud.VehiculoDetalle?.Trim();
        rh.EspacioCochera = solicitud.EspacioCochera?.Trim();

        await _contexto.SaveChangesAsync();
        return Ok(rh);
    }

    [HttpPost("asignaciones/{reservaHabitacionId:int}/acompanantes")]
    public async Task<IActionResult> AgregarAcompanante(int reservaHabitacionId, [FromBody] SolicitudAcompanante solicitud)
    {
        var rh = await _contexto.ReservaHabitaciones.FirstOrDefaultAsync(x => x.ReservaHabitacionId == reservaHabitacionId);
        if (rh == null) return NotFound(new { mensaje = "Asignación no encontrada." });

        int huespedId;
        if (solicitud.HuespedId.HasValue)
        {
            huespedId = solicitud.HuespedId.Value;
        }
        else if (solicitud.NuevoHuesped != null)
        {
            var doc = solicitud.NuevoHuesped.NumeroDocumento.Trim().ToUpperInvariant();
            var tipo = solicitud.NuevoHuesped.TipoDocumento.Trim().ToUpperInvariant();
            var existente = await _contexto.Huespedes.FirstOrDefaultAsync(h => h.TipoDocumento == tipo && h.NumeroDocumento == doc);
            if (existente != null)
            {
                huespedId = existente.HuespedId;
            }
            else
            {
                var nuevo = new Huesped
                {
                    TipoDocumento = tipo,
                    NumeroDocumento = doc,
                    Nombres = solicitud.NuevoHuesped.Nombres.Trim(),
                    Apellidos = solicitud.NuevoHuesped.Apellidos.Trim(),
                    Nacionalidad = solicitud.NuevoHuesped.Nacionalidad?.Trim(),
                    FechaNacimiento = solicitud.NuevoHuesped.FechaNacimiento?.Date,
                    Telefono = solicitud.NuevoHuesped.Telefono?.Trim(),
                    Email = solicitud.NuevoHuesped.Email?.Trim()
                };
                _contexto.Huespedes.Add(nuevo);
                await _contexto.SaveChangesAsync();
                huespedId = nuevo.HuespedId;
            }
        }
        else
        {
            return BadRequest(new { mensaje = "Debe seleccionar o registrar un huésped acompañante." });
        }

        var yaActivo = await _contexto.EstadiaAcompanantes
            .AnyAsync(a => a.ReservaHabitacionId == reservaHabitacionId && a.HuespedId == huespedId && a.FechaSalida == null);
        if (yaActivo)
            return BadRequest(new { mensaje = "El acompañante ya se encuentra registrado en esta habitación." });

        var acomp = new EstadiaAcompanante
        {
            ReservaHabitacionId = reservaHabitacionId,
            HuespedId = huespedId,
            FechaIngreso = DateTime.Now
        };
        _contexto.EstadiaAcompanantes.Add(acomp);
        await _contexto.SaveChangesAsync();

        return Ok(acomp);
    }

    [HttpPatch("acompanantes/{acompananteId:int}/salida")]
    public async Task<IActionResult> RegistrarSalidaAcompanante(int acompananteId)
    {
        var acomp = await _contexto.EstadiaAcompanantes.FirstOrDefaultAsync(a => a.AcompananteId == acompananteId);
        if (acomp == null) return NotFound(new { mensaje = "Registro de acompañante no encontrado." });

        acomp.FechaSalida = DateTime.Now;
        await _contexto.SaveChangesAsync();
        return Ok(acomp);
    }
}
