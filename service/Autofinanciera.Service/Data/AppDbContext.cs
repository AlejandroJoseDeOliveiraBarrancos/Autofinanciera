using Autofinanciera.Service.Domain;
using Microsoft.EntityFrameworkCore;

namespace Autofinanciera.Service.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Pqrs> Pqrs => Set<Pqrs>();
    public DbSet<PqrsHistory> PqrsHistory => Set<PqrsHistory>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>().HasData(new User { Id = 1, NationalId = "1234567890", Name = "Test User" });

        modelBuilder.Entity<Pqrs>(e =>
        {
            e.HasIndex(p => p.Radicado).IsUnique();
            // Indexes backing the list filters/sorts (effective once on a relational provider).
            e.HasIndex(p => new { p.Cedula, p.Radicada });
            e.HasIndex(p => p.Credito);
            e.HasIndex(p => new { p.Status, p.Vence });
            e.HasIndex(p => new { p.Tipo, p.Radicada });
            e.HasIndex(p => p.Radicada);
            e.Property(p => p.Radicado).HasMaxLength(32).IsRequired();
            e.Property(p => p.Descripcion).HasMaxLength(Domain.Pqrs.DescriptionMaxLength).IsRequired();
            e.Property(p => p.Cedula).HasMaxLength(10).IsRequired();
            e.Property(p => p.Credito).HasMaxLength(20).IsRequired();
            e.Property(p => p.Tipo).HasConversion<string>();
            e.Property(p => p.Status).HasConversion<string>();
            e.HasMany(p => p.History).WithOne().HasForeignKey(h => h.PqrsId);
            e.Navigation(p => p.History).HasField("_history").UsePropertyAccessMode(PropertyAccessMode.Field);
        });

        modelBuilder.Entity<PqrsHistory>(e =>
        {
            e.Property(h => h.FromStatus).HasConversion<string>();
            e.Property(h => h.ToStatus).HasConversion<string>();
        });
    }
}
