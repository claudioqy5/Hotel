using System.Text;
using System.Text.Json.Serialization;
using HotelPms.Api.Data;
using HotelPms.Api.Security;
using HotelPms.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var constructor = WebApplication.CreateBuilder(args);

var cadenaConexion = constructor.Configuration.GetConnectionString("ConexionHotel")
    ?? throw new InvalidOperationException("No se ha configurado ConnectionStrings:ConexionHotel.");

constructor.Services.AddDbContext<ContextoHotel>(opciones =>
{
    opciones.UseSqlServer(cadenaConexion, sql =>
        sql.EnableRetryOnFailure(maxRetryCount: 5, maxRetryDelay: TimeSpan.FromSeconds(10), errorNumbersToAdd: null));
});

constructor.Services.AddScoped<ServicioToken>();
constructor.Services.AddScoped<ServicioAuditoria>();
constructor.Services.AddScoped<ServicioCaja>();
constructor.Services.AddScoped<ServicioFolios>();
constructor.Services.AddScoped<ServicioInventario>();
constructor.Services.AddScoped<ServicioReservas>();
constructor.Services.AddScoped<ServicioReportes>();

var claveJwt = constructor.Configuration["Jwt:Clave"]
    ?? "ClaveSecretaSuperSeguraHotelPms2026ParaProduccionVps!";
var emisorJwt = constructor.Configuration["Jwt:Emisor"] ?? "HotelPmsApi";
var audienciaJwt = constructor.Configuration["Jwt:Audiencia"] ?? "HotelPmsCliente";

constructor.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(opciones =>
    {
        opciones.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = emisorJwt,
            ValidAudience = audienciaJwt,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(claveJwt))
        };
    });

constructor.Services.AddAuthorization();

constructor.Services.AddCors(opciones =>
{
    opciones.AddPolicy("PoliticaCorsHotel", politica =>
    {
        politica.AllowAnyOrigin()
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

constructor.Services.AddControllers()
    .AddJsonOptions(opciones =>
    {
        opciones.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
    });

var aplicacion = constructor.Build();

aplicacion.Use(async (contextoHttp, siguiente) =>
{
    try
    {
        await siguiente();
    }
    catch (ExcepcionNegocio ex)
    {
        contextoHttp.Response.StatusCode = ex.CodigoEstado;
        contextoHttp.Response.ContentType = "application/json";
        await contextoHttp.Response.WriteAsJsonAsync(new { mensaje = ex.Message });
    }
    catch (Exception ex)
    {
        var registrador = contextoHttp.RequestServices.GetRequiredService<ILogger<Program>>();
        registrador.LogError(ex, "Error no controlado en la API de HotelPMS.");
        contextoHttp.Response.StatusCode = 500;
        contextoHttp.Response.ContentType = "application/json";
        await contextoHttp.Response.WriteAsJsonAsync(new { mensaje = "Ocurrió un error interno en el servidor." });
    }
});

aplicacion.UseCors("PoliticaCorsHotel");
aplicacion.UseAuthentication();
aplicacion.UseAuthorization();

aplicacion.MapGet("/api/salud", () => Results.Ok(new { estado = "activo", fecha = DateTime.Now }));
aplicacion.MapControllers();

// Inicialización de usuario administrador si la tabla Usuarios está vacía
using (var alcance = aplicacion.Services.CreateScope())
{
    var contexto = alcance.ServiceProvider.GetRequiredService<ContextoHotel>();
    var registrador = alcance.ServiceProvider.GetRequiredService<ILogger<Program>>();

    for (var intento = 1; intento <= 10; intento++)
    {
        try
        {
            await SemillaDatos.InicializarAsync(contexto);
            break;
        }
        catch (Exception ex) when (intento < 10)
        {
            registrador.LogWarning(ex, "Esperando disponibilidad de SQL Server (intento {Intento}/10)...", intento);
            await Task.Delay(3000);
        }
    }
}

aplicacion.Run();

public partial class Program { }
