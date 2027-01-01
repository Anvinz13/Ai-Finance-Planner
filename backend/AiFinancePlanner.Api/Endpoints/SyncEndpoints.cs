using AiFinancePlanner.Api.Data;
using AiFinancePlanner.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AiFinancePlanner.Api.Endpoints;

public static class SyncEndpoints
{
    public static void MapSyncEndpoints(this WebApplication app)
    {
        app.MapGet("/api/health", () => Results.Ok(new { status = "ok", utc = DateTime.UtcNow }));

        app.MapGet("/api/sync", async (DateTime? since, AppDbContext db, CancellationToken ct) =>
        {
            var cutoff = since ?? DateTime.MinValue;

            var settings = await db.Settings.AsNoTracking().FirstOrDefaultAsync(ct);
            var paydays = await db.PaydayCycles.AsNoTracking()
                .Where(x => x.UpdatedAtUtc > cutoff).ToListAsync(ct);
            var spends = await db.SpendEntries.AsNoTracking()
                .Where(x => x.UpdatedAtUtc > cutoff).ToListAsync(ct);
            var bills = await db.Bills.AsNoTracking()
                .Where(x => x.UpdatedAtUtc > cutoff).ToListAsync(ct);
            var goals = await db.SavingGoals.AsNoTracking()
                .Where(x => x.UpdatedAtUtc > cutoff).ToListAsync(ct);
            var overrides = await db.DailyLimitOverrides.AsNoTracking()
                .Where(x => x.UpdatedAtUtc > cutoff).ToListAsync(ct);
            var foodMenuItems = await db.FoodMenuItems.AsNoTracking()
                .Where(x => x.UpdatedAtUtc > cutoff).ToListAsync(ct);
            var foodBills = await db.FoodBills.AsNoTracking()
                .Where(x => x.UpdatedAtUtc > cutoff).ToListAsync(ct);
            var petrolExpenses = await db.PetrolExpenses.AsNoTracking()
                .Where(x => x.UpdatedAtUtc > cutoff).ToListAsync(ct);
            var expenseSplits = await db.ExpenseSplits.AsNoTracking()
                .Where(x => x.UpdatedAtUtc > cutoff).ToListAsync(ct);
            var spendTemplates = await db.SpendTemplates.AsNoTracking()
                .Where(x => x.UpdatedAtUtc > cutoff).ToListAsync(ct);
            var wishlistItems = await db.WishlistItems.AsNoTracking()
                .Where(x => x.UpdatedAtUtc > cutoff).ToListAsync(ct);
            var vehicleCareRecords = await db.VehicleCareRecords.AsNoTracking()
                .Where(x => x.UpdatedAtUtc > cutoff).ToListAsync(ct);
            var moneyAdditions = await db.MoneyAdditions.AsNoTracking()
                .Where(x => x.UpdatedAtUtc > cutoff).ToListAsync(ct);

            return Results.Ok(new SyncPayload(
                settings,
                paydays,
                spends,
                bills,
                goals,
                overrides,
                DateTime.UtcNow,
                foodMenuItems,
                foodBills,
                petrolExpenses,
                expenseSplits,
                spendTemplates,
                wishlistItems,
                vehicleCareRecords,
                moneyAdditions));
        });

        app.MapPost("/api/sync", async (SyncPayload incoming, AppDbContext db, CancellationToken ct) =>
        {
            if (incoming.Settings is not null)
            {
                var existing = await db.Settings.FindAsync([incoming.Settings.Id], ct);
                if (existing is null)
                {
                    db.Settings.Add(incoming.Settings);
                }
                else if (incoming.Settings.UpdatedAtUtc >= existing.UpdatedAtUtc)
                {
                    db.Entry(existing).CurrentValues.SetValues(incoming.Settings);
                }
            }

            await UpsertByTimestampAsync(db, db.PaydayCycles, incoming.PaydayCycles, x => x.Id, x => x.UpdatedAtUtc, ct);
            await UpsertByTimestampAsync(db, db.SpendEntries, incoming.SpendEntries, x => x.Id, x => x.UpdatedAtUtc, ct);
            await UpsertByTimestampAsync(db, db.Bills, incoming.Bills, x => x.Id, x => x.UpdatedAtUtc, ct);
            await UpsertByTimestampAsync(db, db.SavingGoals, incoming.SavingGoals, x => x.Id, x => x.UpdatedAtUtc, ct);
            await UpsertByTimestampAsync(db, db.DailyLimitOverrides, incoming.DailyLimitOverrides, x => x.Id, x => x.UpdatedAtUtc, ct);
            await UpsertByTimestampAsync(db, db.FoodMenuItems, incoming.FoodMenuItems ?? [], x => x.Id, x => x.UpdatedAtUtc, ct);
            await UpsertByTimestampAsync(db, db.FoodBills, incoming.FoodBills ?? [], x => x.Id, x => x.UpdatedAtUtc, ct);
            await UpsertByTimestampAsync(db, db.PetrolExpenses, incoming.PetrolExpenses ?? [], x => x.Id, x => x.UpdatedAtUtc, ct);
            await UpsertByTimestampAsync(db, db.ExpenseSplits, incoming.ExpenseSplits ?? [], x => x.Id, x => x.UpdatedAtUtc, ct);
            await UpsertByTimestampAsync(db, db.SpendTemplates, incoming.SpendTemplates ?? [], x => x.Id, x => x.UpdatedAtUtc, ct);
            await UpsertByTimestampAsync(db, db.WishlistItems, incoming.WishlistItems ?? [], x => x.Id, x => x.UpdatedAtUtc, ct);
            await UpsertByTimestampAsync(db, db.VehicleCareRecords, incoming.VehicleCareRecords ?? [], x => x.Id, x => x.UpdatedAtUtc, ct);
            await UpsertByTimestampAsync(db, db.MoneyAdditions, incoming.MoneyAdditions ?? [], x => x.Id, x => x.UpdatedAtUtc, ct);

            await db.SaveChangesAsync(ct);

            return Results.Ok(new { syncedAtUtc = DateTime.UtcNow });
        });
    }

    private static async Task UpsertByTimestampAsync<T>(
        AppDbContext db,
        DbSet<T> set,
        List<T> items,
        Func<T, Guid> getId,
        Func<T, DateTime> getUpdated,
        CancellationToken ct) where T : class
    {
        if (items.Count == 0) return;

        var ids = items.Select(getId).ToHashSet();
        var existingMap = (await set.ToListAsync(ct))
            .Where(e => ids.Contains(getId(e)))
            .ToDictionary(getId);

        foreach (var item in items)
        {
            var id = getId(item);
            if (!existingMap.TryGetValue(id, out var existing))
            {
                set.Add(item);
            }
            else if (getUpdated(item) >= getUpdated(existing))
            {
                db.Entry(existing).CurrentValues.SetValues(item);
            }
        }
    }
}
