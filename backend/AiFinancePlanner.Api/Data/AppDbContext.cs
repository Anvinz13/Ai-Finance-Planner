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
    public DbSet<FoodMenuItem> FoodMenuItems => Set<FoodMenuItem>();
    public DbSet<FoodBill> FoodBills => Set<FoodBill>();
    public DbSet<PetrolExpense> PetrolExpenses => Set<PetrolExpense>();
    public DbSet<ExpenseSplit> ExpenseSplits => Set<ExpenseSplit>();
    public DbSet<SpendTemplate> SpendTemplates => Set<SpendTemplate>();
    public DbSet<WishlistItem> WishlistItems => Set<WishlistItem>();
    public DbSet<VehicleCareRecord> VehicleCareRecords => Set<VehicleCareRecord>();
    public DbSet<MoneyAddition> MoneyAdditions => Set<MoneyAddition>();
    public DbSet<PushSubscriptionRecord> PushSubscriptions => Set<PushSubscriptionRecord>();
    public DbSet<PushVapidConfig> PushVapidConfigs => Set<PushVapidConfig>();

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

        modelBuilder.Entity<FoodMenuItem>()
            .HasIndex(f => f.UpdatedAtUtc);

        modelBuilder.Entity<FoodBill>()
            .HasIndex(fb => new { fb.BillDate, fb.UpdatedAtUtc });

        modelBuilder.Entity<PetrolExpense>()
            .HasIndex(p => new { p.ExpenseDate, p.UpdatedAtUtc });

        modelBuilder.Entity<ExpenseSplit>()
            .HasIndex(s => new { s.SplitDate, s.UpdatedAtUtc });

        modelBuilder.Entity<SpendTemplate>()
            .HasIndex(t => t.UpdatedAtUtc);

        modelBuilder.Entity<WishlistItem>()
            .HasIndex(w => w.UpdatedAtUtc);

        modelBuilder.Entity<VehicleCareRecord>()
            .HasIndex(v => new { v.ServiceDate, v.UpdatedAtUtc });

        modelBuilder.Entity<MoneyAddition>()
            .HasIndex(m => new { m.ReceivedDate, m.UpdatedAtUtc });

        modelBuilder.Entity<PushSubscriptionRecord>()
            .HasIndex(p => p.Endpoint)
            .IsUnique();
    }
}
