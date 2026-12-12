using HotelPms.Api.Models;
using HotelPms.Api.Security;
using Microsoft.EntityFrameworkCore;

namespace HotelPms.Api.Data;

public static class SemillaDatos
{
    public static async Task InicializarAsync(ContextoHotel contexto)
    {
        var cuentasBase = new (string Username, string Nombres, string Apellidos, string Email, string Rol, string Contrasena)[]
        {
            ("admin", "Carlos", "Mendoza", "admin@hotelimperial.pe", "ADMINISTRADOR", "Admin123!"),
            ("recepcion", "Lucía", "Vargas", "recepcion@hotelimperial.pe", "RECEPCIONISTA", "Recepcion123!"),
            ("limpieza", "María", "Quispe", "housekeeping@hotelimperial.pe", "HOUSEKEEPING", "Limpieza123!"),
            ("mantenimiento", "Jorge", "Paredes", "mantenimiento@hotelimperial.pe", "MANTENIMIENTO", "Mantenimiento123!")
        };

        var existentes = await contexto.Usuarios
            .Select(u => u.Username)
            .ToListAsync();

        var agregados = 0;
        foreach (var c in cuentasBase)
        {
            if (existentes.Contains(c.Username, StringComparer.OrdinalIgnoreCase))
                continue;

            contexto.Usuarios.Add(new Usuario
            {
                Nombres = c.Nombres,
                Apellidos = c.Apellidos,
                Username = c.Username,
                PasswordHash = HasheadorContrasena.GenerarHash(c.Contrasena),
                Email = c.Email,
                Rol = c.Rol,
                Activo = true
            });
            agregados++;
        }

        if (agregados > 0)
            await contexto.SaveChangesAsync();
    }
}
