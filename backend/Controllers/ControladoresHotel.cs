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
[Route("api/tipos-habitacion")]
[Authorize]
public class TiposHabitacionControlador : ControllerBase
{
    private readonly ContextoHotel _contexto;
    private readonly ServicioAuditoria _auditoria;

    public TiposHabitacionControlador(ContextoHotel contexto, ServicioAuditoria auditoria)
    {
        _contexto = contexto;
        _auditoria = auditoria;
    }

    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] bool soloActivos = false)
    {
        var q = _contexto.TiposHabitacion.AsQueryable();
        if (soloActivos) q = q.Where(t => t.Activo);
        var lista = await q.OrderBy(t => t.PrecioBaseNoche).ToListAsync();
        return Ok(lista);
    }

    [HttpPost]
    [Authorize(Roles = "ADMINISTRADOR")]
    public async Task<IActionResult> Crear([FromBody] SolicitudTipoHabitacion solicitud)
    {
        if (await _contexto.TiposHabitacion.AnyAsync(t => t.Nombre == solicitud.Nombre.Trim()))
            return BadRequest(new { mensaje = "Ya existe un tipo de habitación con ese nombre." });

        var tipo = new TipoHabitacion
        {
            Nombre = solicitud.Nombre.Trim(),
            Descripcion = solicitud.Descripcion?.Trim(),
            CapacidadAdultos = solicitud.CapacidadAdultos,
            CapacidadNinos = solicitud.CapacidadNinos,
            PrecioBaseNoche = solicitud.PrecioBaseNoche,
            Activo = solicitud.Activo
        };

        _contexto.TiposHabitacion.Add(tipo);
        await _contexto.SaveChangesAsync();

        await _auditoria.RegistrarAsync(
            User.ObtenerUsuarioId(),
            "TiposHabitacion",
            tipo.TipoHabitacionId.ToString(),
            "INSERT",
            $"Nuevo tipo '{tipo.Nombre}' con precio base {tipo.PrecioBaseNoche:N2}");

        return Ok(tipo);
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "ADMINISTRADOR")]
    public async Task<IActionResult> Actualizar(int id, [FromBody] SolicitudTipoHabitacion solicitud)
    {
        var tipo = await _contexto.TiposHabitacion.FirstOrDefaultAsync(t => t.TipoHabitacionId == id);
        if (tipo == null) return NotFound(new { mensaje = "Tipo de habitación no encontrado." });

        var precioAnterior = tipo.PrecioBaseNoche;
        tipo.Nombre = solicitud.Nombre.Trim();
        tipo.Descripcion = solicitud.Descripcion?.Trim();
        tipo.CapacidadAdultos = solicitud.CapacidadAdultos;
        tipo.CapacidadNinos = solicitud.CapacidadNinos;
        tipo.PrecioBaseNoche = solicitud.PrecioBaseNoche;
        tipo.Activo = solicitud.Activo;

        await _contexto.SaveChangesAsync();

        if (precioAnterior != tipo.PrecioBaseNoche)
        {
            await _auditoria.RegistrarAsync(
                User.ObtenerUsuarioId(),
                "TiposHabitacion",
                tipo.TipoHabitacionId.ToString(),
                "UPDATE",
                $"Cambio de precio base en '{tipo.Nombre}': {precioAnterior:N2} -> {tipo.PrecioBaseNoche:N2}");
        }

        return Ok(tipo);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "ADMINISTRADOR")]
    public async Task<IActionResult> Eliminar(int id)
    {
        var tipo = await _contexto.TiposHabitacion.FirstOrDefaultAsync(t => t.TipoHabitacionId == id);
        if (tipo == null) return NotFound(new { mensaje = "Tipo de habitación no encontrado." });

        var tieneHabitaciones = await _contexto.Habitaciones.AnyAsync(h => h.TipoHabitacionId == id);
        var tieneTarifas = await _contexto.Tarifas.AnyAsync(t => t.TipoHabitacionId == id);
        if (tieneHabitaciones || tieneTarifas)
            return BadRequest(new { mensaje = "No se puede eliminar porque tiene habitaciones o tarifas asociadas. Puede desactivarlo editándolo." });

        _contexto.TiposHabitacion.Remove(tipo);
        await _contexto.SaveChangesAsync();

        await _auditoria.RegistrarAsync(
            User.ObtenerUsuarioId(),
            "TiposHabitacion",
            id.ToString(),
            "DELETE",
            $"Eliminación de tipo de habitación '{tipo.Nombre}'");

        return Ok(new { mensaje = "Tipo de habitación eliminado." });
    }
}

[ApiController]
[Route("api/habitaciones")]
[Authorize]
public class HabitacionesControlador : ControllerBase
{
    private readonly ContextoHotel _contexto;
    private readonly ServicioAuditoria _auditoria;

    public HabitacionesControlador(ContextoHotel contexto, ServicioAuditoria auditoria)
    {
        _contexto = contexto;
        _auditoria = auditoria;
    }

    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] int? piso = null, [FromQuery] string? estadoOperativo = null, [FromQuery] string? estadoLimpieza = null)
    {
        var q = _contexto.Habitaciones.Include(h => h.TipoHabitacion).AsQueryable();
        if (piso.HasValue) q = q.Where(h => h.Piso == piso.Value);
        if (!string.IsNullOrWhiteSpace(estadoOperativo)) q = q.Where(h => h.EstadoOperativo == estadoOperativo);
        if (!string.IsNullOrWhiteSpace(estadoLimpieza)) q = q.Where(h => h.EstadoLimpieza == estadoLimpieza);

        var habitaciones = await q
            .OrderBy(h => h.Piso).ThenBy(h => h.Numero)
            .ToListAsync();

        var ids = habitaciones.Select(h => h.HabitacionId).ToList();
        var asignaciones = await _contexto.ReservaHabitaciones
            .Include(rh => rh.Reserva).ThenInclude(r => r!.HuespedTitular)
            .Include(rh => rh.Acompanantes)
            .Where(rh => ids.Contains(rh.HabitacionId)
                && rh.Estado == "ACTIVA"
                && rh.Reserva != null
                && (rh.Reserva.Estado == "EN_CASA" || rh.Reserva.Estado == "CONFIRMADA" || rh.Reserva.Estado == "PENDIENTE"))
            .OrderBy(rh => rh.FechaInicio)
            .ToListAsync();

        var porHabitacion = asignaciones
            .GroupBy(rh => rh.HabitacionId)
            .ToDictionary(
                g => g.Key,
                g => g.FirstOrDefault(x => x.Reserva!.Estado == "EN_CASA") ?? g.First()
            );

        var lista = habitaciones.Select(h =>
        {
            porHabitacion.TryGetValue(h.HabitacionId, out var rh);
            var reserva = rh?.Reserva;
            var titular = reserva?.HuespedTitular;

            return new
            {
                h.HabitacionId,
                h.TipoHabitacionId,
                TipoNombre = h.TipoHabitacion != null ? h.TipoHabitacion.Nombre : "",
                CapacidadAdultos = h.TipoHabitacion != null ? h.TipoHabitacion.CapacidadAdultos : 2,
                CapacidadNinos = h.TipoHabitacion != null ? h.TipoHabitacion.CapacidadNinos : 0,
                PrecioBaseNoche = h.TipoHabitacion != null ? h.TipoHabitacion.PrecioBaseNoche : 0m,
                h.Numero,
                h.Piso,
                h.EstadoOperativo,
                h.EstadoLimpieza,
                h.Notas,
                h.Activo,
                EstadiaActual = rh == null || reserva == null ? null : new
                {
                    reserva.ReservaId,
                    reserva.CodigoReserva,
                    EstadoReserva = reserva.Estado,
                    HuespedNombre = titular != null ? $"{titular.Nombres} {titular.Apellidos}" : "Cliente",
                    AcompanantesCount = rh.Acompanantes.Count(a => a.FechaSalida == null),
                    FechaInicio = rh.FechaInicio,
                    FechaFin = rh.FechaFin,
                    reserva.EsReservaGrupal
                }
            };
        });

        return Ok(lista);
    }

    [HttpPost]
    [Authorize(Roles = "ADMINISTRADOR")]
    public async Task<IActionResult> Crear([FromBody] SolicitudHabitacion solicitud)
    {
        if (await _contexto.Habitaciones.AnyAsync(h => h.Numero == solicitud.Numero.Trim()))
            return BadRequest(new { mensaje = "Ya existe una habitación con ese número." });

        var hab = new Habitacion
        {
            TipoHabitacionId = solicitud.TipoHabitacionId,
            Numero = solicitud.Numero.Trim(),
            Piso = solicitud.Piso,
            Notas = solicitud.Notas?.Trim(),
            Activo = solicitud.Activo,
            EstadoOperativo = "DISPONIBLE",
            EstadoLimpieza = "LIMPIA"
        };

        _contexto.Habitaciones.Add(hab);
        await _contexto.SaveChangesAsync();
        return Ok(hab);
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "ADMINISTRADOR")]
    public async Task<IActionResult> Actualizar(int id, [FromBody] SolicitudHabitacion solicitud)
    {
        var hab = await _contexto.Habitaciones.FirstOrDefaultAsync(h => h.HabitacionId == id);
        if (hab == null) return NotFound(new { mensaje = "Habitación no encontrada." });

        if (hab.EstadoOperativo == "OCUPADA")
            return BadRequest(new { mensaje = "No se puede editar una habitación mientras esté ocupada. Libérala primero." });

        var numero = solicitud.Numero.Trim();
        if (await _contexto.Habitaciones.AnyAsync(h => h.HabitacionId != id && h.Numero == numero))
            return BadRequest(new { mensaje = "Ya existe otra habitación con ese número." });

        hab.TipoHabitacionId = solicitud.TipoHabitacionId;
        hab.Numero = numero;
        hab.Piso = solicitud.Piso;
        hab.Notas = solicitud.Notas?.Trim();
        hab.Activo = solicitud.Activo;
        await _contexto.SaveChangesAsync();
        return Ok(hab);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "ADMINISTRADOR")]
    public async Task<IActionResult> Eliminar(int id)
    {
        var hab = await _contexto.Habitaciones.FirstOrDefaultAsync(h => h.HabitacionId == id);
        if (hab == null) return NotFound(new { mensaje = "Habitación no encontrada." });

        if (hab.EstadoOperativo == "OCUPADA")
            return BadRequest(new { mensaje = "No se puede eliminar una habitación mientras esté ocupada." });

        var tieneHistorial = await _contexto.ReservaHabitaciones.AnyAsync(rh => rh.HabitacionId == id)
            || await _contexto.IncidenciasMantenimiento.AnyAsync(i => i.HabitacionId == id)
            || await _contexto.BitacoraTurnos.AnyAsync(b => b.HabitacionId == id)
            || await _contexto.ObjetosPerdidos.AnyAsync(o => o.HabitacionId == id);

        if (tieneHistorial)
            return BadRequest(new { mensaje = "No se puede eliminar porque tiene reservas o registros asociados. Puede desactivarla editándola." });

        _contexto.Habitaciones.Remove(hab);
        await _contexto.SaveChangesAsync();

        await _auditoria.RegistrarAsync(
            User.ObtenerUsuarioId(),
            "Habitaciones",
            id.ToString(),
            "DELETE",
            $"Eliminación de habitación '{hab.Numero}'");

        return Ok(new { mensaje = "Habitación eliminada." });
    }

    [HttpPatch("{id:int}/estado")]
    [Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA,HOUSEKEEPING,MANTENIMIENTO")]
    public async Task<IActionResult> CambiarEstado(int id, [FromBody] SolicitudCambiarEstadoHabitacion solicitud)
    {
        var hab = await _contexto.Habitaciones.FirstOrDefaultAsync(h => h.HabitacionId == id);
        if (hab == null) return NotFound(new { mensaje = "Habitación no encontrada." });

        var rol = User.ObtenerRol();

        if (!string.IsNullOrWhiteSpace(solicitud.EstadoLimpieza))
        {
            var limValidas = new[] { "LIMPIA", "SUCIA", "EN_LIMPIEZA", "MANTENIMIENTO" };
            if (!limValidas.Contains(solicitud.EstadoLimpieza))
                return BadRequest(new { mensaje = "Estado de limpieza inválido." });
            hab.EstadoLimpieza = solicitud.EstadoLimpieza;
        }

        if (!string.IsNullOrWhiteSpace(solicitud.EstadoOperativo))
        {
            if (rol == "HOUSEKEEPING")
                return Forbid();

            if (hab.EstadoOperativo == "OCUPADA")
                return BadRequest(new { mensaje = "Para liberar una habitación ocupada realice la salida desde Calendario y Reservas." });

            if (hab.EstadoOperativo == "RESERVADA")
                return BadRequest(new { mensaje = "El estado de una habitación reservada se gestiona desde Calendario y Reservas." });

            var opValidos = new[] { "DISPONIBLE", "BLOQUEADA" };
            if (!opValidos.Contains(solicitud.EstadoOperativo))
                return BadRequest(new { mensaje = "Desde esta pantalla solo se puede cambiar entre DISPONIBLE y BLOQUEADA. Las reservas e ingresos se gestionan desde Calendario y Reservas." });

            var anterior = hab.EstadoOperativo;
            hab.EstadoOperativo = solicitud.EstadoOperativo;
            if (anterior != hab.EstadoOperativo)
            {
                await _auditoria.RegistrarAsync(
                    User.ObtenerUsuarioId(),
                    "Habitaciones",
                    hab.HabitacionId.ToString(),
                    "UPDATE",
                    $"Hab. {hab.Numero} estado operativo: {anterior} -> {hab.EstadoOperativo}");
            }
        }

        if (solicitud.Notas != null)
            hab.Notas = solicitud.Notas.Trim();

        await _contexto.SaveChangesAsync();
        return Ok(hab);
    }
}

[ApiController]
[Route("api/tarifas")]
[Authorize]
public class TarifasControlador : ControllerBase
{
    private readonly ContextoHotel _contexto;
    private readonly ServicioAuditoria _auditoria;

    public TarifasControlador(ContextoHotel contexto, ServicioAuditoria auditoria)
    {
        _contexto = contexto;
        _auditoria = auditoria;
    }

    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] int? tipoHabitacionId = null, [FromQuery] bool soloActivas = false)
    {
        var q = _contexto.Tarifas.Include(t => t.TipoHabitacion).AsQueryable();
        if (tipoHabitacionId.HasValue) q = q.Where(t => t.TipoHabitacionId == tipoHabitacionId.Value);
        if (soloActivas) q = q.Where(t => t.Activo);

        var lista = await q
            .OrderBy(t => t.TipoHabitacionId).ThenBy(t => t.Modalidad).ThenBy(t => t.Precio)
            .Select(t => new
            {
                t.TarifaId,
                t.TipoHabitacionId,
                TipoNombre = t.TipoHabitacion != null ? t.TipoHabitacion.Nombre : "",
                t.Nombre,
                t.Modalidad,
                t.CantidadHoras,
                t.Precio,
                t.FechaInicio,
                t.FechaFin,
                t.Activo
            })
            .ToListAsync();

        return Ok(lista);
    }

    [HttpPost]
    [Authorize(Roles = "ADMINISTRADOR")]
    public async Task<IActionResult> Crear([FromBody] SolicitudTarifa solicitud)
    {
        if (solicitud.Modalidad != "NOCHE" && solicitud.Modalidad != "HORAS")
            return BadRequest(new { mensaje = "La modalidad debe ser NOCHE o HORAS." });

        if (solicitud.Modalidad == "HORAS" && (!solicitud.CantidadHoras.HasValue || solicitud.CantidadHoras <= 0))
            return BadRequest(new { mensaje = "Debe indicar la cantidad de horas para tarifas por horas." });

        var tarifa = new Tarifa
        {
            TipoHabitacionId = solicitud.TipoHabitacionId,
            Nombre = solicitud.Nombre.Trim(),
            Modalidad = solicitud.Modalidad,
            CantidadHoras = solicitud.Modalidad == "HORAS" ? solicitud.CantidadHoras : null,
            Precio = solicitud.Precio,
            FechaInicio = solicitud.FechaInicio?.Date,
            FechaFin = solicitud.FechaFin?.Date,
            Activo = solicitud.Activo
        };

        _contexto.Tarifas.Add(tarifa);
        await _contexto.SaveChangesAsync();

        await _auditoria.RegistrarAsync(
            User.ObtenerUsuarioId(),
            "Tarifas",
            tarifa.TarifaId.ToString(),
            "INSERT",
            $"Nueva tarifa '{tarifa.Nombre}' ({tarifa.Modalidad}) a {tarifa.Precio:N2}");

        return Ok(tarifa);
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "ADMINISTRADOR")]
    public async Task<IActionResult> Actualizar(int id, [FromBody] SolicitudTarifa solicitud)
    {
        var tarifa = await _contexto.Tarifas.FirstOrDefaultAsync(t => t.TarifaId == id);
        if (tarifa == null) return NotFound(new { mensaje = "Tarifa no encontrada." });

        var precioAnterior = tarifa.Precio;
        tarifa.TipoHabitacionId = solicitud.TipoHabitacionId;
        tarifa.Nombre = solicitud.Nombre.Trim();
        tarifa.Modalidad = solicitud.Modalidad;
        tarifa.CantidadHoras = solicitud.Modalidad == "HORAS" ? solicitud.CantidadHoras : null;
        tarifa.Precio = solicitud.Precio;
        tarifa.FechaInicio = solicitud.FechaInicio?.Date;
        tarifa.FechaFin = solicitud.FechaFin?.Date;
        tarifa.Activo = solicitud.Activo;

        await _contexto.SaveChangesAsync();

        if (precioAnterior != tarifa.Precio)
        {
            await _auditoria.RegistrarAsync(
                User.ObtenerUsuarioId(),
                "Tarifas",
                tarifa.TarifaId.ToString(),
                "UPDATE",
                $"Cambio de precio en tarifa '{tarifa.Nombre}': {precioAnterior:N2} -> {tarifa.Precio:N2}");
        }

        return Ok(tarifa);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "ADMINISTRADOR")]
    public async Task<IActionResult> Eliminar(int id)
    {
        var tarifa = await _contexto.Tarifas.FirstOrDefaultAsync(t => t.TarifaId == id);
        if (tarifa == null) return NotFound(new { mensaje = "Tarifa no encontrada." });

        var enUso = await _contexto.ReservaHabitaciones.AnyAsync(rh => rh.TarifaId == id);
        if (enUso)
            return BadRequest(new { mensaje = "No se puede eliminar porque ya fue usada en reservas. Puede desactivarla editándola." });

        _contexto.Tarifas.Remove(tarifa);
        await _contexto.SaveChangesAsync();

        await _auditoria.RegistrarAsync(
            User.ObtenerUsuarioId(),
            "Tarifas",
            id.ToString(),
            "DELETE",
            $"Eliminación de tarifa '{tarifa.Nombre}'");

        return Ok(new { mensaje = "Tarifa eliminada." });
    }
}

[ApiController]
[Route("api/huespedes")]
[Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA")]
public class HuespedesControlador : ControllerBase
{
    private readonly ContextoHotel _contexto;

    public HuespedesControlador(ContextoHotel contexto)
    {
        _contexto = contexto;
    }

    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] string? buscar = null)
    {
        var q = _contexto.Huespedes.AsQueryable();
        if (!string.IsNullOrWhiteSpace(buscar))
        {
            var term = buscar.Trim().ToLower();
            q = q.Where(h =>
                h.NumeroDocumento.ToLower().Contains(term) ||
                h.Nombres.ToLower().Contains(term) ||
                h.Apellidos.ToLower().Contains(term));
        }

        var lista = await q.OrderByDescending(h => h.FechaRegistro).Take(200).ToListAsync();
        return Ok(lista);
    }

    [HttpGet("nacionalidades")]
    public async Task<IActionResult> ListarNacionalidades()
    {
        var lista = await _contexto.Huespedes
            .Where(h => h.Nacionalidad != null && h.Nacionalidad.Trim() != "")
            .Select(h => h.Nacionalidad!.Trim())
            .Distinct()
            .OrderBy(n => n)
            .ToListAsync();
        return Ok(lista);
    }

    [HttpPost]
    public async Task<IActionResult> Crear([FromBody] SolicitudHuesped solicitud)
    {
        var doc = solicitud.NumeroDocumento.Trim().ToUpperInvariant();
        var tipo = solicitud.TipoDocumento.Trim().ToUpperInvariant();

        if (await _contexto.Huespedes.AnyAsync(h => h.TipoDocumento == tipo && h.NumeroDocumento == doc))
            return BadRequest(new { mensaje = $"Ya existe un huésped registrado con {tipo} {doc}." });

        var huesped = new Huesped
        {
            TipoDocumento = tipo,
            NumeroDocumento = doc,
            Nombres = solicitud.Nombres.Trim(),
            Apellidos = solicitud.Apellidos.Trim(),
            Nacionalidad = solicitud.Nacionalidad?.Trim(),
            FechaNacimiento = solicitud.FechaNacimiento?.Date,
            Telefono = solicitud.Telefono?.Trim(),
            Email = solicitud.Email?.Trim(),
            TipoObservacion = string.IsNullOrWhiteSpace(solicitud.Observacion) ? null : (solicitud.TipoObservacion ?? "NEUTRAL").Trim().ToUpperInvariant(),
            Observacion = string.IsNullOrWhiteSpace(solicitud.Observacion) ? null : solicitud.Observacion.Trim(),
            FechaObservacion = string.IsNullOrWhiteSpace(solicitud.Observacion) ? null : DateTime.Now,
            FechaRegistro = DateTime.Now
        };

        _contexto.Huespedes.Add(huesped);
        await _contexto.SaveChangesAsync();
        return Ok(huesped);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Actualizar(int id, [FromBody] SolicitudHuesped solicitud)
    {
        var huesped = await _contexto.Huespedes.FirstOrDefaultAsync(h => h.HuespedId == id);
        if (huesped == null) return NotFound(new { mensaje = "Huésped no encontrado." });

        var doc = solicitud.NumeroDocumento.Trim().ToUpperInvariant();
        var tipo = solicitud.TipoDocumento.Trim().ToUpperInvariant();

        var duplicado = await _contexto.Huespedes.AnyAsync(h =>
            h.HuespedId != id && h.TipoDocumento == tipo && h.NumeroDocumento == doc);
        if (duplicado)
            return BadRequest(new { mensaje = $"Otro huésped ya posee {tipo} {doc}." });

        huesped.TipoDocumento = tipo;
        huesped.NumeroDocumento = doc;
        huesped.Nombres = solicitud.Nombres.Trim();
        huesped.Apellidos = solicitud.Apellidos.Trim();
        huesped.Nacionalidad = solicitud.Nacionalidad?.Trim();
        huesped.FechaNacimiento = solicitud.FechaNacimiento?.Date;
        huesped.Telefono = solicitud.Telefono?.Trim();
        huesped.Email = solicitud.Email?.Trim();

        var nuevaObs = string.IsNullOrWhiteSpace(solicitud.Observacion) ? null : solicitud.Observacion.Trim();
        if (nuevaObs == null)
        {
            huesped.TipoObservacion = null;
            huesped.Observacion = null;
            huesped.FechaObservacion = null;
        }
        else
        {
            var tipoLimpio = (solicitud.TipoObservacion ?? "NEUTRAL").Trim().ToUpperInvariant();
            if (tipoLimpio != "BUENA" && tipoLimpio != "MALA") tipoLimpio = "NEUTRAL";
            if (huesped.Observacion != nuevaObs || huesped.TipoObservacion != tipoLimpio)
                huesped.FechaObservacion = DateTime.Now;
            huesped.TipoObservacion = tipoLimpio;
            huesped.Observacion = nuevaObs;
        }

        await _contexto.SaveChangesAsync();
        return Ok(huesped);
    }

    [HttpPatch("{id:int}/estado")]
    public async Task<IActionResult> CambiarEstado(int id)
    {
        var huesped = await _contexto.Huespedes.FirstOrDefaultAsync(h => h.HuespedId == id);
        if (huesped == null) return NotFound(new { mensaje = "Huésped no encontrado." });

        huesped.Activo = !huesped.Activo;
        await _contexto.SaveChangesAsync();
        return Ok(huesped);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Eliminar(int id)
    {
        var huesped = await _contexto.Huespedes.FirstOrDefaultAsync(h => h.HuespedId == id);
        if (huesped == null) return NotFound(new { mensaje = "Huésped no encontrado." });

        var tieneReservas = await _contexto.Reservas.AnyAsync(r => r.HuespedTitularId == id);
        var tieneFolios = await _contexto.Folios.AnyAsync(f => f.HuespedId == id);
        var tieneEstadias = await _contexto.EstadiaAcompanantes.AnyAsync(a => a.HuespedId == id);

        if (tieneReservas || tieneFolios || tieneEstadias)
            return BadRequest(new { mensaje = "No se puede eliminar este huésped porque tiene reservas, cuentas o estadías asociadas. Puedes desactivarlo en su lugar." });

        _contexto.Huespedes.Remove(huesped);
        await _contexto.SaveChangesAsync();
        return Ok(new { mensaje = "Huésped eliminado correctamente." });
    }
}

[ApiController]
[Route("api/configuracion")]
[Authorize]
public class ConfiguracionControlador : ControllerBase
{
    private readonly ContextoHotel _contexto;

    public ConfiguracionControlador(ContextoHotel contexto)
    {
        _contexto = contexto;
    }

    [HttpGet]
    public async Task<IActionResult> Obtener()
    {
        var config = await _contexto.ConfiguracionesHotel.FirstOrDefaultAsync(c => c.ConfiguracionHotelId == 1);
        if (config == null)
        {
            config = new ConfiguracionHotel
            {
                ConfiguracionHotelId = 1,
                ToleranciaMinutos = 15,
                TipoCambioUsd = 3.75m,
                TipoCambioEur = 4.05m,
                FechaActualizacion = DateTime.Now
            };
            _contexto.ConfiguracionesHotel.Add(config);
            await _contexto.SaveChangesAsync();
        }
        return Ok(config);
    }

    [HttpPut]
    [Authorize(Roles = "ADMINISTRADOR")]
    public async Task<IActionResult> Actualizar([FromBody] SolicitudActualizarConfiguracion solicitud)
    {
        var config = await _contexto.ConfiguracionesHotel.FirstOrDefaultAsync(c => c.ConfiguracionHotelId == 1);
        if (config == null)
        {
            config = new ConfiguracionHotel { ConfiguracionHotelId = 1 };
            _contexto.ConfiguracionesHotel.Add(config);
        }

        if (solicitud.ToleranciaMinutos.HasValue)
            config.ToleranciaMinutos = Math.Clamp(solicitud.ToleranciaMinutos.Value, 0, 180);

        if (solicitud.TipoCambioUsd.HasValue)
        {
            if (solicitud.TipoCambioUsd.Value <= 0)
                return BadRequest(new { mensaje = "El tipo de cambio USD debe ser mayor a cero." });
            config.TipoCambioUsd = Math.Round(solicitud.TipoCambioUsd.Value, 4);
        }

        if (solicitud.TipoCambioEur.HasValue)
        {
            if (solicitud.TipoCambioEur.Value <= 0)
                return BadRequest(new { mensaje = "El tipo de cambio EUR debe ser mayor a cero." });
            config.TipoCambioEur = Math.Round(solicitud.TipoCambioEur.Value, 4);
        }

        config.FechaActualizacion = DateTime.Now;
        await _contexto.SaveChangesAsync();
        return Ok(config);
    }
}
