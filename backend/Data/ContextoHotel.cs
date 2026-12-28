using HotelPms.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HotelPms.Api.Data;

public class ContextoHotel : DbContext
{
    public ContextoHotel(DbContextOptions<ContextoHotel> opciones) : base(opciones) { }

    public DbSet<Usuario> Usuarios => Set<Usuario>();
    public DbSet<AuditoriaLog> AuditoriaLogs => Set<AuditoriaLog>();
    public DbSet<TipoHabitacion> TiposHabitacion => Set<TipoHabitacion>();
    public DbSet<Habitacion> Habitaciones => Set<Habitacion>();
    public DbSet<Tarifa> Tarifas => Set<Tarifa>();
    public DbSet<Huesped> Huespedes => Set<Huesped>();
    public DbSet<Reserva> Reservas => Set<Reserva>();
    public DbSet<ReservaHabitacion> ReservaHabitaciones => Set<ReservaHabitacion>();
    public DbSet<EstadiaAcompanante> EstadiaAcompanantes => Set<EstadiaAcompanante>();
    public DbSet<TurnoCaja> TurnosCaja => Set<TurnoCaja>();
    public DbSet<MovimientoCajaChica> MovimientosCajaChica => Set<MovimientoCajaChica>();
    public DbSet<Producto> Productos => Set<Producto>();
    public DbSet<Folio> Folios => Set<Folio>();
    public DbSet<FolioCargo> FolioCargos => Set<FolioCargo>();
    public DbSet<KardexInventario> KardexInventario => Set<KardexInventario>();
    public DbSet<Comprobante> Comprobantes => Set<Comprobante>();
    public DbSet<Pago> Pagos => Set<Pago>();
    public DbSet<IncidenciaMantenimiento> IncidenciasMantenimiento => Set<IncidenciaMantenimiento>();
    public DbSet<BitacoraTurno> BitacoraTurnos => Set<BitacoraTurno>();
    public DbSet<ObjetoPerdido> ObjetosPerdidos => Set<ObjetoPerdido>();
    public DbSet<ConfiguracionHotel> ConfiguracionesHotel => Set<ConfiguracionHotel>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Usuario>().HasIndex(u => u.Username).IsUnique();
        modelBuilder.Entity<TipoHabitacion>().HasIndex(t => t.Nombre).IsUnique();
        modelBuilder.Entity<Habitacion>().HasIndex(h => h.Numero).IsUnique();
        modelBuilder.Entity<Huesped>().HasIndex(h => new { h.TipoDocumento, h.NumeroDocumento }).IsUnique();
        modelBuilder.Entity<Reserva>().HasIndex(r => r.CodigoReserva).IsUnique();
        modelBuilder.Entity<Comprobante>().HasIndex(c => new { c.TipoComprobante, c.Serie, c.Numero }).IsUnique();

        if (Database.IsSqlServer())
        {
            modelBuilder.Entity<Folio>()
                .Property(f => f.SaldoPendiente)
                .HasComputedColumnSql("([TotalCargos] - [TotalPagos])", stored: true);

            modelBuilder.Entity<FolioCargo>()
                .Property(c => c.Subtotal)
                .HasComputedColumnSql("(([Cantidad] * [PrecioUnitario]) - [Descuento])", stored: true);

            modelBuilder.Entity<Pago>()
                .Property(p => p.MontoMonedaBase)
                .HasComputedColumnSql("(ROUND([MontoOriginal] * [TipoCambio], 2))", stored: true);
        }

        foreach (var relacion in modelBuilder.Model.GetEntityTypes().SelectMany(e => e.GetForeignKeys()))
        {
            relacion.DeleteBehavior = DeleteBehavior.Restrict;
        }
    }

    public override int SaveChanges()
    {
        ActualizarColumnasCalculadasEnMemoria();
        return base.SaveChanges();
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        ActualizarColumnasCalculadasEnMemoria();
        return base.SaveChangesAsync(cancellationToken);
    }

    private void ActualizarColumnasCalculadasEnMemoria()
    {
        if (Database.IsSqlServer())
            return;

        foreach (var entrada in ChangeTracker.Entries<Folio>()
            .Where(e => e.State is EntityState.Added or EntityState.Modified))
        {
            entrada.Entity.SaldoPendiente = Math.Round(entrada.Entity.TotalCargos - entrada.Entity.TotalPagos, 2);
        }

        foreach (var entrada in ChangeTracker.Entries<FolioCargo>()
            .Where(e => e.State is EntityState.Added or EntityState.Modified))
        {
            entrada.Entity.Subtotal = Math.Round((entrada.Entity.Cantidad * entrada.Entity.PrecioUnitario) - entrada.Entity.Descuento, 2);
        }

        foreach (var entrada in ChangeTracker.Entries<Pago>()
            .Where(e => e.State is EntityState.Added or EntityState.Modified))
        {
            entrada.Entity.MontoMonedaBase = Math.Round(entrada.Entity.MontoOriginal * entrada.Entity.TipoCambio, 2);
        }
    }
}
