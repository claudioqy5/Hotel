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
[Route("api/autenticacion")]
public class AutenticacionControlador : ControllerBase
{
    private readonly ContextoHotel _contexto;
    private readonly ServicioToken _servicioToken;

    public AutenticacionControlador(ContextoHotel contexto, ServicioToken servicioToken)
    {
        _contexto = contexto;
        _servicioToken = servicioToken;
    }

    [HttpPost("ingresar")]
    [AllowAnonymous]
    public async Task<ActionResult<RespuestaIngreso>> Ingresar([FromBody] SolicitudIngreso solicitud)
    {
        var usuario = await _contexto.Usuarios
            .FirstOrDefaultAsync(u => u.Username == solicitud.Username.Trim());

        if (usuario == null || !HasheadorContrasena.Verificar(solicitud.Contrasena, usuario.PasswordHash))
            return Unauthorized(new { mensaje = "Usuario o contraseña incorrectos." });

        if (!usuario.Activo)
            return Unauthorized(new { mensaje = "La cuenta de usuario se encuentra desactivada." });

        var (token, expira) = _servicioToken.GenerarToken(usuario);
        var resumen = new UsuarioResumenDto(
            usuario.UsuarioId,
            usuario.Nombres,
            usuario.Apellidos,
            usuario.Username,
            usuario.Email,
            usuario.Rol,
            usuario.Activo,
            usuario.FechaCreacion
        );

        return Ok(new RespuestaIngreso(token, expira, resumen));
    }

    [HttpGet("perfil")]
    [Authorize]
    public async Task<ActionResult<UsuarioResumenDto>> ObtenerPerfil()
    {
        var usuarioId = User.ObtenerUsuarioId();
        var usuario = await _contexto.Usuarios.FirstOrDefaultAsync(u => u.UsuarioId == usuarioId);
        if (usuario == null)
            return NotFound(new { mensaje = "Usuario no encontrado." });

        return Ok(new UsuarioResumenDto(
            usuario.UsuarioId,
            usuario.Nombres,
            usuario.Apellidos,
            usuario.Username,
            usuario.Email,
            usuario.Rol,
            usuario.Activo,
            usuario.FechaCreacion
        ));
    }
}

[ApiController]
[Route("api/usuarios")]
[Authorize(Roles = "ADMINISTRADOR")]
public class UsuariosControlador : ControllerBase
{
    private readonly ContextoHotel _contexto;
    private readonly ServicioAuditoria _auditoria;

    public UsuariosControlador(ContextoHotel contexto, ServicioAuditoria auditoria)
    {
        _contexto = contexto;
        _auditoria = auditoria;
    }

    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] string? rol = null)
    {
        var consulta = _contexto.Usuarios.AsQueryable();
        if (!string.IsNullOrWhiteSpace(rol))
            consulta = consulta.Where(u => u.Rol == rol);

        var lista = await consulta
            .OrderBy(u => u.Nombres)
            .Select(u => new UsuarioResumenDto(
                u.UsuarioId, u.Nombres, u.Apellidos, u.Username, u.Email, u.Rol, u.Activo, u.FechaCreacion))
            .ToListAsync();

        return Ok(lista);
    }

    [HttpGet("tecnicos")]
    [Authorize(Roles = "ADMINISTRADOR,RECEPCIONISTA,MANTENIMIENTO,HOUSEKEEPING")]
    public async Task<IActionResult> ListarTecnicos()
    {
        var lista = await _contexto.Usuarios
            .Where(u => u.Activo && (u.Rol == "MANTENIMIENTO" || u.Rol == "ADMINISTRADOR"))
            .OrderBy(u => u.Nombres)
            .Select(u => new { u.UsuarioId, Nombre = u.Nombres + " " + u.Apellidos, u.Rol })
            .ToListAsync();

        return Ok(lista);
    }

    [HttpPost]
    public async Task<IActionResult> Crear([FromBody] SolicitudCrearUsuario solicitud)
    {
        var rolesValidos = new[] { "ADMINISTRADOR", "RECEPCIONISTA", "HOUSEKEEPING", "MANTENIMIENTO" };
        if (!rolesValidos.Contains(solicitud.Rol))
            return BadRequest(new { mensaje = "Rol inválido." });

        var username = solicitud.Username.Trim().ToLowerInvariant();
        if (await _contexto.Usuarios.AnyAsync(u => u.Username == username))
            return BadRequest(new { mensaje = "El nombre de usuario ya existe." });

        var usuario = new Usuario
        {
            Nombres = solicitud.Nombres.Trim(),
            Apellidos = solicitud.Apellidos.Trim(),
            Username = username,
            PasswordHash = HasheadorContrasena.GenerarHash(solicitud.Contrasena),
            Email = solicitud.Email?.Trim(),
            Rol = solicitud.Rol,
            Activo = true,
            FechaCreacion = DateTime.Now
        };

        _contexto.Usuarios.Add(usuario);
        await _contexto.SaveChangesAsync();

        await _auditoria.RegistrarAsync(
            User.ObtenerUsuarioId(),
            "Usuarios",
            usuario.UsuarioId.ToString(),
            "INSERT",
            $"Creación de usuario '{usuario.Username}' con rol {usuario.Rol}");

        return CreatedAtAction(nameof(Listar), new { id = usuario.UsuarioId }, new UsuarioResumenDto(
            usuario.UsuarioId, usuario.Nombres, usuario.Apellidos, usuario.Username, usuario.Email, usuario.Rol, usuario.Activo, usuario.FechaCreacion));
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Actualizar(int id, [FromBody] SolicitudActualizarUsuario solicitud)
    {
        var usuario = await _contexto.Usuarios.FirstOrDefaultAsync(u => u.UsuarioId == id);
        if (usuario == null)
            return NotFound(new { mensaje = "Usuario no encontrado." });

        var rolesValidos = new[] { "ADMINISTRADOR", "RECEPCIONISTA", "HOUSEKEEPING", "MANTENIMIENTO" };
        if (!rolesValidos.Contains(solicitud.Rol))
            return BadRequest(new { mensaje = "Rol inválido." });

        if (usuario.UsuarioId == User.ObtenerUsuarioId() && !solicitud.Activo)
            return BadRequest(new { mensaje = "No puede desactivar su propia cuenta." });

        var estadoAnterior = $"Rol={usuario.Rol}, Activo={usuario.Activo}";
        usuario.Nombres = solicitud.Nombres.Trim();
        usuario.Apellidos = solicitud.Apellidos.Trim();
        usuario.Email = solicitud.Email?.Trim();
        usuario.Rol = solicitud.Rol;
        usuario.Activo = solicitud.Activo;

        await _contexto.SaveChangesAsync();

        await _auditoria.RegistrarAsync(
            User.ObtenerUsuarioId(),
            "Usuarios",
            usuario.UsuarioId.ToString(),
            "UPDATE",
            $"Actualización usuario '{usuario.Username}': ({estadoAnterior}) -> (Rol={usuario.Rol}, Activo={usuario.Activo})");

        return Ok(new UsuarioResumenDto(
            usuario.UsuarioId, usuario.Nombres, usuario.Apellidos, usuario.Username, usuario.Email, usuario.Rol, usuario.Activo, usuario.FechaCreacion));
    }

    [HttpPatch("{id:int}/contrasena")]
    public async Task<IActionResult> CambiarContrasena(int id, [FromBody] SolicitudCambiarContrasena solicitud)
    {
        var usuario = await _contexto.Usuarios.FirstOrDefaultAsync(u => u.UsuarioId == id);
        if (usuario == null)
            return NotFound(new { mensaje = "Usuario no encontrado." });

        usuario.PasswordHash = HasheadorContrasena.GenerarHash(solicitud.NuevaContrasena);
        await _contexto.SaveChangesAsync();

        await _auditoria.RegistrarAsync(
            User.ObtenerUsuarioId(),
            "Usuarios",
            usuario.UsuarioId.ToString(),
            "UPDATE",
            $"Restablecimiento de contraseña para '{usuario.Username}'");

        return Ok(new { mensaje = "Contraseña actualizada correctamente." });
    }
}

[ApiController]
[Route("api/auditoria")]
[Authorize(Roles = "ADMINISTRADOR")]
public class AuditoriaControlador : ControllerBase
{
    private readonly ContextoHotel _contexto;

    public AuditoriaControlador(ContextoHotel contexto)
    {
        _contexto = contexto;
    }

    [HttpGet]
    public async Task<IActionResult> Listar(
        [FromQuery] string? tabla = null,
        [FromQuery] string? accion = null,
        [FromQuery] int? usuarioId = null,
        [FromQuery] DateTime? fechaInicio = null,
        [FromQuery] DateTime? fechaFin = null,
        [FromQuery] int limite = 150)
    {
        var consulta = _contexto.AuditoriaLogs
            .Include(a => a.Usuario)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(tabla))
            consulta = consulta.Where(a => a.TablaAfectada == tabla);
        if (!string.IsNullOrWhiteSpace(accion))
            consulta = consulta.Where(a => a.Accion == accion);
        if (usuarioId.HasValue)
            consulta = consulta.Where(a => a.UsuarioId == usuarioId.Value);
        if (fechaInicio.HasValue)
            consulta = consulta.Where(a => a.FechaHora >= fechaInicio.Value.Date);
        if (fechaFin.HasValue)
            consulta = consulta.Where(a => a.FechaHora < fechaFin.Value.Date.AddDays(1));

        var logs = await consulta
            .OrderByDescending(a => a.FechaHora)
            .Take(Math.Clamp(limite, 1, 500))
            .Select(a => new
            {
                a.LogId,
                a.UsuarioId,
                Usuario = a.Usuario != null ? $"{a.Usuario.Nombres} {a.Usuario.Apellidos} ({a.Usuario.Username})" : "",
                a.TablaAfectada,
                a.RegistroId,
                a.Accion,
                a.Detalle,
                a.FechaHora
            })
            .ToListAsync();

        return Ok(logs);
    }
}
