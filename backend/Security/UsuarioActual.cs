using System.Security.Claims;

namespace HotelPms.Api.Security;

public static class ExtensionesUsuarioActual
{
    public static int ObtenerUsuarioId(this ClaimsPrincipal principal)
    {
        var valor = principal.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(valor, out var id) ? id : 0;
    }

    public static string ObtenerUsername(this ClaimsPrincipal principal)
        => principal.FindFirstValue(ClaimTypes.Name) ?? string.Empty;

    public static string ObtenerRol(this ClaimsPrincipal principal)
        => principal.FindFirstValue(ClaimTypes.Role) ?? string.Empty;
}
