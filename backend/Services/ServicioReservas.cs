using HotelPms.Api.DTOs;
using HotelPms.Api.Data;
using HotelPms.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HotelPms.Api.Services;

public class ServicioReservas
{
    private readonly ContextoHotel _contexto;
    private readonly ServicioAuditoria _auditoria;
    private readonly ServicioFolios _servicioFolios;

    public ServicioReservas(
        ContextoHotel contexto,
        ServicioAuditoria auditoria,
        ServicioFolios servicioFolios)
    {
        _contexto = contexto;
        _auditoria = auditoria;
        _servicioFolios = servicioFolios;
    }

    public async Task<bool> HabitacionDisponibleEnRangoAsync(int habitacionId, DateTime inicio, DateTime fin, int? excluirReservaId = null)
    {
        var habitacion = await _contexto.Habitaciones.FirstOrDefaultAsync(h => h.HabitacionId == habitacionId);
        if (habitacion == null || !habitacion.Activo || habitacion.EstadoOperativo == "BLOQUEADA")
            return false;

        var estadosReservaActivos = new[] { "PENDIENTE", "CONFIRMADA", "EN_CASA" };
        var hayCruce = await _contexto.ReservaHabitaciones
            .Include(rh => rh.Reserva)
            .AnyAsync(rh =>
                rh.HabitacionId == habitacionId &&
                rh.Estado == "ACTIVA" &&
                rh.Reserva != null &&
                estadosReservaActivos.Contains(rh.Reserva.Estado) &&
                (!excluirReservaId.HasValue || rh.ReservaId != excluirReservaId.Value) &&
                rh.FechaInicio < fin &&
                rh.FechaFin > inicio);

        return !hayCruce;
    }

    private async Task<string> GenerarCodigoReservaAsync()
    {
        var anio = DateTime.Now.Year;
        var prefijo = $"RES-{anio}-";
        var existentes = await _contexto.Reservas
            .Where(r => r.CodigoReserva.StartsWith(prefijo))
            .Select(r => r.CodigoReserva)
            .ToListAsync();

        var maxNum = 0;
        foreach (var cod in existentes)
        {
            if (int.TryParse(cod.Replace(prefijo, ""), out var n) && n > maxNum)
                maxNum = n;
        }

        return $"{prefijo}{(maxNum + 1):D4}";
    }

    private static int CalcularUnidadesTarifa(DateTime inicio, DateTime fin, Tarifa? tarifa)
    {
        if (tarifa != null && tarifa.Modalidad == "HORAS")
            return 1;

        var dias = (int)Math.Ceiling((fin.Date - inicio.Date).TotalDays);
        return Math.Max(1, dias);
    }

    public async Task<Reserva> CrearReservaAsync(int usuarioId, SolicitudCrearReserva solicitud)
    {
        if (solicitud.Habitaciones == null || solicitud.Habitaciones.Count == 0)
            throw new ExcepcionNegocio("Debe asignar al menos una habitación a la reserva.");

        if (solicitud.FechaSalidaProgramada <= solicitud.FechaEntradaProgramada)
            throw new ExcepcionNegocio("La fecha de salida debe ser posterior a la fecha de entrada.");

        var canalesValidos = new[] { "DIRECTO", "WHATSAPP", "BOOKING", "AIRBNB" };
        if (!canalesValidos.Contains(solicitud.Canal))
            throw new ExcepcionNegocio("Canal de reserva inválido.");

        var huespedExiste = await _contexto.Huespedes.AnyAsync(h => h.HuespedId == solicitud.HuespedTitularId);
        if (!huespedExiste)
            throw new ExcepcionNegocio("Huésped titular no encontrado.", 404);

        var idsHabitaciones = solicitud.Habitaciones.Select(h => h.HabitacionId).Distinct().ToList();
        if (idsHabitaciones.Count != solicitud.Habitaciones.Count)
            throw new ExcepcionNegocio("No puede repetir la misma habitación en una reserva.");

        foreach (var item in solicitud.Habitaciones)
        {
            var disponible = await HabitacionDisponibleEnRangoAsync(
                item.HabitacionId,
                solicitud.FechaEntradaProgramada,
                solicitud.FechaSalidaProgramada);

            if (!disponible)
            {
                var hab = await _contexto.Habitaciones.FirstOrDefaultAsync(h => h.HabitacionId == item.HabitacionId);
                throw new ExcepcionNegocio($"La habitación {hab?.Numero ?? item.HabitacionId.ToString()} no está disponible en el rango seleccionado.");
            }
        }

        var reserva = new Reserva
        {
            CodigoReserva = await GenerarCodigoReservaAsync(),
            HuespedTitularId = solicitud.HuespedTitularId,
            UsuarioRegistroId = usuarioId,
            Canal = solicitud.Canal,
            FechaCreacion = DateTime.Now,
            FechaEntradaProgramada = solicitud.FechaEntradaProgramada,
            FechaSalidaProgramada = solicitud.FechaSalidaProgramada,
            Estado = "CONFIRMADA",
            EsReservaGrupal = solicitud.EsReservaGrupal || solicitud.Habitaciones.Count > 1,
            Observaciones = solicitud.Observaciones?.Trim()
        };

        _contexto.Reservas.Add(reserva);
        await _contexto.SaveChangesAsync();

        foreach (var item in solicitud.Habitaciones)
        {
            var rh = new ReservaHabitacion
            {
                ReservaId = reserva.ReservaId,
                HabitacionId = item.HabitacionId,
                TarifaId = item.TarifaId,
                FechaInicio = solicitud.FechaEntradaProgramada,
                FechaFin = solicitud.FechaSalidaProgramada,
                PrecioPactado = item.PrecioPactado,
                CantidadLlavesEntregadas = Math.Max(1, item.CantidadLlavesEntregadas),
                PlacaVehiculo = item.PlacaVehiculo?.Trim().ToUpperInvariant(),
                VehiculoDetalle = item.VehiculoDetalle?.Trim(),
                EspacioCochera = item.EspacioCochera?.Trim(),
                Estado = "ACTIVA"
            };
            _contexto.ReservaHabitaciones.Add(rh);

            if (solicitud.FechaEntradaProgramada.Date <= DateTime.Today.AddDays(1))
            {
                var hab = await _contexto.Habitaciones.FirstAsync(h => h.HabitacionId == item.HabitacionId);
                if (hab.EstadoOperativo == "DISPONIBLE")
                    hab.EstadoOperativo = "RESERVADA";
            }
        }

        await _contexto.SaveChangesAsync();
        return reserva;
    }

    public async Task<Reserva> RegistrarWalkInAsync(int usuarioId, SolicitudWalkIn solicitud)
    {
        var ahora = DateTime.Now;
        var crearReq = new SolicitudCrearReserva(
            solicitud.HuespedTitularId,
            string.IsNullOrWhiteSpace(solicitud.Canal) ? "DIRECTO" : solicitud.Canal,
            ahora,
            solicitud.FechaSalidaProgramada,
            solicitud.EsReservaGrupal,
            solicitud.UsarFolioMaestro,
            solicitud.Observaciones,
            solicitud.Habitaciones
        );

        var reserva = await CrearReservaAsync(usuarioId, crearReq);
        return await HacerCheckInAsync(reserva.ReservaId, usuarioId, new SolicitudCheckIn(solicitud.UsarFolioMaestro));
    }

    public async Task<Reserva> HacerCheckInAsync(int reservaId, int usuarioId, SolicitudCheckIn solicitud)
    {
        var reserva = await _contexto.Reservas
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Habitacion)
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Tarifa)
            .FirstOrDefaultAsync(r => r.ReservaId == reservaId)
            ?? throw new ExcepcionNegocio("Reserva no encontrada.", 404);

        if (reserva.Estado != "PENDIENTE" && reserva.Estado != "CONFIRMADA")
            throw new ExcepcionNegocio($"No se puede hacer check-in en estado {reserva.Estado}.");

        var activas = reserva.HabitacionesAsignadas.Where(rh => rh.Estado == "ACTIVA").ToList();
        if (activas.Count == 0)
            throw new ExcepcionNegocio("La reserva no tiene habitaciones activas.");

        foreach (var rh in activas)
        {
            if (rh.Habitacion == null || !rh.Habitacion.Activo || rh.Habitacion.EstadoOperativo == "BLOQUEADA")
                throw new ExcepcionNegocio($"La habitación {rh.Habitacion?.Numero} se encuentra bloqueada o inactiva.");
            if (rh.Habitacion.EstadoOperativo == "OCUPADA")
                throw new ExcepcionNegocio($"La habitación {rh.Habitacion.Numero} aún figura como OCUPADA.");

            var detalle = solicitud.DetalleHabitaciones?.FirstOrDefault(d => d.ReservaHabitacionId == rh.ReservaHabitacionId);
            if (detalle != null)
            {
                rh.CantidadLlavesEntregadas = Math.Max(1, detalle.CantidadLlavesEntregadas);
                rh.PlacaVehiculo = detalle.PlacaVehiculo?.Trim().ToUpperInvariant();
                rh.VehiculoDetalle = detalle.VehiculoDetalle?.Trim();
                rh.EspacioCochera = detalle.EspacioCochera?.Trim();
            }

            rh.Habitacion.EstadoOperativo = "OCUPADA";
        }

        reserva.Estado = "EN_CASA";
        reserva.FechaCheckInReal = DateTime.Now;
        await _contexto.SaveChangesAsync();

        // Generar folio(s) y cargos iniciales de hospedaje
        if (solicitud.UsarFolioMaestro || reserva.EsReservaGrupal)
        {
            var folioMaestro = new Folio
            {
                ReservaId = reserva.ReservaId,
                HuespedId = reserva.HuespedTitularId,
                TipoFolio = reserva.EsReservaGrupal && solicitud.UsarFolioMaestro ? "MAESTRO" : "INDIVIDUAL",
                Estado = "ABIERTO",
                FechaApertura = DateTime.Now
            };

            if (!solicitud.UsarFolioMaestro && activas.Count == 1)
                folioMaestro.ReservaHabitacionId = activas[0].ReservaHabitacionId;

            if (solicitud.UsarFolioMaestro)
            {
                _contexto.Folios.Add(folioMaestro);
                await _contexto.SaveChangesAsync();

                foreach (var rh in activas)
                {
                    var unidades = CalcularUnidadesTarifa(rh.FechaInicio, rh.FechaFin, rh.Tarifa);
                    var unidadTexto = rh.Tarifa?.Modalidad == "HORAS"
                        ? $"{rh.Tarifa.CantidadHoras ?? 0}h"
                        : $"{unidades} noche(s)";

                    await _servicioFolios.AgregarCargoAsync(folioMaestro.FolioId, usuarioId, new SolicitudAgregarCargo(
                        null,
                        "HOSPEDAJE",
                        $"Hospedaje Hab. {rh.Habitacion?.Numero} ({unidadTexto})",
                        unidades,
                        rh.PrecioPactado,
                        0
                    ));
                }

                return reserva;
            }
        }

        foreach (var rh in activas)
        {
            var folio = new Folio
            {
                ReservaId = reserva.ReservaId,
                ReservaHabitacionId = rh.ReservaHabitacionId,
                HuespedId = reserva.HuespedTitularId,
                TipoFolio = "INDIVIDUAL",
                Estado = "ABIERTO",
                FechaApertura = DateTime.Now
            };
            _contexto.Folios.Add(folio);
            await _contexto.SaveChangesAsync();

            var unidades = CalcularUnidadesTarifa(rh.FechaInicio, rh.FechaFin, rh.Tarifa);
            var unidadTexto = rh.Tarifa?.Modalidad == "HORAS"
                ? $"{rh.Tarifa.CantidadHoras ?? 0}h"
                : $"{unidades} noche(s)";

            await _servicioFolios.AgregarCargoAsync(folio.FolioId, usuarioId, new SolicitudAgregarCargo(
                null,
                "HOSPEDAJE",
                $"Hospedaje Hab. {rh.Habitacion?.Numero} ({unidadTexto})",
                unidades,
                rh.PrecioPactado,
                0
            ));
        }

        return reserva;
    }

    public async Task<Reserva> HacerCheckOutAsync(int reservaId, int usuarioId)
    {
        var reserva = await _contexto.Reservas
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Habitacion)
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Acompanantes)
            .FirstOrDefaultAsync(r => r.ReservaId == reservaId)
            ?? throw new ExcepcionNegocio("Reserva no encontrada.", 404);

        if (reserva.Estado != "EN_CASA")
            throw new ExcepcionNegocio("Solo se puede hacer check-out a una reserva EN_CASA.");

        var foliosAbiertos = await _contexto.Folios
            .Where(f => f.ReservaId == reservaId && f.Estado == "ABIERTO")
            .ToListAsync();

        foreach (var f in foliosAbiertos)
        {
            await _servicioFolios.RecalcularTotalesAsync(f.FolioId);
            if (f.TotalCargos - f.TotalPagos > 0.01m)
                throw new ExcepcionNegocio($"El Folio #{f.FolioId} tiene un saldo pendiente de {(f.TotalCargos - f.TotalPagos):N2}. Cobre antes de realizar el check-out.");
        }

        foreach (var f in foliosAbiertos)
        {
            f.Estado = "CERRADO";
            f.FechaCierre = DateTime.Now;
        }

        foreach (var rh in reserva.HabitacionesAsignadas.Where(x => x.Estado == "ACTIVA"))
        {
            rh.Estado = "FINALIZADA";
            if (rh.Habitacion != null)
            {
                rh.Habitacion.EstadoOperativo = "DISPONIBLE";
                rh.Habitacion.EstadoLimpieza = "SUCIA";
            }
            foreach (var acomp in rh.Acompanantes.Where(a => a.FechaSalida == null))
            {
                acomp.FechaSalida = DateTime.Now;
            }
        }

        reserva.Estado = "CHECK_OUT";
        reserva.FechaCheckOutReal = DateTime.Now;
        await _contexto.SaveChangesAsync();

        return reserva;
    }

    public async Task<ReservaHabitacion> CambiarHabitacionAsync(int reservaHabitacionId, int usuarioId, SolicitudCambioHabitacion solicitud)
    {
        var actual = await _contexto.ReservaHabitaciones
            .Include(rh => rh.Reserva)
            .Include(rh => rh.Habitacion)
            .FirstOrDefaultAsync(rh => rh.ReservaHabitacionId == reservaHabitacionId)
            ?? throw new ExcepcionNegocio("Asignación de habitación no encontrada.", 404);

        if (actual.Estado != "ACTIVA" || actual.Reserva?.Estado != "EN_CASA")
            throw new ExcepcionNegocio("Solo se puede realizar cambio de habitación en estadías activas EN_CASA.");

        if (actual.HabitacionId == solicitud.NuevaHabitacionId)
            throw new ExcepcionNegocio("Debe seleccionar una habitación distinta a la actual.");

        var nuevaHab = await _contexto.Habitaciones.FirstOrDefaultAsync(h => h.HabitacionId == solicitud.NuevaHabitacionId)
            ?? throw new ExcepcionNegocio("Nueva habitación no encontrada.", 404);

        if (!nuevaHab.Activo || nuevaHab.EstadoOperativo != "DISPONIBLE")
            throw new ExcepcionNegocio($"La habitación {nuevaHab.Numero} no está disponible.");

        var disponible = await HabitacionDisponibleEnRangoAsync(
            nuevaHab.HabitacionId,
            DateTime.Now,
            actual.FechaFin,
            actual.ReservaId);

        if (!disponible)
            throw new ExcepcionNegocio($"La habitación {nuevaHab.Numero} tiene otra reserva en el rango de la estadía.");

        var habAnteriorNumero = actual.Habitacion?.Numero ?? actual.HabitacionId.ToString();

        actual.Estado = "CAMBIADA";
        actual.MotivoCambio = solicitud.MotivoCambio.Trim();
        if (actual.Habitacion != null)
        {
            actual.Habitacion.EstadoOperativo = "DISPONIBLE";
            actual.Habitacion.EstadoLimpieza = "SUCIA";
        }

        var nuevaAsignacion = new ReservaHabitacion
        {
            ReservaId = actual.ReservaId,
            HabitacionId = nuevaHab.HabitacionId,
            TarifaId = solicitud.NuevaTarifaId ?? actual.TarifaId,
            FechaInicio = DateTime.Now,
            FechaFin = actual.FechaFin,
            PrecioPactado = solicitud.NuevoPrecioPactado ?? actual.PrecioPactado,
            CantidadLlavesEntregadas = actual.CantidadLlavesEntregadas,
            PlacaVehiculo = actual.PlacaVehiculo,
            VehiculoDetalle = actual.VehiculoDetalle,
            EspacioCochera = actual.EspacioCochera,
            Estado = "ACTIVA"
        };

        nuevaHab.EstadoOperativo = "OCUPADA";
        _contexto.ReservaHabitaciones.Add(nuevaAsignacion);
        await _contexto.SaveChangesAsync();

        // Reasignar folio individual si existe
        var foliosIndividuales = await _contexto.Folios
            .Where(f => f.ReservaHabitacionId == actual.ReservaHabitacionId && f.Estado == "ABIERTO")
            .ToListAsync();
        foreach (var f in foliosIndividuales)
        {
            f.ReservaHabitacionId = nuevaAsignacion.ReservaHabitacionId;
        }
        await _contexto.SaveChangesAsync();

        await _auditoria.RegistrarAsync(
            usuarioId,
            "ReservaHabitaciones",
            actual.ReservaHabitacionId.ToString(),
            "UPDATE",
            $"Cambio de habitación (Room Move) {habAnteriorNumero} -> {nuevaHab.Numero}. Motivo: {solicitud.MotivoCambio}");

        return nuevaAsignacion;
    }

    public async Task ActualizarEstadoReservaAsync(int reservaId, string nuevoEstado, int usuarioId)
    {
        var reserva = await _contexto.Reservas
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Habitacion)
            .FirstOrDefaultAsync(r => r.ReservaId == reservaId)
            ?? throw new ExcepcionNegocio("Reserva no encontrada.", 404);

        if (nuevoEstado != "CANCELADA" && nuevoEstado != "NO_SHOW" && nuevoEstado != "CONFIRMADA")
            throw new ExcepcionNegocio("Transición de estado no permitida por esta vía.");

        if (reserva.Estado == "EN_CASA" || reserva.Estado == "CHECK_OUT")
            throw new ExcepcionNegocio($"No se puede cambiar a {nuevoEstado} una reserva en estado {reserva.Estado}.");

        reserva.Estado = nuevoEstado;
        if (nuevoEstado is "CANCELADA" or "NO_SHOW")
        {
            foreach (var rh in reserva.HabitacionesAsignadas.Where(x => x.Estado == "ACTIVA"))
            {
                rh.Estado = "CANCELADA";
                if (rh.Habitacion != null && rh.Habitacion.EstadoOperativo == "RESERVADA")
                    rh.Habitacion.EstadoOperativo = "DISPONIBLE";
            }
        }

        await _contexto.SaveChangesAsync();
        await _auditoria.RegistrarAsync(
            usuarioId,
            "Reservas",
            reserva.ReservaId.ToString(),
            "UPDATE",
            $"Reserva {reserva.CodigoReserva} pasó a estado {nuevoEstado}");
    }
}
