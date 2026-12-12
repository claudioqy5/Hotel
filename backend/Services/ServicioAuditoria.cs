using HotelPms.Api.Data;
using HotelPms.Api.Models;

namespace HotelPms.Api.Services;

public class ServicioAuditoria
{
    private readonly ContextoHotel _contexto;

    public ServicioAuditoria(ContextoHotel contexto)
    {
        _contexto = contexto;
    }

    public async Task RegistrarAsync(int usuarioId, string tablaAfectada, string registroId, string accion, string? detalle = null)
    {
        _contexto.AuditoriaLogs.Add(new AuditoriaLog
        {
            UsuarioId = usuarioId,
            TablaAfectada = tablaAfectada,
            RegistroId = registroId,
            Accion = accion,
            Detalle = detalle,
            FechaHora = DateTime.Now
        });

        await _contexto.SaveChangesAsync();
    }
}
