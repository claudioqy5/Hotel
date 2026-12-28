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

    private sealed record BloqueTarifaCalculada(Tarifa Tarifa, int Horas, int Cantidad, decimal Subtotal);

    private static (int TotalHoras, decimal TotalPrecio, List<BloqueTarifaCalculada> Desglose) CalcularDesgloseTarifas(
        DateTime inicio,
        DateTime fin,
        IEnumerable<Tarifa> tarifasTipo)
    {
        var diffHoras = (fin - inicio).TotalMinutes / 60.0;
        if (diffHoras <= 0)
            return (0, 0m, new List<BloqueTarifaCalculada>());

        var totalHoras = Math.Max(1, (int)Math.Ceiling(diffHoras - 1e-6));

        var listaActivas = tarifasTipo.Where(t => t.Activo).ToList();
        var bloquesPorHoras = listaActivas
            .Where(t => t.Modalidad == "HORAS" && t.CantidadHoras is > 0)
            .GroupBy(t => t.CantidadHoras!.Value)
            .Select(g => g.OrderBy(x => x.Precio).First())
            .Select(t => (Tarifa: t, Horas: t.CantidadHoras!.Value))
            .ToList();

        if (!bloquesPorHoras.Any(b => b.Horas == 24))
        {
            var tarifaNoche = listaActivas
                .Where(t => t.Modalidad == "NOCHE")
                .OrderBy(t => t.Precio)
                .FirstOrDefault();
            if (tarifaNoche != null)
                bloquesPorHoras.Add((tarifaNoche, 24));
        }

        if (bloquesPorHoras.Count == 0)
            return (totalHoras, 0m, new List<BloqueTarifaCalculada>());

        var ordenadosDesc = bloquesPorHoras.OrderByDescending(b => b.Horas).ToList();
        var ordenadosAsc = bloquesPorHoras.OrderBy(b => b.Horas).ToList();
        var conteos = new Dictionary<int, (Tarifa Tarifa, int Horas, int Cantidad)>();

        var restante = totalHoras;
        foreach (var bloque in ordenadosDesc)
        {
            var cant = restante / bloque.Horas;
            if (cant > 0)
            {
                conteos[bloque.Horas] = (bloque.Tarifa, bloque.Horas, cant);
                restante -= cant * bloque.Horas;
            }
        }

        if (restante > 0)
        {
            var cobertura = ordenadosAsc.FirstOrDefault(b => b.Horas >= restante);
            if (cobertura.Tarifa == null)
                cobertura = ordenadosDesc[0];

            if (conteos.TryGetValue(cobertura.Horas, out var existente))
                conteos[cobertura.Horas] = (existente.Tarifa, existente.Horas, existente.Cantidad + 1);
            else
                conteos[cobertura.Horas] = (cobertura.Tarifa, cobertura.Horas, 1);
        }

        var desglose = conteos.Values
            .OrderByDescending(x => x.Horas)
            .Select(x => new BloqueTarifaCalculada(
                x.Tarifa,
                x.Horas,
                x.Cantidad,
                Math.Round(x.Tarifa.Precio * x.Cantidad, 2)))
            .ToList();

        var totalPrecio = Math.Round(desglose.Sum(d => d.Subtotal), 2);
        return (totalHoras, totalPrecio, desglose);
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
            var hab = await _contexto.Habitaciones.FirstAsync(h => h.HabitacionId == item.HabitacionId);
            var precioFinal = item.PrecioPactado;

            if (!item.TarifaId.HasValue && precioFinal <= 0)
            {
                var tarifasTipo = await _contexto.Tarifas
                    .Where(t => t.TipoHabitacionId == hab.TipoHabitacionId && t.Activo)
                    .ToListAsync();
                var (_, totalCalculado, _) = CalcularDesgloseTarifas(
                    solicitud.FechaEntradaProgramada,
                    solicitud.FechaSalidaProgramada,
                    tarifasTipo);
                precioFinal = totalCalculado;
            }

            var rh = new ReservaHabitacion
            {
                ReservaId = reserva.ReservaId,
                HabitacionId = item.HabitacionId,
                TarifaId = item.TarifaId,
                FechaInicio = solicitud.FechaEntradaProgramada,
                FechaFin = solicitud.FechaSalidaProgramada,
                PrecioPactado = precioFinal,
                CantidadLlavesEntregadas = Math.Max(1, item.CantidadLlavesEntregadas),
                PlacaVehiculo = item.PlacaVehiculo?.Trim().ToUpperInvariant(),
                VehiculoDetalle = item.VehiculoDetalle?.Trim(),
                EspacioCochera = item.EspacioCochera?.Trim(),
                Estado = "ACTIVA"
            };
            _contexto.ReservaHabitaciones.Add(rh);

            if (solicitud.FechaEntradaProgramada.Date <= DateTime.Today.AddDays(1) && hab.EstadoOperativo == "DISPONIBLE")
            {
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

        var tiposIds = activas
            .Where(rh => rh.Habitacion != null)
            .Select(rh => rh.Habitacion!.TipoHabitacionId)
            .Distinct()
            .ToList();
        var tarifasPorTipo = await _contexto.Tarifas
            .Where(t => tiposIds.Contains(t.TipoHabitacionId) && t.Activo)
            .ToListAsync();

        async Task RegistrarCargosHospedajeAsync(int folioId, ReservaHabitacion rh)
        {
            if (rh.Tarifa != null)
            {
                var unidades = CalcularUnidadesTarifa(rh.FechaInicio, rh.FechaFin, rh.Tarifa);
                var unidadTexto = rh.Tarifa.Modalidad == "HORAS"
                    ? $"{rh.Tarifa.CantidadHoras ?? 0}h"
                    : $"{unidades} noche(s)";

                await _servicioFolios.AgregarCargoAsync(folioId, usuarioId, new SolicitudAgregarCargo(
                    null,
                    "HOSPEDAJE",
                    $"Hospedaje Hab. {rh.Habitacion?.Numero} ({unidadTexto})",
                    unidades,
                    rh.PrecioPactado,
                    0
                ));
                return;
            }

            var tarifasHab = rh.Habitacion == null
                ? new List<Tarifa>()
                : tarifasPorTipo.Where(t => t.TipoHabitacionId == rh.Habitacion.TipoHabitacionId).ToList();

            var (totalHoras, totalCalculado, desglose) = CalcularDesgloseTarifas(rh.FechaInicio, rh.FechaFin, tarifasHab);
            if (desglose.Count > 0 && Math.Abs(totalCalculado - rh.PrecioPactado) <= 0.01m)
            {
                foreach (var bloque in desglose)
                {
                    var etiqueta = bloque.Tarifa.Modalidad == "HORAS"
                        ? $"{bloque.Horas} horas"
                        : "Por Noche (24h)";

                    await _servicioFolios.AgregarCargoAsync(folioId, usuarioId, new SolicitudAgregarCargo(
                        null,
                        "HOSPEDAJE",
                        $"Hospedaje Hab. {rh.Habitacion?.Numero} · Tarifa {etiqueta}",
                        bloque.Cantidad,
                        bloque.Tarifa.Precio,
                        0
                    ));
                }
            }
            else
            {
                await _servicioFolios.AgregarCargoAsync(folioId, usuarioId, new SolicitudAgregarCargo(
                    null,
                    "HOSPEDAJE",
                    $"Hospedaje Hab. {rh.Habitacion?.Numero} ({totalHoras}h)",
                    1,
                    rh.PrecioPactado,
                    0
                ));
            }
        }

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
                    await RegistrarCargosHospedajeAsync(folioMaestro.FolioId, rh);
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

            await RegistrarCargosHospedajeAsync(folio.FolioId, rh);
        }

        return reserva;
    }

    public sealed record DetalleBloqueExcedente(string Etiqueta, int Cantidad, decimal PrecioUnitario, decimal Subtotal);
    public sealed record ItemExcedenteHabitacion(
        int ReservaHabitacionId,
        int HabitacionId,
        string HabitacionNumero,
        int? FolioId,
        DateTime Desde,
        DateTime Hasta,
        int HorasExcedidas,
        decimal Subtotal,
        List<DetalleBloqueExcedente> Desglose);
    public sealed record ResultadoExcedente(
        bool TieneExcedente,
        DateTime Hasta,
        decimal TotalExcedente,
        List<ItemExcedenteHabitacion> Items);

    public async Task<ResultadoExcedente> CalcularExcedenteAsync(int reservaId, DateTime? hasta = null, int? toleranciaMinutos = null)
    {
        var fechaCorte = hasta ?? DateTime.Now;
        var tolValor = toleranciaMinutos ?? (await _contexto.ConfiguracionesHotel
            .Where(c => c.ConfiguracionHotelId == 1)
            .Select(c => (int?)c.ToleranciaMinutos)
            .FirstOrDefaultAsync() ?? 15);
        var toleranciaSegura = Math.Clamp(tolValor, 0, 180);
        var reserva = await _contexto.Reservas
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Habitacion)
            .FirstOrDefaultAsync(r => r.ReservaId == reservaId)
            ?? throw new ExcepcionNegocio("Reserva no encontrada.", 404);

        if (reserva.Estado != "EN_CASA")
            return new ResultadoExcedente(false, fechaCorte, 0m, new List<ItemExcedenteHabitacion>());

        var vencidas = reserva.HabitacionesAsignadas
            .Where(rh => rh.Estado == "ACTIVA" && fechaCorte > rh.FechaFin.AddMinutes(toleranciaSegura))
            .ToList();

        if (vencidas.Count == 0)
            return new ResultadoExcedente(false, fechaCorte, 0m, new List<ItemExcedenteHabitacion>());

        var foliosAbiertos = await _contexto.Folios
            .Where(f => f.ReservaId == reservaId && f.Estado == "ABIERTO")
            .ToListAsync();

        var tiposIds = vencidas
            .Where(rh => rh.Habitacion != null)
            .Select(rh => rh.Habitacion!.TipoHabitacionId)
            .Distinct()
            .ToList();

        var tarifasPorTipo = await _contexto.Tarifas
            .Where(t => tiposIds.Contains(t.TipoHabitacionId) && t.Activo)
            .ToListAsync();

        var items = new List<ItemExcedenteHabitacion>();
        foreach (var rh in vencidas)
        {
            var folioHab = foliosAbiertos.FirstOrDefault(f => f.ReservaHabitacionId == rh.ReservaHabitacionId)
                ?? foliosAbiertos.FirstOrDefault(f => f.TipoFolio == "MAESTRO")
                ?? foliosAbiertos.FirstOrDefault();

            var tarifasHab = rh.Habitacion == null
                ? new List<Tarifa>()
                : tarifasPorTipo.Where(t => t.TipoHabitacionId == rh.Habitacion.TipoHabitacionId).ToList();

            var (totalHoras, totalPrecio, desglose) = CalcularDesgloseTarifas(rh.FechaFin, fechaCorte, tarifasHab);
            if (totalHoras <= 0 || desglose.Count == 0 || totalPrecio <= 0)
                continue;

            var detalleBloques = desglose
                .Select(b => new DetalleBloqueExcedente(
                    b.Tarifa.Modalidad == "HORAS" ? $"{b.Horas}h" : "Noche (24h)",
                    b.Cantidad,
                    b.Tarifa.Precio,
                    b.Subtotal))
                .ToList();

            items.Add(new ItemExcedenteHabitacion(
                rh.ReservaHabitacionId,
                rh.HabitacionId,
                rh.Habitacion?.Numero ?? rh.HabitacionId.ToString(),
                folioHab?.FolioId,
                rh.FechaFin,
                fechaCorte,
                totalHoras,
                totalPrecio,
                detalleBloques));
        }

        var totalExcedente = Math.Round(items.Sum(i => i.Subtotal), 2);
        return new ResultadoExcedente(items.Count > 0, fechaCorte, totalExcedente, items);
    }

    public async Task<(int CargosAgregados, decimal TotalAplicado, ResultadoExcedente Detalle)> AplicarExcedenteAsync(
        int reservaId,
        int usuarioId,
        DateTime? hasta = null,
        int? toleranciaMinutos = null)
    {
        var calculo = await CalcularExcedenteAsync(reservaId, hasta, toleranciaMinutos);
        if (!calculo.TieneExcedente)
            return (0, 0m, calculo);

        var reserva = await _contexto.Reservas
            .Include(r => r.HabitacionesAsignadas)
            .FirstOrDefaultAsync(r => r.ReservaId == reservaId)
            ?? throw new ExcepcionNegocio("Reserva no encontrada.", 404);

        var cargosAgregados = 0;
        var totalAplicado = 0m;

        foreach (var item in calculo.Items)
        {
            if (!item.FolioId.HasValue)
                throw new ExcepcionNegocio($"No existe una cuenta abierta para cargar el tiempo extra de la Hab. {item.HabitacionNumero}.");

            var rh = reserva.HabitacionesAsignadas.FirstOrDefault(x => x.ReservaHabitacionId == item.ReservaHabitacionId);
            if (rh == null)
                continue;

            foreach (var bloque in item.Desglose)
            {
                var descripcion = $"Tiempo extra Hab. {item.HabitacionNumero} · {bloque.Etiqueta} ({item.Desde:dd/MM HH:mm} → {item.Hasta:dd/MM HH:mm})";
                await _servicioFolios.AgregarCargoAsync(item.FolioId.Value, usuarioId, new SolicitudAgregarCargo(
                    null,
                    "EARLY_LATE",
                    descripcion,
                    bloque.Cantidad,
                    bloque.PrecioUnitario,
                    0
                ));
                cargosAgregados++;
                totalAplicado += bloque.Subtotal;
            }

            rh.FechaFin = item.Hasta;
        }

        if (calculo.Items.Count > 0 && calculo.Hasta > reserva.FechaSalidaProgramada)
            reserva.FechaSalidaProgramada = calculo.Hasta;

        await _contexto.SaveChangesAsync();
        return (cargosAgregados, Math.Round(totalAplicado, 2), calculo);
    }

    public async Task<Reserva> HacerCheckOutAsync(
        int reservaId,
        int usuarioId,
        int? toleranciaMinutos = null,
        string? tipoObservacion = null,
        string? observacion = null)
    {
        var reserva = await _contexto.Reservas
            .Include(r => r.HuespedTitular)
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Habitacion)
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Acompanantes)
            .FirstOrDefaultAsync(r => r.ReservaId == reservaId)
            ?? throw new ExcepcionNegocio("Reserva no encontrada.", 404);

        if (reserva.Estado != "EN_CASA")
            throw new ExcepcionNegocio("Solo se puede hacer check-out a una reserva EN_CASA.");

        var (cargosExtra, totalExtra, _) = await AplicarExcedenteAsync(reservaId, usuarioId, null, toleranciaMinutos);

        var foliosAbiertos = await _contexto.Folios
            .Where(f => f.ReservaId == reservaId && f.Estado == "ABIERTO")
            .ToListAsync();

        foreach (var f in foliosAbiertos)
        {
            await _servicioFolios.RecalcularTotalesAsync(f.FolioId);
            if (f.TotalCargos - f.TotalPagos > 0.01m)
            {
                var prefijoExtra = cargosExtra > 0
                    ? $"Se calculó y cargó tiempo extra automático por S/ {totalExtra:N2}. "
                    : "";
                throw new ExcepcionNegocio($"{prefijoExtra}La Cuenta #{f.FolioId} tiene un saldo pendiente de S/ {(f.TotalCargos - f.TotalPagos):N2}. Cobre antes de registrar la salida.");
            }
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

        if (reserva.HuespedTitular != null && !string.IsNullOrWhiteSpace(observacion))
        {
            var tipoLimpio = (tipoObservacion ?? "NEUTRAL").Trim().ToUpperInvariant();
            if (tipoLimpio != "BUENA" && tipoLimpio != "MALA")
                tipoLimpio = "NEUTRAL";

            var notaNueva = $"[{DateTime.Now:dd/MM/yyyy}] {observacion.Trim()}";
            var combinada = string.IsNullOrWhiteSpace(reserva.HuespedTitular.Observacion)
                ? notaNueva
                : $"{notaNueva} | {reserva.HuespedTitular.Observacion}";

            if (combinada.Length > 500)
                combinada = combinada[..500];

            reserva.HuespedTitular.TipoObservacion = tipoLimpio;
            reserva.HuespedTitular.Observacion = combinada;
            reserva.HuespedTitular.FechaObservacion = DateTime.Now;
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
