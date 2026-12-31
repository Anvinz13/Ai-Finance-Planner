using System.Net;
using System.Text.Json;
using AiFinancePlanner.Api.Data;
using Microsoft.EntityFrameworkCore;
using WebPush;

namespace AiFinancePlanner.Api.Services;

public sealed class WebPushService(
    IServiceScopeFactory scopeFactory,
    ILogger<WebPushService> logger)
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public async Task<PushVapidConfig> GetOrCreateVapidConfigAsync(CancellationToken ct)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var existing = await db.PushVapidConfigs.FirstOrDefaultAsync(ct);
        if (existing is not null &&
            !string.IsNullOrWhiteSpace(existing.PublicKey) &&
            !string.IsNullOrWhiteSpace(existing.PrivateKey))
        {
            return existing;
        }

        var keys = VapidHelper.GenerateVapidKeys();
        var created = new PushVapidConfig
        {
            Id = Guid.NewGuid(),
            Subject = "mailto:notifications@aifinanceplanner.local",
            PublicKey = keys.PublicKey,
            PrivateKey = keys.PrivateKey,
            CreatedAtUtc = DateTime.UtcNow
        };
        db.PushVapidConfigs.Add(created);
        await db.SaveChangesAsync(ct);
        return created;
    }

    public async Task<bool> SendNotificationAsync(
        PushSubscriptionRecord sub,
        string title,
        string body,
        string url,
        string tag,
        CancellationToken ct)
    {
        var vapid = await GetOrCreateVapidConfigAsync(ct);
        var client = new WebPushClient();
        var pushSub = new PushSubscription(sub.Endpoint, sub.P256dh, sub.Auth);
        var vapidDetails = new VapidDetails(vapid.Subject, vapid.PublicKey, vapid.PrivateKey);

        var payload = JsonSerializer.Serialize(new
        {
            title,
            body,
            url,
            tag
        }, JsonOpts);

        try
        {
            await client.SendNotificationAsync(pushSub, payload, vapidDetails, ct);
            return true;
        }
        catch (WebPushException ex) when (ex.StatusCode is HttpStatusCode.Gone or HttpStatusCode.NotFound)
        {
            logger.LogInformation("Deactivating expired push subscription {Endpoint}", sub.Endpoint);
            using var scope = scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var entity = await db.PushSubscriptions.FirstOrDefaultAsync(p => p.Id == sub.Id, ct);
            if (entity is not null)
            {
                entity.IsActive = false;
                entity.UpdatedAtUtc = DateTime.UtcNow;
                await db.SaveChangesAsync(ct);
            }
            return false;
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Failed to send Web Push notification to {Endpoint}", sub.Endpoint);
            return false;
        }
    }

    public async Task<int> CheckAndNotifyDueBillsAsync(CancellationToken ct)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var today = DateOnly.FromDateTime(DateTime.Now);
        var todayIso = today.ToString("yyyy-MM-dd");

        var subscriptions = await db.PushSubscriptions
            .Where(s => s.IsActive && s.IsMobile && s.LastNotifiedDate != todayIso)
            .ToListAsync(ct);

        if (subscriptions.Count == 0) return 0;

        var unpaidBills = await db.Bills.AsNoTracking()
            .Where(b => !b.IsDeleted && !b.IsPaid)
            .OrderBy(b => b.DueDate)
            .ToListAsync(ct);

        if (unpaidBills.Count == 0) return 0;

        var settings = await db.Settings.AsNoTracking().FirstOrDefaultAsync(ct);
        var currencySymbol = settings?.CurrencySymbol ?? "₹";

        var sentCount = 0;

        foreach (var sub in subscriptions)
        {
            var maxDays = Math.Clamp(sub.DaysBeforeDue, 0, 7);
            var matching = unpaidBills
                .Where(b =>
                {
                    var daysUntil = b.DueDate.DayNumber - today.DayNumber;
                    return daysUntil >= -1 && daysUntil <= maxDays;
                })
                .ToList();

            if (matching.Count == 0) continue;

            var (title, body) = FormatDueBillsMessage(matching, today, currencySymbol);
            var ok = await SendNotificationAsync(
                sub,
                title,
                body,
                "/?screen=bills",
                $"due-bills-{todayIso}",
                ct);

            if (ok)
            {
                sub.LastNotifiedDate = todayIso;
                sub.UpdatedAtUtc = DateTime.UtcNow;
                sentCount++;
            }
        }

        if (sentCount > 0)
        {
            await db.SaveChangesAsync(ct);
        }

        return sentCount;
    }

    private static (string Title, string Body) FormatDueBillsMessage(
        List<Bill> bills,
        DateOnly today,
        string currencySymbol)
    {
        if (bills.Count == 1)
        {
            var b = bills[0];
            var daysUntil = b.DueDate.DayNumber - today.DayNumber;
            var when = daysUntil < 0
                ? "Overdue"
                : daysUntil == 0
                    ? "Due Today"
                    : daysUntil == 1
                        ? "Due Tomorrow"
                        : $"Due in {daysUntil} days";
            var amount = (b.AmountMinor / 100m).ToString("0.##");
            return ($"{when}: {b.Name}", $"{currencySymbol}{amount} · Due {b.DueDate:yyyy-MM-dd}");
        }

        var totalMinor = bills.Sum(b => b.AmountMinor);
        var totalStr = (totalMinor / 100m).ToString("0.##");
        var names = string.Join(", ", bills.Take(3).Select(b => b.Name));
        var extra = bills.Count > 3 ? $" +{bills.Count - 3} more" : string.Empty;
        return ($"{bills.Count} Bills Due Soon", $"{names}{extra} · Total {currencySymbol}{totalStr}");
    }
}
