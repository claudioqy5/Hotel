using HotelPms.Api.DTOs;
using HotelPms.Api.Data;
using HotelPms.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HotelPms.Api.Services;

public class ServicioCaja
{
    private readonly ContextoHotel _contexto;

    public ServicioCaja(ContextoHotel contexto)
    {
        _contexto = contexto;
    }

    public async Task<TurnoCaja?> ObtenerTurnoActivoAsync(int usuarioId)
    {
        return await _contexto.TurnosCaja
            .Include(t => t.Usuario)
            .FirstOrDefaultAsync(t => t.UsuarioId == usuarioId && t.Estado == "ABIERTO");
    }

    public async Task<TurnoCaja> ExigirTurnoActivoAsync(int usuarioId)
    {
        var turnoPropio = await ObtenerTurnoActivoAsync(usuarioId);
        if (turnoPropio != null)
            return turnoPropio;

        var cualquierTurno = await _contexto.TurnosCaja
            .Include(t => t.Usuario)
            .OrderByDescending(t => t.FechaApertura)
            .FirstOrDefaultAsync(t => t.Estado == "ABIERTO");

        if (cualquierTurno != null)
            return cualquierTurno;

        throw new ExcepcionNegocio("No existe un turno de caja abierto. Debe abrir caja antes de registrar pagos o movimientos.");
    }

    public async Task<TurnoCaja> AbrirTurnoAsync(int usuarioId, SolicitudAbrirCaja solicitud)
    {
        if (solicitud.MontoInicial < 0)
            throw new ExcepcionNegocio("El monto inicial no puede ser negativo.");

        var yaAbierto = await _contexto.TurnosCaja.AnyAsync(t => t.UsuarioId == usuarioId && t.Estado == "ABIERTO");
        if (yaAbierto)
            throw new ExcepcionNegocio("El usuario ya tiene un turno de caja abierto.");

        var turno = new TurnoCaja
        {
            UsuarioId = usuarioId,
            FechaApertura = DateTime.Now,
            MontoInicial = solicitud.MontoInicial,
            Estado = "ABIERTO",
            Observaciones = solicitud.Observaciones
        };

        _contexto.TurnosCaja.Add(turno);
        await _contexto.SaveChangesAsync();
        return turno;
    }

    public async Task<TurnoCaja> CerrarTurnoAsync(int turnoCajaId, int usuarioId, string rol, SolicitudCerrarCaja solicitud)
    {
        if (solicitud.MontoFinalReal < 0)
            throw new ExcepcionNegocio("El monto final real no puede ser negativo.");

        var turno = await _contexto.TurnosCaja.FirstOrDefaultAsync(t => t.TurnoCajaId == turnoCajaId)
            ?? throw new ExcepcionNegocio("Turno de caja no encontrado.", 404);

        if (turno.Estado != "ABIERTO")
            throw new ExcepcionNegocio("El turno de caja ya se encuentra cerrado.");

        if (turno.UsuarioId != usuarioId && rol != "ADMINISTRADOR")
            throw new ExcepcionNegocio("Solo el responsable del turno o un administrador puede cerrarlo.", 403);

        var esperado = turno.MontoInicial + turno.TotalIngresosEfectivo - turno.TotalEgresosEfectivo;
        turno.FechaCierre = DateTime.Now;
        turno.MontoFinalEsperado = esperado;
        turno.MontoFinalReal = solicitud.MontoFinalReal;
        turno.Diferencia = Math.Round(solicitud.MontoFinalReal - esperado, 2);
        turno.Estado = "CERRADO";
        if (!string.IsNullOrWhiteSpace(solicitud.Observaciones))
            turno.Observaciones = string.IsNullOrWhiteSpace(turno.Observaciones)
                ? solicitud.Observaciones
                : $"{turno.Observaciones} | Cierre: {solicitud.Observaciones}";

        await _contexto.SaveChangesAsync();
        return turno;
    }

    public async Task<MovimientoCajaChica> RegistrarMovimientoCajaChicaAsync(int turnoCajaId, int usuarioId, SolicitudMovimientoCajaChica solicitud)
    {
        if (solicitud.Monto <= 0)
            throw new ExcepcionNegocio("El monto debe ser mayor a cero.");

        if (solicitud.Tipo != "INGRESO" && solicitud.Tipo != "EGRESO")
            throw new ExcepcionNegocio("El tipo de movimiento debe ser INGRESO o EGRESO.");

        var turno = await _contexto.TurnosCaja.FirstOrDefaultAsync(t => t.TurnoCajaId == turnoCajaId)
            ?? throw new ExcepcionNegocio("Turno de caja no encontrado.", 404);

        if (turno.Estado != "ABIERTO")
            throw new ExcepcionNegocio("No se pueden registrar movimientos en un turno cerrado.");

        var movimiento = new MovimientoCajaChica
        {
            TurnoCajaId = turnoCajaId,
            UsuarioId = usuarioId,
            Tipo = solicitud.Tipo,
            Concepto = solicitud.Concepto.Trim(),
            Monto = solicitud.Monto,
            NumeroComprobante = solicitud.NumeroComprobante?.Trim(),
            FechaHora = DateTime.Now
        };

        _contexto.MovimientosCajaChica.Add(movimiento);

        if (solicitud.Tipo == "INGRESO")
            turno.TotalIngresosEfectivo += solicitud.Monto;
        else
            turno.TotalEgresosEfectivo += solicitud.Monto;

        await _contexto.SaveChangesAsync();
        return movimiento;
    }

    public async Task<object> ObtenerResumenTurnoAsync(int turnoCajaId)
    {
        var turno = await _contexto.TurnosCaja
            .Include(t => t.Usuario)
            .FirstOrDefaultAsync(t => t.TurnoCajaId == turnoCajaId)
            ?? throw new ExcepcionNegocio("Turno no encontrado.", 404);

        var pagos = await _contexto.Pagos
            .Where(p => p.TurnoCajaId == turnoCajaId && !p.Anulado)
            .ToListAsync();

        var movimientosCajaChica = await _contexto.MovimientosCajaChica
            .Include(m => m.Usuario)
            .Where(m => m.TurnoCajaId == turnoCajaId)
            .OrderByDescending(m => m.FechaHora)
            .ToListAsync();

        var desgloseMetodos = pagos
            .GroupBy(p => p.MetodoPago)
            .Select(g => new { MetodoPago = g.Key, Total = g.Sum(x => Math.Round(x.MontoOriginal * x.TipoCambio, 2)), Cantidad = g.Count() })
            .ToList();

        var esperado = turno.MontoInicial + turno.TotalIngresosEfectivo - turno.TotalEgresosEfectivo;

        return new
        {
            Turno = new
            {
                turno.TurnoCajaId,
                turno.UsuarioId,
                Usuario = turno.Usuario != null ? $"{turno.Usuario.Nombres} {turno.Usuario.Apellidos}" : "",
                turno.FechaApertura,
                turno.FechaCierre,
                turno.MontoInicial,
                turno.TotalIngresosEfectivo,
                turno.TotalEgresosEfectivo,
                MontoFinalEsperado = turno.MontoFinalEsperado ?? esperado,
                turno.MontoFinalReal,
                turno.Diferencia,
                turno.Estado,
                turno.Observaciones
            },
            DesgloseMetodos = desgloseMetodos,
            MovimientosCajaChica = movimientosCajaChica.Select(m => new
            {
                m.MovimientoCajaId,
                m.Tipo,
                m.Concepto,
                m.Monto,
                m.NumeroComprobante,
                m.FechaHora,
                Usuario = m.Usuario != null ? $"{m.Usuario.Nombres} {m.Usuario.Apellidos}" : ""
            })
        };
    }
}
