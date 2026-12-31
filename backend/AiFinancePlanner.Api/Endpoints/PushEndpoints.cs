using AiFinancePlanner.Api.Data;
using AiFinancePlanner.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace AiFinancePlanner.Api.Endpoints;

public static class PushEndpoints
{
    public sealed record SubscribePushRequest(
        string Endpoint,
        string P256dh,
        string Auth,
        string? DeviceLabel,
        bool IsMobile,
        int DaysBeforeDue = 1);

    public sealed record UnsubscribePushRequest(string Endpoint);

    public sealed record TestPushRequest(string? Endpoint);

    public static void MapPushEndpoints(this WebApplication app)
    {
        app.MapGet("/api/push/vapid-public-key", async (WebPushService pushService, CancellationToken ct) =>
        {
            var config = await pushService.GetOrCreateVapidConfigAsync(ct);
            return Results.Ok(new { publicKey = config.PublicKey });
        });

        app.MapPost("/api/push/subscribe", async (
            SubscribePushRequest req,
            AppDbContext db,
            CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(req.Endpoint) ||
                string.IsNullOrWhiteSpace(req.P256dh) ||
                string.IsNullOrWhiteSpace(req.Auth))
            {
                return Results.BadRequest(new { error = "Endpoint, p256dh, and auth are required." });
            }

            if (!req.IsMobile)
            {
                return Results.BadRequest(new { error = "Push notifications are enabled for mobile devices only." });
            }

            var now = DateTime.UtcNow;
            var days = Math.Clamp(req.DaysBeforeDue, 0, 7);
            var existing = await db.PushSubscriptions
                .FirstOrDefaultAsync(p => p.Endpoint == req.Endpoint, ct);

            if (existing is null)
            {
                existing = new PushSubscriptionRecord
                {
                    Id = Guid.NewGuid(),
                    Endpoint = req.Endpoint,
                    P256dh = req.P256dh,
                    Auth = req.Auth,
                    DeviceLabel = string.IsNullOrWhiteSpace(req.DeviceLabel) ? "Phone" : req.DeviceLabel.Trim(),
                    IsMobile = true,
                    DaysBeforeDue = days,
                    IsActive = true,
                    CreatedAtUtc = now,
                    UpdatedAtUtc = now
                };
                db.PushSubscriptions.Add(existing);
            }
            else
            {
                existing.P256dh = req.P256dh;
                existing.Auth = req.Auth;
                existing.DeviceLabel = string.IsNullOrWhiteSpace(req.DeviceLabel) ? existing.DeviceLabel : req.DeviceLabel.Trim();
                existing.IsMobile = true;
                existing.DaysBeforeDue = days;
                existing.IsActive = true;
                existing.UpdatedAtUtc = now;
            }

            await db.SaveChangesAsync(ct);
            return Results.Ok(new { subscribed = true, id = existing.Id, daysBeforeDue = existing.DaysBeforeDue });
        });

        app.MapPost("/api/push/unsubscribe", async (
            UnsubscribePushRequest req,
            AppDbContext db,
            CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(req.Endpoint))
            {
                return Results.BadRequest(new { error = "Endpoint is required." });
            }

            var existing = await db.PushSubscriptions
                .FirstOrDefaultAsync(p => p.Endpoint == req.Endpoint, ct);
            if (existing is not null)
            {
                existing.IsActive = false;
                existing.UpdatedAtUtc = DateTime.UtcNow;
                await db.SaveChangesAsync(ct);
            }

            return Results.Ok(new { unsubscribed = true });
        });

        app.MapPost("/api/push/test", async (
            TestPushRequest? req,
            AppDbContext db,
            WebPushService pushService,
            CancellationToken ct) =>
        {
            var query = db.PushSubscriptions.Where(s => s.IsActive && s.IsMobile);
            if (!string.IsNullOrWhiteSpace(req?.Endpoint))
            {
                query = query.Where(s => s.Endpoint == req.Endpoint);
            }

            var targets = await query.ToListAsync(ct);
            if (targets.Count == 0)
            {
                return Results.NotFound(new { error = "No active phone push subscription found." });
            }

            var sent = 0;
            foreach (var sub in targets)
            {
                var ok = await pushService.SendNotificationAsync(
                    sub,
                    "AI Finance Planner",
                    "Phone bill due-date alerts are active!",
                    "/?screen=bills",
                    "test-notification",
                    ct);
                if (ok) sent++;
            }

            return Results.Ok(new { sent });
        });

        app.MapPost("/api/push/check-due-bills", async (
            WebPushService pushService,
            CancellationToken ct) =>
        {
            var sent = await pushService.CheckAndNotifyDueBillsAsync(ct);
            return Results.Ok(new { sent });
        });
    }
}
