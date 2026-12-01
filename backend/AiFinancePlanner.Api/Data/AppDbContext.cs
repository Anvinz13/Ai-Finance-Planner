using Microsoft.EntityFrameworkCore;

namespace AiFinancePlanner.Api.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<UserSettings> Settings => Set<UserSettings>();
    public DbSet<PaydayCycle> PaydayCycles => Set<PaydayCycle>();
    public DbSet<SpendEntry> SpendEntries => Set<SpendEntry>();
    public DbSet<Bill> Bills => Set<Bill>();
    public DbSet<SavingGoal> SavingGoals => Set<SavingGoal>();
    public DbSet<DailyLimitOverride> DailyLimitOverrides => Set<DailyLimitOverride>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<PaydayCycle>()
            .HasIndex(p => new { p.PaydayDate, p.UpdatedAtUtc });

        modelBuilder.Entity<SpendEntry>()
            .HasIndex(s => new { s.SpendDate, s.UpdatedAtUtc });

        modelBuilder.Entity<Bill>()
            .HasIndex(b => new { b.DueDate, b.UpdatedAtUtc });

        modelBuilder.Entity<SavingGoal>()
            .HasIndex(g => g.UpdatedAtUtc);

        modelBuilder.Entity<DailyLimitOverride>()
            .HasIndex(d => d.Date);
    }
}
