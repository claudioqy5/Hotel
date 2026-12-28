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

        var estadiasActivas = await _contexto.ReservaHabitaciones
            .Include(rh => rh.Reserva).ThenInclude(r => r!.HuespedTitular)
            .Where(rh => rh.Estado == "ACTIVA"
                && rh.Reserva != null
                && rh.Reserva.Estado == "EN_CASA")
            .Select(rh => new
            {
                rh.ReservaHabitacionId,
                rh.ReservaId,
                rh.HabitacionId,
                rh.Reserva!.CodigoReserva,
                rh.Reserva.Estado,
                Huesped = rh.Reserva.HuespedTitular != null
                    ? $"{rh.Reserva.HuespedTitular.Nombres} {rh.Reserva.HuespedTitular.Apellidos}"
                    : "",
                rh.FechaInicio,
                rh.FechaFin
            })
            .ToListAsync();

        return Ok(new
        {
            FechaInicio = inicio,
            FechaFin = fin,
            Dias = cantDias,
            Habitaciones = habitaciones,
            Asignaciones = asignaciones,
            EstadiasActivas = estadiasActivas
        });
    }

    [HttpGet("resumen-mensual")]
    public async Task<IActionResult> ObtenerResumenMensual([FromQuery] int? anio = null, [FromQuery] int? mes = null)
    {
        var anioReal = anio ?? DateTime.Today.Year;
        var mesReal = Math.Clamp(mes ?? DateTime.Today.Month, 1, 12);
        var inicioMes = new DateTime(anioReal, mesReal, 1);
        var finMes = inicioMes.AddMonths(1);
        var diasEnMes = DateTime.DaysInMonth(anioReal, mesReal);

        var habitaciones = await _contexto.Habitaciones
            .Include(h => h.TipoHabitacion)
            .Where(h => h.Activo)
            .OrderBy(h => h.Piso).ThenBy(h => h.Numero)
            .ToListAsync();

        var reservasMes = await _contexto.Reservas
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Tarifa)
            .Where(r => r.FechaEntradaProgramada < finMes && r.FechaSalidaProgramada > inicioMes)
            .ToListAsync();

        var asignacionesValidas = reservasMes
            .Where(r => r.Estado != "CANCELADA" && r.Estado != "NO_SHOW")
            .SelectMany(r => r.HabitacionesAsignadas
                .Where(rh => rh.Estado != "CANCELADA" && rh.FechaInicio < finMes && rh.FechaFin > inicioMes)
                .Select(rh => new { Reserva = r, Asignacion = rh }))
            .ToList();

        var totalHabitacionesActivas = habitaciones.Count(h => h.EstadoOperativo != "BLOQUEADA");
        var dias = new List<object>();

        for (var d = 1; d <= diasEnMes; d++)
        {
            var dia = new DateTime(anioReal, mesReal, d);
            var diaSig = dia.AddDays(1);

            var ocupadasDia = asignacionesValidas
                .Where(x => x.Asignacion.FechaInicio < diaSig && x.Asignacion.FechaFin > dia)
                .Select(x => x.Asignacion.HabitacionId)
                .Distinct()
                .Count();

            var llegadas = reservasMes.Count(r =>
                r.Estado != "CANCELADA" && r.Estado != "NO_SHOW" && r.FechaEntradaProgramada.Date == dia);

            var salidas = reservasMes.Count(r =>
                r.Estado != "CANCELADA" && r.Estado != "NO_SHOW" && r.FechaSalidaProgramada.Date == dia);

            var pct = totalHabitacionesActivas > 0
                ? Math.Round((decimal)ocupadasDia / totalHabitacionesActivas * 100m, 1)
                : 0m;

            dias.Add(new
            {
                Fecha = dia.ToString("yyyy-MM-dd"),
                Dia = d,
                HabitacionesOcupadas = ocupadasDia,
                TotalHabitaciones = totalHabitacionesActivas,
                PorcentajeOcupacion = Math.Min(100m, pct),
                Llegadas = llegadas,
                Salidas = salidas
            });
        }

        var porHabitacion = habitaciones.Select(h =>
        {
            var asigHab = asignacionesValidas.Where(x => x.Asignacion.HabitacionId == h.HabitacionId).ToList();
            var diasOcupados = 0;
            for (var d = 1; d <= diasEnMes; d++)
            {
                var dia = new DateTime(anioReal, mesReal, d);
                var diaSig = dia.AddDays(1);
                if (asigHab.Any(x => x.Asignacion.FechaInicio < diaSig && x.Asignacion.FechaFin > dia))
                    diasOcupados++;
            }

            decimal ingresoEst = 0m;
            foreach (var item in asigHab)
            {
                var rh = item.Asignacion;
                if (rh.Tarifa != null && rh.Tarifa.Modalidad == "HORAS")
                {
                    ingresoEst += rh.PrecioPactado;
                }
                else
                {
                    var ini = rh.FechaInicio.Date < inicioMes ? inicioMes : rh.FechaInicio.Date;
                    var end = rh.FechaFin.Date > finMes ? finMes : rh.FechaFin.Date;
                    var noches = Math.Max(1, (int)(end - ini).TotalDays);
                    ingresoEst += noches * rh.PrecioPactado;
                }
            }

            return new
            {
                h.HabitacionId,
                h.Numero,
                TipoNombre = h.TipoHabitacion?.Nombre ?? "",
                h.Piso,
                DiasOcupados = diasOcupados,
                PorcentajeOcupacion = Math.Round((decimal)diasOcupados / diasEnMes * 100m, 1),
                CantidadEstadias = asigHab.Count,
                IngresoEstimado = Math.Round(ingresoEst, 2)
            };
        }).ToList();

        var totalNochesDisponibles = Math.Max(1, totalHabitacionesActivas * diasEnMes);
        var totalDiasOcupados = porHabitacion.Sum(p => p.DiasOcupados);
        var ocupacionMensual = totalHabitacionesActivas > 0
            ? Math.Round((decimal)totalDiasOcupados / totalNochesDisponibles * 100m, 1)
            : 0m;

        return Ok(new
        {
            Anio = anioReal,
            Mes = mesReal,
            DiasEnMes = diasEnMes,
            Totales = new
            {
                TotalReservas = reservasMes.Count,
                Confirmadas = reservasMes.Count(r => r.Estado == "CONFIRMADA" || r.Estado == "PENDIENTE"),
                EnCasa = reservasMes.Count(r => r.Estado == "EN_CASA"),
                CheckOut = reservasMes.Count(r => r.Estado == "CHECK_OUT"),
                Canceladas = reservasMes.Count(r => r.Estado == "CANCELADA" || r.Estado == "NO_SHOW"),
                PorcentajeOcupacion = Math.Min(100m, ocupacionMensual),
                IngresoEstimado = Math.Round(porHabitacion.Sum(p => p.IngresoEstimado), 2),
                TotalHabitacionesActivas = totalHabitacionesActivas
            },
            PorCanal = reservasMes
                .Where(r => r.Estado != "CANCELADA" && r.Estado != "NO_SHOW")
                .GroupBy(r => r.Canal)
                .Select(g => new { Canal = g.Key, Cantidad = g.Count() })
                .ToList(),
            Dias = dias,
            PorHabitacion = porHabitacion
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

    [HttpGet("{id:int}/excedente")]
    public async Task<IActionResult> ObtenerExcedente(int id, [FromQuery] int? toleranciaMinutos = null)
        => Ok(await _servicioReservas.CalcularExcedenteAsync(id, null, toleranciaMinutos));

    [HttpPost("{id:int}/aplicar-excedente")]
    public async Task<IActionResult> AplicarExcedente(int id, [FromQuery] int? toleranciaMinutos = null)
    {
        var (cargosAgregados, totalAplicado, detalle) = await _servicioReservas.AplicarExcedenteAsync(id, User.ObtenerUsuarioId(), null, toleranciaMinutos);
        return Ok(new
        {
            cargosAgregados,
            totalAplicado,
            detalle
        });
    }

    [HttpPost("{id:int}/check-out")]
    public async Task<IActionResult> CheckOut(int id, [FromQuery] int? toleranciaMinutos = null, [FromBody] SolicitudCheckOut? solicitud = null)
    {
        var reserva = await _servicioReservas.HacerCheckOutAsync(
            id,
            User.ObtenerUsuarioId(),
            toleranciaMinutos,
            solicitud?.TipoObservacion,
            solicitud?.Observacion);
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
