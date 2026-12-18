using HotelPms.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace HotelPms.Api.Services;

public class ServicioReportes
{
    private readonly ContextoHotel _contexto;

    public ServicioReportes(ContextoHotel contexto)
    {
        _contexto = contexto;
    }

    public async Task<object> ObtenerPanelDelDiaAsync(DateTime? fecha = null)
    {
        var ahora = DateTime.Now;
        var hoy = (fecha ?? DateTime.Today).Date;
        var manana = hoy.AddDays(1);
        var esHoy = hoy == DateTime.Today;

        var habitaciones = await _contexto.Habitaciones
            .Include(h => h.TipoHabitacion)
            .Where(h => h.Activo)
            .ToListAsync();

        var llegadasEsperadas = await _contexto.Reservas
            .Include(r => r.HuespedTitular)
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Habitacion)
            .Where(r => (r.Estado == "CONFIRMADA" || r.Estado == "PENDIENTE")
                && r.FechaEntradaProgramada >= hoy && r.FechaEntradaProgramada < manana)
            .Select(r => new
            {
                r.ReservaId,
                r.CodigoReserva,
                Huesped = r.HuespedTitular != null ? $"{r.HuespedTitular.Nombres} {r.HuespedTitular.Apellidos}" : "",
                r.Canal,
                r.FechaEntradaProgramada,
                Habitaciones = r.HabitacionesAsignadas.Where(rh => rh.Estado == "ACTIVA").Select(rh => rh.Habitacion!.Numero).ToList()
            })
            .ToListAsync();

        var salidasPendientes = await _contexto.Reservas
            .Include(r => r.HuespedTitular)
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Habitacion)
            .Where(r => (esHoy
                    ? (r.Estado == "EN_CASA" && r.FechaSalidaProgramada >= ahora)
                    : (r.Estado == "EN_CASA" || r.Estado == "CONFIRMADA" || r.Estado == "PENDIENTE"))
                && r.FechaSalidaProgramada >= hoy && r.FechaSalidaProgramada < manana)
            .Select(r => new
            {
                r.ReservaId,
                r.CodigoReserva,
                Huesped = r.HuespedTitular != null ? $"{r.HuespedTitular.Nombres} {r.HuespedTitular.Apellidos}" : "",
                r.FechaSalidaProgramada,
                Habitaciones = r.HabitacionesAsignadas.Where(rh => rh.Estado == "ACTIVA").Select(rh => rh.Habitacion!.Numero).ToList()
            })
            .ToListAsync();

        var reservasDia = await _contexto.Reservas
            .Include(r => r.HuespedTitular)
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Habitacion)
            .Where(r => r.Estado != "CANCELADA" && r.Estado != "NO_SHOW" && (
                ((r.Estado == "CONFIRMADA" || r.Estado == "PENDIENTE") && r.FechaEntradaProgramada >= hoy && r.FechaEntradaProgramada < manana)
                || (r.FechaCheckInReal.HasValue && r.FechaCheckInReal.Value >= hoy && r.FechaCheckInReal.Value < manana)
                || (r.Estado != "CHECK_OUT" && r.FechaSalidaProgramada >= hoy && r.FechaSalidaProgramada < manana)
                || (r.Estado == "CHECK_OUT" && r.FechaCheckOutReal.HasValue && r.FechaCheckOutReal.Value >= hoy && r.FechaCheckOutReal.Value < manana)))
            .ToListAsync();

        var llegadasDelDia = reservasDia
            .Where(r =>
                ((r.Estado == "CONFIRMADA" || r.Estado == "PENDIENTE") && r.FechaEntradaProgramada >= hoy && r.FechaEntradaProgramada < manana)
                || (r.FechaCheckInReal.HasValue && r.FechaCheckInReal.Value >= hoy && r.FechaCheckInReal.Value < manana))
            .Select(r =>
            {
                var fechaRef = r.FechaCheckInReal ?? r.FechaEntradaProgramada;
                return new
                {
                    r.ReservaId,
                    r.CodigoReserva,
                    Huesped = r.HuespedTitular != null ? $"{r.HuespedTitular.Nombres} {r.HuespedTitular.Apellidos}" : "",
                    Habitaciones = r.HabitacionesAsignadas
                        .Where(rh => rh.Estado == "ACTIVA" || rh.Estado == "FINALIZADA")
                        .Select(rh => rh.Habitacion != null ? rh.Habitacion.Numero : "")
                        .Where(n => !string.IsNullOrEmpty(n))
                        .Distinct()
                        .ToList(),
                    Hora = fechaRef.Hour,
                    HoraTexto = fechaRef.ToString("HH:mm"),
                    r.Canal,
                    r.FechaEntradaProgramada,
                    r.FechaCheckInReal,
                    r.Estado,
                    Completada = r.Estado == "EN_CASA" || r.Estado == "CHECK_OUT"
                };
            })
            .OrderBy(x => x.Hora)
            .ThenBy(x => x.HoraTexto)
            .ToList();

        var movimientosSalidaDia = reservasDia
            .Where(r =>
                (r.Estado != "CHECK_OUT" && r.FechaSalidaProgramada >= hoy && r.FechaSalidaProgramada < manana)
                || (r.Estado == "CHECK_OUT" && r.FechaCheckOutReal.HasValue && r.FechaCheckOutReal.Value >= hoy && r.FechaCheckOutReal.Value < manana))
            .Select(r =>
            {
                var esVencida = r.Estado == "EN_CASA" && r.FechaSalidaProgramada < ahora;
                var fechaRef = r.Estado == "CHECK_OUT" && r.FechaCheckOutReal.HasValue
                    ? r.FechaCheckOutReal.Value
                    : r.FechaSalidaProgramada;
                return new
                {
                    r.ReservaId,
                    r.CodigoReserva,
                    Huesped = r.HuespedTitular != null ? $"{r.HuespedTitular.Nombres} {r.HuespedTitular.Apellidos}" : "",
                    Habitaciones = r.HabitacionesAsignadas
                        .Where(rh => rh.Estado == "ACTIVA" || rh.Estado == "FINALIZADA")
                        .Select(rh => rh.Habitacion != null ? rh.Habitacion.Numero : "")
                        .Where(n => !string.IsNullOrEmpty(n))
                        .Distinct()
                        .ToList(),
                    Hora = fechaRef.Hour,
                    HoraTexto = fechaRef.ToString("HH:mm"),
                    r.Canal,
                    r.FechaSalidaProgramada,
                    r.FechaCheckOutReal,
                    r.Estado,
                    Completada = r.Estado == "CHECK_OUT",
                    Atrasada = esVencida,
                    MinutosRetraso = esVencida ? (int)Math.Max(1, Math.Round((ahora - r.FechaSalidaProgramada).TotalMinutes)) : 0
                };
            })
            .OrderBy(x => x.Hora)
            .ThenBy(x => x.HoraTexto)
            .ToList();

        var salidasDelDia = movimientosSalidaDia.Where(s => !s.Atrasada).ToList();
        var vencidasDelDia = movimientosSalidaDia.Where(s => s.Atrasada).ToList();

        var vencidasActivas = await _contexto.Reservas
            .Include(r => r.HuespedTitular)
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Habitacion)
            .Where(r => r.Estado == "EN_CASA" && r.FechaSalidaProgramada < ahora
                && (esHoy || (r.FechaSalidaProgramada >= hoy && r.FechaSalidaProgramada < manana)))
            .OrderBy(r => r.FechaSalidaProgramada)
            .ToListAsync();

        var salidasVencidas = vencidasActivas
            .Select(r => new
            {
                r.ReservaId,
                r.CodigoReserva,
                Huesped = r.HuespedTitular != null ? $"{r.HuespedTitular.Nombres} {r.HuespedTitular.Apellidos}" : "",
                Habitaciones = r.HabitacionesAsignadas
                    .Where(rh => rh.Estado == "ACTIVA")
                    .Select(rh => rh.Habitacion != null ? rh.Habitacion.Numero : "")
                    .Where(n => !string.IsNullOrEmpty(n))
                    .Distinct()
                    .ToList(),
                Hora = r.FechaSalidaProgramada.Hour,
                HoraTexto = r.FechaSalidaProgramada.ToString("HH:mm"),
                r.Canal,
                r.FechaSalidaProgramada,
                r.Estado,
                EsDelDiaConsultado = r.FechaSalidaProgramada >= hoy && r.FechaSalidaProgramada < manana,
                MinutosRetraso = (int)Math.Max(1, Math.Round((ahora - r.FechaSalidaProgramada).TotalMinutes))
            })
            .ToList();

        var productosStockBajo = await _contexto.Productos
            .Where(p => p.Activo && p.StockActual <= p.StockMinimo)
            .Select(p => new { p.ProductoId, p.Nombre, p.Categoria, p.StockActual, p.StockMinimo })
            .ToListAsync();

        var incidenciasAbiertas = await _contexto.IncidenciasMantenimiento
            .Include(i => i.Habitacion)
            .Where(i => i.Estado != "RESUELTA")
            .OrderByDescending(i => i.FechaReporte)
            .Select(i => new
            {
                i.IncidenciaId,
                Habitacion = i.Habitacion != null ? i.Habitacion.Numero : "",
                i.Descripcion,
                i.Prioridad,
                i.Estado,
                i.BloqueaHabitacion
            })
            .ToListAsync();

        var bitacoraQuery = _contexto.BitacoraTurnos
            .Include(b => b.Usuario)
            .Include(b => b.Habitacion)
            .AsQueryable();

        bitacoraQuery = esHoy
            ? bitacoraQuery.Where(b => b.EsPendiente && !b.Resuelto)
            : bitacoraQuery.Where(b => b.FechaRegistro >= hoy && b.FechaRegistro < manana);

        var pendientesBitacora = await bitacoraQuery
            .OrderByDescending(b => b.FechaRegistro)
            .Take(10)
            .Select(b => new
            {
                b.BitacoraId,
                b.Mensaje,
                Habitacion = b.Habitacion != null ? b.Habitacion.Numero : null,
                Usuario = b.Usuario != null ? $"{b.Usuario.Nombres} {b.Usuario.Apellidos}" : "",
                b.FechaRegistro
            })
            .ToListAsync();

        int disponiblesCnt, ocupadasCnt, reservadasCnt, bloqueadasCnt;
        if (esHoy)
        {
            disponiblesCnt = habitaciones.Count(h => h.EstadoOperativo == "DISPONIBLE");
            ocupadasCnt = habitaciones.Count(h => h.EstadoOperativo == "OCUPADA");
            reservadasCnt = habitaciones.Count(h => h.EstadoOperativo == "RESERVADA");
            bloqueadasCnt = habitaciones.Count(h => h.EstadoOperativo == "BLOQUEADA");
        }
        else
        {
            var asignacionesDia = await _contexto.ReservaHabitaciones
                .Include(rh => rh.Reserva)
                .Where(rh => rh.Estado != "CANCELADA"
                    && rh.Reserva != null
                    && rh.Reserva.Estado != "CANCELADA"
                    && rh.Reserva.Estado != "NO_SHOW"
                    && (rh.Reserva.FechaCheckInReal ?? rh.FechaInicio) < manana
                    && (rh.Reserva.FechaCheckOutReal ?? rh.FechaFin) > hoy)
                .Select(rh => new { rh.HabitacionId, EstadoReserva = rh.Reserva!.Estado })
                .ToListAsync();

            var ocupadasIds = asignacionesDia
                .Where(a => a.EstadoReserva == "EN_CASA" || a.EstadoReserva == "CHECK_OUT")
                .Select(a => a.HabitacionId)
                .ToHashSet();

            var reservadasIds = asignacionesDia
                .Where(a => (a.EstadoReserva == "CONFIRMADA" || a.EstadoReserva == "PENDIENTE") && !ocupadasIds.Contains(a.HabitacionId))
                .Select(a => a.HabitacionId)
                .ToHashSet();

            ocupadasCnt = ocupadasIds.Count;
            reservadasCnt = reservadasIds.Count;
            bloqueadasCnt = habitaciones.Count(h => h.EstadoOperativo == "BLOQUEADA" && !ocupadasIds.Contains(h.HabitacionId) && !reservadasIds.Contains(h.HabitacionId));
            disponiblesCnt = Math.Max(0, habitaciones.Count - ocupadasCnt - reservadasCnt - bloqueadasCnt);
        }

        var pagosDia = await _contexto.Pagos
            .Include(p => p.Folio)
            .Where(p => !p.Anulado && p.FechaPago >= hoy && p.FechaPago < manana)
            .ToListAsync();

        var pagosHabitacion = pagosDia
            .Where(p => p.Folio == null || p.Folio.TipoFolio != "VENTA_DIRECTA")
            .ToList();

        var pagosBodega = pagosDia
            .Where(p => p.Folio != null && p.Folio.TipoFolio == "VENTA_DIRECTA")
            .ToList();

        var dineroEntranteHabitacion = Math.Round(
            pagosHabitacion.Sum(p => Math.Round(p.MontoOriginal * p.TipoCambio, 2)),
            2);
        var dineroEntranteBodega = Math.Round(
            pagosBodega.Sum(p => Math.Round(p.MontoOriginal * p.TipoCambio, 2)),
            2);

        return new
        {
            FechaConsulta = hoy.ToString("yyyy-MM-dd"),
            EsHoy = esHoy,
            ResumenHabitaciones = new
            {
                Total = habitaciones.Count,
                Disponibles = disponiblesCnt,
                Ocupadas = ocupadasCnt,
                Reservadas = reservadasCnt,
                Bloqueadas = bloqueadasCnt,
                Limpias = habitaciones.Count(h => h.EstadoLimpieza == "LIMPIA"),
                Sucias = habitaciones.Count(h => h.EstadoLimpieza == "SUCIA"),
                EnLimpieza = habitaciones.Count(h => h.EstadoLimpieza == "EN_LIMPIEZA"),
                Mantenimiento = habitaciones.Count(h => h.EstadoLimpieza == "MANTENIMIENTO")
            },
            DineroEntrante = new
            {
                Habitacion = dineroEntranteHabitacion,
                Bodega = dineroEntranteBodega,
                CantidadPagosHabitacion = pagosHabitacion.Count,
                CantidadPagosBodega = pagosBodega.Count
            },
            LlegadasEsperadas = llegadasEsperadas,
            SalidasPendientes = salidasPendientes,
            SalidasVencidas = salidasVencidas,
            FlujoHoy = new
            {
                Llegadas = llegadasDelDia,
                Salidas = salidasDelDia,
                Vencidas = vencidasDelDia
            },
            ProductosStockBajo = productosStockBajo,
            IncidenciasAbiertas = incidenciasAbiertas,
            PendientesBitacora = pendientesBitacora
        };
    }

    public async Task<object> ObtenerReporteFinancieroAsync(DateTime inicio, DateTime fin)
    {
        var finInclusivo = fin.Date.AddDays(1);

        var cargos = await _contexto.FolioCargos
            .Where(c => !c.Anulado && c.FechaCargo >= inicio.Date && c.FechaCargo < finInclusivo)
            .ToListAsync();

        var pagos = await _contexto.Pagos
            .Where(p => !p.Anulado && p.FechaPago >= inicio.Date && p.FechaPago < finInclusivo)
            .ToListAsync();

        var turnos = await _contexto.TurnosCaja
            .Include(t => t.Usuario)
            .Where(t => t.FechaApertura >= inicio.Date && t.FechaApertura < finInclusivo)
            .OrderByDescending(t => t.FechaApertura)
            .ToListAsync();

        var ingresosHospedaje = cargos
            .Where(c => c.TipoCargo == "HOSPEDAJE" || c.TipoCargo == "EARLY_LATE")
            .Sum(c => (c.Cantidad * c.PrecioUnitario) - c.Descuento);

        var ingresosPos = cargos
            .Where(c => c.TipoCargo == "PRODUCTO_POS" || c.TipoCargo == "MINIBAR")
            .Sum(c => (c.Cantidad * c.PrecioUnitario) - c.Descuento);

        var ingresosOtros = cargos
            .Where(c => c.TipoCargo != "HOSPEDAJE" && c.TipoCargo != "EARLY_LATE" && c.TipoCargo != "PRODUCTO_POS" && c.TipoCargo != "MINIBAR")
            .Sum(c => (c.Cantidad * c.PrecioUnitario) - c.Descuento);

        var porMetodoPago = pagos
            .GroupBy(p => p.MetodoPago)
            .Select(g => new
            {
                MetodoPago = g.Key,
                Cantidad = g.Count(),
                TotalMonedaBase = Math.Round(g.Sum(p => Math.Round(p.MontoOriginal * p.TipoCambio, 2)), 2)
            })
            .ToList();

        return new
        {
            FechaInicio = inicio.Date,
            FechaFin = fin.Date,
            IngresosPorRubro = new
            {
                Hospedaje = Math.Round(ingresosHospedaje, 2),
                TiendaPos = Math.Round(ingresosPos, 2),
                Otros = Math.Round(ingresosOtros, 2),
                TotalFacturadoCargos = Math.Round(ingresosHospedaje + ingresosPos + ingresosOtros, 2)
            },
            TotalRecaudadoPagos = Math.Round(porMetodoPago.Sum(x => x.TotalMonedaBase), 2),
            DesgloseMetodoPago = porMetodoPago,
            CierresCaja = turnos.Select(t => new
            {
                t.TurnoCajaId,
                Usuario = t.Usuario != null ? $"{t.Usuario.Nombres} {t.Usuario.Apellidos}" : "",
                t.FechaApertura,
                t.FechaCierre,
                t.MontoInicial,
                t.TotalIngresosEfectivo,
                t.TotalEgresosEfectivo,
                t.MontoFinalEsperado,
                t.MontoFinalReal,
                t.Diferencia,
                t.Estado
            })
        };
    }

    public async Task<object> ObtenerMetricasHotelerasAsync(DateTime inicio, DateTime fin)
    {
        var finInclusivo = fin.Date.AddDays(1);
        var totalDias = Math.Max(1, (int)(finInclusivo - inicio.Date).TotalDays);
        var habitacionesActivas = await _contexto.Habitaciones.CountAsync(h => h.Activo && h.EstadoOperativo != "BLOQUEADA");
        var nochesDisponiblesTotales = Math.Max(1, habitacionesActivas * totalDias);

        var reservasEnRango = await _contexto.Reservas
            .Include(r => r.HabitacionesAsignadas)
            .Where(r => r.Estado != "CANCELADA" && r.Estado != "NO_SHOW"
                && r.FechaEntradaProgramada < finInclusivo
                && r.FechaSalidaProgramada > inicio.Date)
            .ToListAsync();

        var nochesVendidas = 0;
        foreach (var r in reservasEnRango)
        {
            foreach (var rh in r.HabitacionesAsignadas.Where(x => x.Estado != "CANCELADA"))
            {
                var ini = rh.FechaInicio.Date < inicio.Date ? inicio.Date : rh.FechaInicio.Date;
                var end = rh.FechaFin.Date > finInclusivo ? finInclusivo : rh.FechaFin.Date;
                var n = Math.Max(1, (int)(end - ini).TotalDays);
                nochesVendidas += n;
            }
        }

        var ingresosHospedaje = await _contexto.FolioCargos
            .Where(c => !c.Anulado && (c.TipoCargo == "HOSPEDAJE" || c.TipoCargo == "EARLY_LATE")
                && c.FechaCargo >= inicio.Date && c.FechaCargo < finInclusivo)
            .SumAsync(c => (c.Cantidad * c.PrecioUnitario) - c.Descuento);

        var ocupacionPorcentaje = Math.Round((decimal)nochesVendidas / nochesDisponiblesTotales * 100m, 2);
        var adr = nochesVendidas > 0 ? Math.Round(ingresosHospedaje / nochesVendidas, 2) : 0m;
        var revPar = Math.Round(ingresosHospedaje / nochesDisponiblesTotales, 2);

        var porCanal = reservasEnRango
            .GroupBy(r => r.Canal)
            .Select(g => new { Canal = g.Key, Cantidad = g.Count() })
            .ToList();

        return new
        {
            FechaInicio = inicio.Date,
            FechaFin = fin.Date,
            HabitacionesActivas = habitacionesActivas,
            NochesDisponibles = nochesDisponiblesTotales,
            NochesVendidas = nochesVendidas,
            PorcentajeOcupacion = Math.Min(100m, ocupacionPorcentaje),
            IngresosHospedaje = Math.Round(ingresosHospedaje, 2),
            Adr = adr,
            RevPar = revPar,
            ReservasPorCanal = porCanal
        };
    }

    public async Task<object> ObtenerReporteInventarioAsync(DateTime inicio, DateTime fin)
    {
        var finInclusivo = fin.Date.AddDays(1);

        var ventas = await _contexto.FolioCargos
            .Include(c => c.Producto)
            .Where(c => !c.Anulado && c.ProductoId != null
                && (c.TipoCargo == "PRODUCTO_POS" || c.TipoCargo == "MINIBAR")
                && c.FechaCargo >= inicio.Date && c.FechaCargo < finInclusivo)
            .ToListAsync();

        var masVendidos = ventas
            .GroupBy(v => new { v.ProductoId, Nombre = v.Producto!.Nombre, Categoria = v.Producto.Categoria, Costo = v.Producto.CostoCompra })
            .Select(g =>
            {
                var cantidad = g.Sum(x => x.Cantidad);
                var ingreso = g.Sum(x => (x.Cantidad * x.PrecioUnitario) - x.Descuento);
                var costoTotal = cantidad * g.Key.Costo;
                return new
                {
                    g.Key.ProductoId,
                    g.Key.Nombre,
                    g.Key.Categoria,
                    CantidadVendida = cantidad,
                    IngresoTotal = Math.Round(ingreso, 2),
                    CostoTotal = Math.Round(costoTotal, 2),
                    Rentabilidad = Math.Round(ingreso - costoTotal, 2)
                };
            })
            .OrderByDescending(x => x.CantidadVendida)
            .ToList();

        var stockBajo = await _contexto.Productos
            .Where(p => p.Activo && p.StockActual <= p.StockMinimo)
            .OrderBy(p => p.StockActual)
            .Select(p => new { p.ProductoId, p.Nombre, p.Categoria, p.StockActual, p.StockMinimo, p.EsVendible })
            .ToListAsync();

        var mermasCortesias = await _contexto.KardexInventario
            .Include(k => k.Producto)
            .Include(k => k.Usuario)
            .Where(k => (k.TipoMovimiento == "MERMA" || k.TipoMovimiento == "CORTESIA")
                && k.FechaMovimiento >= inicio.Date && k.FechaMovimiento < finInclusivo)
            .OrderByDescending(k => k.FechaMovimiento)
            .Select(k => new
            {
                k.MovimientoId,
                Producto = k.Producto != null ? k.Producto.Nombre : "",
                k.TipoMovimiento,
                Cantidad = Math.Abs(k.Cantidad),
                CostoEstimado = k.Producto != null ? Math.Abs(k.Cantidad) * k.Producto.CostoCompra : 0m,
                k.Motivo,
                Usuario = k.Usuario != null ? $"{k.Usuario.Nombres} {k.Usuario.Apellidos}" : "",
                k.FechaMovimiento
            })
            .ToListAsync();

        return new
        {
            MasVendidosYRentabilidad = masVendidos,
            AlertasStockBajo = stockBajo,
            MermasYCortesias = mermasCortesias
        };
    }

    public async Task<object> ObtenerLibroHuespedesAsync(DateTime inicio, DateTime fin, string? tipoOrigen)
    {
        var finInclusivo = fin.Date.AddDays(1);

        var estadias = await _contexto.Reservas
            .Include(r => r.HuespedTitular)
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Habitacion)
            .Include(r => r.HabitacionesAsignadas).ThenInclude(rh => rh.Acompanantes).ThenInclude(a => a.Huesped)
            .Where(r => (r.Estado == "EN_CASA" || r.Estado == "CHECK_OUT")
                && r.FechaEntradaProgramada < finInclusivo
                && r.FechaSalidaProgramada >= inicio.Date)
            .ToListAsync();

        var registros = new List<object>();

        foreach (var r in estadias)
        {
            var habs = string.Join(", ", r.HabitacionesAsignadas.Where(x => x.Estado != "CANCELADA").Select(x => x.Habitacion?.Numero));
            if (r.HuespedTitular != null)
            {
                registros.Add(new
                {
                    ReservaCodigo = r.CodigoReserva,
                    RolEstadia = "Titular",
                    Habitaciones = habs,
                    r.HuespedTitular.TipoDocumento,
                    r.HuespedTitular.NumeroDocumento,
                    NombreCompleto = $"{r.HuespedTitular.Nombres} {r.HuespedTitular.Apellidos}",
                    Nacionalidad = r.HuespedTitular.Nacionalidad ?? "No registrada",
                    FechaEntrada = r.FechaCheckInReal ?? r.FechaEntradaProgramada,
                    FechaSalida = r.FechaCheckOutReal ?? r.FechaSalidaProgramada,
                    r.Estado
                });
            }

            foreach (var rh in r.HabitacionesAsignadas)
            {
                foreach (var ac in rh.Acompanantes)
                {
                    if (ac.Huesped == null) continue;
                    registros.Add(new
                    {
                        ReservaCodigo = r.CodigoReserva,
                        RolEstadia = "Acompañante",
                        Habitaciones = rh.Habitacion?.Numero ?? "",
                        ac.Huesped.TipoDocumento,
                        ac.Huesped.NumeroDocumento,
                        NombreCompleto = $"{ac.Huesped.Nombres} {ac.Huesped.Apellidos}",
                        Nacionalidad = ac.Huesped.Nacionalidad ?? "No registrada",
                        FechaEntrada = ac.FechaIngreso,
                        FechaSalida = ac.FechaSalida ?? r.FechaCheckOutReal ?? r.FechaSalidaProgramada,
                        r.Estado
                    });
                }
            }
        }

        if (!string.IsNullOrWhiteSpace(tipoOrigen) && tipoOrigen != "TODOS")
        {
            registros = registros.Where(reg =>
            {
                var prop = reg.GetType().GetProperty("Nacionalidad")?.GetValue(reg)?.ToString() ?? "";
                var docProp = reg.GetType().GetProperty("TipoDocumento")?.GetValue(reg)?.ToString() ?? "";
                var esNacional = prop.Contains("Per", StringComparison.OrdinalIgnoreCase) || docProp == "DNI";
                return tipoOrigen == "NACIONALES" ? esNacional : !esNacional;
            }).ToList();
        }

        return registros;
    }

    public async Task<object> ObtenerHistorialHabitacionesUsadasAsync(DateTime inicio, DateTime fin, int? habitacionId = null)
    {
        var finInclusivo = fin.Date.AddDays(1);

        var consulta = _contexto.ReservaHabitaciones
            .Include(rh => rh.Reserva).ThenInclude(r => r!.HuespedTitular)
            .Include(rh => rh.Habitacion).ThenInclude(h => h!.TipoHabitacion)
            .Include(rh => rh.Tarifa)
            .Include(rh => rh.Acompanantes).ThenInclude(a => a.Huesped)
            .Where(rh => rh.Estado != "CANCELADA"
                && rh.Reserva != null
                && (rh.Reserva.Estado == "EN_CASA" || rh.Reserva.Estado == "CHECK_OUT")
                && (rh.Reserva.FechaCheckInReal ?? rh.FechaInicio) < finInclusivo
                && (rh.Reserva.FechaCheckOutReal ?? rh.FechaFin) >= inicio.Date);

        if (habitacionId.HasValue)
            consulta = consulta.Where(rh => rh.HabitacionId == habitacionId.Value);

        var asignaciones = await consulta
            .OrderByDescending(rh => rh.Reserva!.FechaCheckInReal ?? rh.FechaInicio)
            .ToListAsync();

        var reservaIds = asignaciones.Select(a => a.ReservaId).Distinct().ToList();
        var folios = await _contexto.Folios
            .Include(f => f.Cargos)
            .Include(f => f.Pagos)
            .Include(f => f.Comprobantes)
            .Where(f => f.ReservaId.HasValue && reservaIds.Contains(f.ReservaId.Value) && f.Estado != "ANULADO")
            .ToListAsync();

        return asignaciones.Select(rh =>
        {
            var r = rh.Reserva!;
            var folio = folios.FirstOrDefault(f => f.ReservaHabitacionId == rh.ReservaHabitacionId)
                ?? folios.FirstOrDefault(f => f.ReservaId == rh.ReservaId && f.TipoFolio == "MAESTRO");

            var cargosActivos = folio?.Cargos.Where(c => !c.Anulado).ToList() ?? new();
            var pagosActivos = folio?.Pagos.Where(p => !p.Anulado).ToList() ?? new();
            var comprobantesActivos = folio?.Comprobantes.Where(c => c.Estado == "EMITIDO").ToList() ?? new();

            var totalHospedaje = cargosActivos
                .Where(c => c.TipoCargo == "HOSPEDAJE" || c.TipoCargo == "EARLY_LATE")
                .Sum(c => (c.Cantidad * c.PrecioUnitario) - c.Descuento);

            var totalConsumos = cargosActivos
                .Where(c => c.TipoCargo != "HOSPEDAJE" && c.TipoCargo != "EARLY_LATE")
                .Sum(c => (c.Cantidad * c.PrecioUnitario) - c.Descuento);

            var totalCargos = Math.Round(totalHospedaje + totalConsumos, 2);
            var totalPagado = Math.Round(pagosActivos.Sum(p => Math.Round(p.MontoOriginal * p.TipoCambio, 2)), 2);

            return new
            {
                rh.ReservaHabitacionId,
                rh.ReservaId,
                CodigoReserva = r.CodigoReserva,
                EstadoReserva = r.Estado,
                EstadoAsignacion = rh.Estado,
                rh.MotivoCambio,
                r.Canal,
                r.EsReservaGrupal,
                r.Observaciones,
                rh.HabitacionId,
                HabitacionNumero = rh.Habitacion?.Numero ?? "",
                TipoHabitacion = rh.Habitacion?.TipoHabitacion?.Nombre ?? "",
                Piso = rh.Habitacion?.Piso ?? 0,
                TitularNombre = r.HuespedTitular != null ? $"{r.HuespedTitular.Nombres} {r.HuespedTitular.Apellidos}" : "",
                TitularDocumento = r.HuespedTitular != null ? $"{r.HuespedTitular.TipoDocumento} {r.HuespedTitular.NumeroDocumento}" : "",
                TitularTelefono = r.HuespedTitular?.Telefono,
                TitularNacionalidad = r.HuespedTitular?.Nacionalidad,
                Acompanantes = rh.Acompanantes.Select(a => new
                {
                    NombreCompleto = a.Huesped != null ? $"{a.Huesped.Nombres} {a.Huesped.Apellidos}" : "",
                    Documento = a.Huesped != null ? $"{a.Huesped.TipoDocumento} {a.Huesped.NumeroDocumento}" : "",
                    a.FechaIngreso,
                    a.FechaSalida
                }).ToList(),
                TarifaDescripcion = rh.Tarifa != null
                    ? (rh.Tarifa.Modalidad == "HORAS" ? $"{rh.Tarifa.CantidadHoras} horas" : "Por Noche")
                    : "Precio manual",
                rh.PrecioPactado,
                FechaEntradaReal = r.FechaCheckInReal ?? rh.FechaInicio,
                FechaSalidaReal = r.FechaCheckOutReal ?? rh.FechaFin,
                rh.CantidadLlavesEntregadas,
                rh.PlacaVehiculo,
                rh.VehiculoDetalle,
                rh.EspacioCochera,
                FolioId = folio?.FolioId,
                TipoFolio = folio?.TipoFolio,
                TotalHospedaje = Math.Round(totalHospedaje, 2),
                TotalConsumos = Math.Round(totalConsumos, 2),
                TotalCargos = totalCargos,
                TotalPagado = totalPagado,
                SaldoPendiente = Math.Round(totalCargos - totalPagado, 2),
                MetodosPago = string.Join(", ", pagosActivos.Select(p => $"{p.MetodoPago} ({p.Moneda} {p.MontoOriginal:N2})")),
                Comprobantes = string.Join(", ", comprobantesActivos.Select(c => $"{c.TipoComprobante} {c.Serie}-{c.Numero:D6}")),
                CargosDetalle = cargosActivos.Select(c => new
                {
                    c.FolioCargoId,
                    c.TipoCargo,
                    c.Descripcion,
                    c.Cantidad,
                    c.PrecioUnitario,
                    c.Descuento,
                    Subtotal = Math.Round((c.Cantidad * c.PrecioUnitario) - c.Descuento, 2),
                    c.FechaCargo
                }).ToList(),
                PagosDetalle = pagosActivos.Select(p => new
                {
                    p.PagoId,
                    p.MetodoPago,
                    p.Moneda,
                    p.TipoCambio,
                    p.MontoOriginal,
                    MontoMonedaBase = Math.Round(p.MontoOriginal * p.TipoCambio, 2),
                    p.NumeroReferencia,
                    p.FechaPago
                }).ToList()
            };
        }).ToList();
    }
}
