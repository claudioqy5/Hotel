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
[Route("api/caja")]
[Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA")]
public class CajaControlador : ControllerBase
{
    private readonly ContextoHotel _contexto;
    private readonly ServicioCaja _servicioCaja;

    public CajaControlador(ContextoHotel contexto, ServicioCaja servicioCaja)
    {
        _contexto = contexto;
        _servicioCaja = servicioCaja;
    }

    [HttpGet("turno-activo")]
    public async Task<IActionResult> ObtenerTurnoActivo()
    {
        var turno = await _servicioCaja.ObtenerTurnoActivoAsync(User.ObtenerUsuarioId());
        if (turno == null)
            return Ok(new { hayTurnoActivo = false });

        var resumen = await _servicioCaja.ObtenerResumenTurnoAsync(turno.TurnoCajaId);
        return Ok(new { hayTurnoActivo = true, detalle = resumen });
    }

    [HttpGet("turnos")]
    public async Task<IActionResult> ListarTurnos([FromQuery] int limite = 50)
    {
        var turnos = await _contexto.TurnosCaja
            .Include(t => t.Usuario)
            .OrderByDescending(t => t.FechaApertura)
            .Take(Math.Clamp(limite, 1, 200))
            .Select(t => new
            {
                t.TurnoCajaId,
                t.UsuarioId,
                Usuario = t.Usuario != null ? $"{t.Usuario.Nombres} {t.Usuario.Apellidos}" : "",
                t.FechaApertura,
                t.FechaCierre,
                t.MontoInicial,
                t.TotalIngresosEfectivo,
                t.TotalEgresosEfectivo,
                MontoFinalEsperado = t.MontoFinalEsperado ?? (t.MontoInicial + t.TotalIngresosEfectivo - t.TotalEgresosEfectivo),
                t.MontoFinalReal,
                t.Diferencia,
                t.Estado,
                t.Observaciones
            })
            .ToListAsync();

        return Ok(turnos);
    }

    [HttpGet("turnos/{id:int}")]
    public async Task<IActionResult> ObtenerResumenTurno(int id)
    {
        var resumen = await _servicioCaja.ObtenerResumenTurnoAsync(id);
        return Ok(resumen);
    }

    [HttpPost("abrir")]
    public async Task<IActionResult> Abrir([FromBody] SolicitudAbrirCaja solicitud)
    {
        var turno = await _servicioCaja.AbrirTurnoAsync(User.ObtenerUsuarioId(), solicitud);
        return Ok(turno);
    }

    [HttpPost("{turnoId:int}/cerrar")]
    public async Task<IActionResult> Cerrar(int turnoId, [FromBody] SolicitudCerrarCaja solicitud)
    {
        var turno = await _servicioCaja.CerrarTurnoAsync(turnoId, User.ObtenerUsuarioId(), User.ObtenerRol(), solicitud);
        return Ok(turno);
    }

    [HttpPost("{turnoId:int}/caja-chica")]
    public async Task<IActionResult> RegistrarMovimientoCajaChica(int turnoId, [FromBody] SolicitudMovimientoCajaChica solicitud)
    {
        var mov = await _servicioCaja.RegistrarMovimientoCajaChicaAsync(turnoId, User.ObtenerUsuarioId(), solicitud);
        return Ok(mov);
    }
}

[ApiController]
[Route("api/mantenimiento")]
[Authorize]
public class MantenimientoControlador : ControllerBase
{
    private readonly ContextoHotel _contexto;

    public MantenimientoControlador(ContextoHotel contexto)
    {
        _contexto = contexto;
    }

    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] string? estado = null, [FromQuery] string? prioridad = null)
    {
        var q = _contexto.IncidenciasMantenimiento
            .Include(i => i.Habitacion)
            .Include(i => i.UsuarioReporta)
            .Include(i => i.UsuarioAsignado)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(estado)) q = q.Where(i => i.Estado == estado);
        if (!string.IsNullOrWhiteSpace(prioridad)) q = q.Where(i => i.Prioridad == prioridad);

        var lista = await q
            .OrderByDescending(i => i.FechaReporte)
            .Select(i => new
            {
                i.IncidenciaId,
                i.HabitacionId,
                HabitacionNumero = i.Habitacion != null ? i.Habitacion.Numero : "",
                i.UsuarioReportaId,
                Reporta = i.UsuarioReporta != null ? $"{i.UsuarioReporta.Nombres} {i.UsuarioReporta.Apellidos}" : "",
                i.UsuarioAsignadoId,
                Asignado = i.UsuarioAsignado != null ? $"{i.UsuarioAsignado.Nombres} {i.UsuarioAsignado.Apellidos}" : null,
                i.Descripcion,
                i.Prioridad,
                i.BloqueaHabitacion,
                i.Estado,
                i.FechaReporte,
                i.FechaResolucion
            })
            .ToListAsync();

        return Ok(lista);
    }

    [HttpPost]
    public async Task<IActionResult> Crear([FromBody] SolicitudIncidencia solicitud)
    {
        var hab = await _contexto.Habitaciones.FirstOrDefaultAsync(h => h.HabitacionId == solicitud.HabitacionId);
        if (hab == null) return NotFound(new { mensaje = "Habitación no encontrada." });

        var incidencia = new IncidenciaMantenimiento
        {
            HabitacionId = solicitud.HabitacionId,
            UsuarioReportaId = User.ObtenerUsuarioId(),
            UsuarioAsignadoId = solicitud.UsuarioAsignadoId,
            Descripcion = solicitud.Descripcion.Trim(),
            Prioridad = solicitud.Prioridad,
            BloqueaHabitacion = solicitud.BloqueaHabitacion,
            Estado = "ABIERTA",
            FechaReporte = DateTime.Now
        };

        if (solicitud.BloqueaHabitacion && hab.EstadoOperativo != "OCUPADA")
        {
            hab.EstadoOperativo = "BLOQUEADA";
            hab.EstadoLimpieza = "MANTENIMIENTO";
        }

        _contexto.IncidenciasMantenimiento.Add(incidencia);
        await _contexto.SaveChangesAsync();
        return Ok(incidencia);
    }

    [HttpPatch("{id:int}")]
    [Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA,MANTENIMIENTO")]
    public async Task<IActionResult> Actualizar(int id, [FromBody] SolicitudActualizarIncidencia solicitud)
    {
        var incidencia = await _contexto.IncidenciasMantenimiento
            .Include(i => i.Habitacion)
            .FirstOrDefaultAsync(i => i.IncidenciaId == id);

        if (incidencia == null) return NotFound(new { mensaje = "Incidencia no encontrada." });

        if (solicitud.UsuarioAsignadoId.HasValue)
            incidencia.UsuarioAsignadoId = solicitud.UsuarioAsignadoId;

        if (!string.IsNullOrWhiteSpace(solicitud.Prioridad))
            incidencia.Prioridad = solicitud.Prioridad;

        if (solicitud.BloqueaHabitacion.HasValue)
            incidencia.BloqueaHabitacion = solicitud.BloqueaHabitacion.Value;

        if (!string.IsNullOrWhiteSpace(solicitud.Estado))
        {
            incidencia.Estado = solicitud.Estado;
            if (solicitud.Estado == "RESUELTA")
            {
                incidencia.FechaResolucion = DateTime.Now;
                if (incidencia.BloqueaHabitacion && incidencia.Habitacion != null && incidencia.Habitacion.EstadoOperativo == "BLOQUEADA")
                {
                    incidencia.Habitacion.EstadoOperativo = "DISPONIBLE";
                    incidencia.Habitacion.EstadoLimpieza = "SUCIA";
                }
            }
        }

        await _contexto.SaveChangesAsync();
        return Ok(incidencia);
    }
}

[ApiController]
[Route("api/bitacora")]
[Authorize]
public class BitacoraControlador : ControllerBase
{
    private readonly ContextoHotel _contexto;

    public BitacoraControlador(ContextoHotel contexto)
    {
        _contexto = contexto;
    }

    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] bool? soloPendientes = null)
    {
        var q = _contexto.BitacoraTurnos
            .Include(b => b.Usuario)
            .Include(b => b.Habitacion)
            .AsQueryable();

        if (soloPendientes == true)
            q = q.Where(b => b.EsPendiente && !b.Resuelto);

        var lista = await q
            .OrderByDescending(b => b.FechaRegistro)
            .Take(150)
            .Select(b => new
            {
                b.BitacoraId,
                b.TurnoCajaId,
                b.UsuarioId,
                Usuario = b.Usuario != null ? $"{b.Usuario.Nombres} {b.Usuario.Apellidos}" : "",
                b.HabitacionId,
                HabitacionNumero = b.Habitacion != null ? b.Habitacion.Numero : null,
                b.Mensaje,
                b.EsPendiente,
                b.Resuelto,
                b.FechaRegistro
            })
            .ToListAsync();

        return Ok(lista);
    }

    [HttpPost]
    public async Task<IActionResult> Crear([FromBody] SolicitudBitacora solicitud)
    {
        var usuarioId = User.ObtenerUsuarioId();
        var turnoActivo = await _contexto.TurnosCaja
            .FirstOrDefaultAsync(t => t.UsuarioId == usuarioId && t.Estado == "ABIERTO");

        var registro = new BitacoraTurno
        {
            TurnoCajaId = turnoActivo?.TurnoCajaId,
            UsuarioId = usuarioId,
            HabitacionId = solicitud.HabitacionId,
            Mensaje = solicitud.Mensaje.Trim(),
            EsPendiente = solicitud.EsPendiente,
            Resuelto = !solicitud.EsPendiente,
            FechaRegistro = DateTime.Now
        };

        _contexto.BitacoraTurnos.Add(registro);
        await _contexto.SaveChangesAsync();
        return Ok(registro);
    }

    [HttpPatch("{id:int}/resolver")]
    public async Task<IActionResult> Resolver(int id)
    {
        var registro = await _contexto.BitacoraTurnos.FirstOrDefaultAsync(b => b.BitacoraId == id);
        if (registro == null) return NotFound(new { mensaje = "Registro de bitácora no encontrado." });

        registro.Resuelto = true;
        await _contexto.SaveChangesAsync();
        return Ok(registro);
    }
}

[ApiController]
[Route("api/objetos-perdidos")]
[Authorize]
public class ObjetosPerdidosControlador : ControllerBase
{
    private readonly ContextoHotel _contexto;

    public ObjetosPerdidosControlador(ContextoHotel contexto)
    {
        _contexto = contexto;
    }

    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] string? estado = null)
    {
        var q = _contexto.ObjetosPerdidos
            .Include(o => o.Habitacion)
            .Include(o => o.Huesped)
            .Include(o => o.UsuarioRegistro)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(estado))
            q = q.Where(o => o.Estado == estado);

        var lista = await q
            .OrderByDescending(o => o.FechaHallazgo)
            .Select(o => new
            {
                o.ObjetoId,
                o.HabitacionId,
                HabitacionNumero = o.Habitacion != null ? o.Habitacion.Numero : null,
                o.HuespedId,
                Huesped = o.Huesped != null ? $"{o.Huesped.Nombres} {o.Huesped.Apellidos}" : null,
                UsuarioRegistro = o.UsuarioRegistro != null ? $"{o.UsuarioRegistro.Nombres} {o.UsuarioRegistro.Apellidos}" : "",
                o.Descripcion,
                o.LugarHallazgo,
                o.Estado,
                o.FechaHallazgo,
                o.FechaEntrega
            })
            .ToListAsync();

        return Ok(lista);
    }

    [HttpPost]
    public async Task<IActionResult> Crear([FromBody] SolicitudObjetoPerdido solicitud)
    {
        var obj = new ObjetoPerdido
        {
            HabitacionId = solicitud.HabitacionId,
            HuespedId = solicitud.HuespedId,
            UsuarioRegistroId = User.ObtenerUsuarioId(),
            Descripcion = solicitud.Descripcion.Trim(),
            LugarHallazgo = solicitud.LugarHallazgo?.Trim(),
            Estado = "EN_CUSTODIA",
            FechaHallazgo = DateTime.Now
        };

        _contexto.ObjetosPerdidos.Add(obj);
        await _contexto.SaveChangesAsync();
        return Ok(obj);
    }

    [HttpPatch("{id:int}/estado")]
    [Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA")]
    public async Task<IActionResult> ActualizarEstado(int id, [FromBody] SolicitudActualizarObjetoPerdido solicitud)
    {
        var obj = await _contexto.ObjetosPerdidos.FirstOrDefaultAsync(o => o.ObjetoId == id);
        if (obj == null) return NotFound(new { mensaje = "Objeto no encontrado." });

        var estados = new[] { "EN_CUSTODIA", "DEVUELTO", "DESCARTADO" };
        if (!estados.Contains(solicitud.Estado))
            return BadRequest(new { mensaje = "Estado inválido." });

        obj.Estado = solicitud.Estado;
        obj.FechaEntrega = solicitud.Estado == "DEVUELTO" ? DateTime.Now : null;
        await _contexto.SaveChangesAsync();
        return Ok(obj);
    }
}

[ApiController]
[Route("api/reportes")]
[Authorize]
public class ReportesControlador : ControllerBase
{
    private readonly ServicioReportes _servicioReportes;

    public ReportesControlador(ServicioReportes servicioReportes)
    {
        _servicioReportes = servicioReportes;
    }

    [HttpGet("panel-dia")]
    public async Task<IActionResult> PanelDia([FromQuery] DateTime? fecha = null)
        => Ok(await _servicioReportes.ObtenerPanelDelDiaAsync(fecha));

    [HttpGet("financiero")]
    [Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA")]
    public async Task<IActionResult> Financiero([FromQuery] DateTime? inicio = null, [FromQuery] DateTime? fin = null)
        => Ok(await _servicioReportes.ObtenerReporteFinancieroAsync(inicio ?? DateTime.Today.AddDays(-7), fin ?? DateTime.Today));

    [HttpGet("metricas-hoteleras")]
    [Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA")]
    public async Task<IActionResult> MetricasHoteleras([FromQuery] DateTime? inicio = null, [FromQuery] DateTime? fin = null)
        => Ok(await _servicioReportes.ObtenerMetricasHotelerasAsync(inicio ?? DateTime.Today.AddDays(-30), fin ?? DateTime.Today));

    [HttpGet("inventario")]
    [Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA")]
    public async Task<IActionResult> Inventario([FromQuery] DateTime? inicio = null, [FromQuery] DateTime? fin = null)
        => Ok(await _servicioReportes.ObtenerReporteInventarioAsync(inicio ?? DateTime.Today.AddDays(-30), fin ?? DateTime.Today));

    [HttpGet("libro-huespedes")]
    [Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA")]
    public async Task<IActionResult> LibroHuespedes([FromQuery] DateTime? inicio = null, [FromQuery] DateTime? fin = null, [FromQuery] string? origen = "TODOS")
        => Ok(await _servicioReportes.ObtenerLibroHuespedesAsync(inicio ?? DateTime.Today.AddDays(-30), fin ?? DateTime.Today, origen));

    [HttpGet("historial-habitaciones")]
    [Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA")]
    public async Task<IActionResult> HistorialHabitaciones([FromQuery] DateTime? inicio = null, [FromQuery] DateTime? fin = null, [FromQuery] int? habitacionId = null)
        => Ok(await _servicioReportes.ObtenerHistorialHabitacionesUsadasAsync(inicio ?? DateTime.Today.AddDays(-30), fin ?? DateTime.Today, habitacionId));
}
