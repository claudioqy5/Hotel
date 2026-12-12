using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using HotelPms.Api.Models;
using Microsoft.IdentityModel.Tokens;

namespace HotelPms.Api.Security;

public class ServicioToken
{
    private readonly IConfiguration _configuracion;

    public ServicioToken(IConfiguration configuracion)
    {
        _configuracion = configuracion;
    }

    public (string Token, DateTime ExpiraEn) GenerarToken(Usuario usuario)
    {
        var clave = _configuracion["Jwt:Clave"]
            ?? throw new InvalidOperationException("No se ha configurado Jwt:Clave.");
        var emisor = _configuracion["Jwt:Emisor"] ?? "HotelPmsApi";
        var audiencia = _configuracion["Jwt:Audiencia"] ?? "HotelPmsCliente";
        var expiracionHoras = int.TryParse(_configuracion["Jwt:ExpiracionHoras"], out var h) ? h : 12;

        var llave = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(clave));
        var credenciales = new SigningCredentials(llave, SecurityAlgorithms.HmacSha256);
        var expiraEn = DateTime.UtcNow.AddHours(expiracionHoras);

        var reclamos = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, usuario.UsuarioId.ToString()),
            new(ClaimTypes.Name, usuario.Username),
            new(ClaimTypes.Role, usuario.Rol),
            new("nombreCompleto", $"{usuario.Nombres} {usuario.Apellidos}".Trim()),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };

        var token = new JwtSecurityToken(
            issuer: emisor,
            audience: audiencia,
            claims: reclamos,
            expires: expiraEn,
            signingCredentials: credenciales
        );

        return (new JwtSecurityTokenHandler().WriteToken(token), expiraEn);
    }
}
