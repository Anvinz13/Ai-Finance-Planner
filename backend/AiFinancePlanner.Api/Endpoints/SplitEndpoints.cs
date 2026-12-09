using System.Text.Json;
using AiFinancePlanner.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace AiFinancePlanner.Api.Endpoints;

public static class SplitEndpoints
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public sealed record SplitParticipantDto(
        string Id,
        string Name,
        string? UpiId,
        long ShareMinor,
        bool IsPaid,
        bool IsSelf,
        long? PaidMinor = null,
        string? PaidDate = null);

    public sealed record SettleSplitRequest(
        string ParticipantId,
        long AmountMinor,
        string? Bucket,
        string? Note);

    public static void MapSplitEndpoints(this WebApplication app)
    {
        app.MapGet("/api/splits/last-month", async (AppDbContext db, CancellationToken ct) =>
        {
            var today = DateOnly.FromDateTime(DateTime.UtcNow);
            var firstOfThisMonth = new DateOnly(today.Year, today.Month, 1);
            var firstOfLastMonth = firstOfThisMonth.AddMonths(-1);

            var splits = await db.ExpenseSplits.AsNoTracking()
                .Where(s => !s.IsDeleted && s.SplitDate >= firstOfLastMonth && s.SplitDate < firstOfThisMonth)
                .OrderByDescending(s => s.SplitDate)
                .ToListAsync(ct);

            var unpaid = splits.Where(s =>
            {
                var participants = ParseParticipants(s.ParticipantsJson);
                return participants.Any(p => !p.IsSelf && GetRemainingMinor(p) > 0);
            }).ToList();

            return Results.Ok(unpaid);
        });

        app.MapPost("/api/splits/{id:guid}/settle", async (
            Guid id,
            SettleSplitRequest req,
            AppDbContext db,
            CancellationToken ct) =>
        {
            if (req.AmountMinor <= 0)
            {
                return Results.BadRequest(new { error = "AmountMinor must be greater than 0." });
            }

            var split = await db.ExpenseSplits.FirstOrDefaultAsync(s => s.Id == id && !s.IsDeleted, ct);
            if (split is null)
            {
                return Results.NotFound(new { error = "Split not found." });
            }

            var participants = ParseParticipants(split.ParticipantsJson);
            var idx = participants.FindIndex(p => p.Id == req.ParticipantId && !p.IsSelf);
            if (idx < 0)
            {
                return Results.NotFound(new { error = "Participant not found." });
            }

            var target = participants[idx];
            var alreadyPaid = target.PaidMinor ?? (target.IsPaid ? target.ShareMinor : 0);
            var remaining = Math.Max(0, target.ShareMinor - alreadyPaid);
            if (remaining == 0)
            {
                return Results.BadRequest(new { error = "Participant is already settled." });
            }

            var appliedMinor = Math.Min(req.AmountMinor, remaining);
            var newPaidMinor = alreadyPaid + appliedMinor;
            var isNowPaid = newPaidMinor >= target.ShareMinor;
            var todayStr = DateOnly.FromDateTime(DateTime.UtcNow).ToString("yyyy-MM-dd");

            participants[idx] = target with
            {
                PaidMinor = newPaidMinor,
                IsPaid = isNowPaid,
                PaidDate = todayStr
            };

            var now = DateTime.UtcNow;
            split.ParticipantsJson = JsonSerializer.Serialize(participants, JsonOpts);
            split.UpdatedAtUtc = now;

            var bucket = req.Bucket is "Needs" or "Wants"
                ? req.Bucket
                : (split.Bucket is "Needs" or "Wants" ? split.Bucket : "Wants");

            var cycle = await db.PaydayCycles.AsNoTracking()
                .Where(c => !c.IsDeleted && c.PaydayDate <= split.SplitDate)
                .OrderByDescending(c => c.PaydayDate)
                .FirstOrDefaultAsync(ct);

            var noteParts = new List<string> { $"Split: {split.Title} ({target.Name})" };
            if (!string.IsNullOrWhiteSpace(req.Note ?? split.Note))
            {
                noteParts.Add((req.Note ?? split.Note)!.Trim());
            }

            // Use split.SplitDate so settling last month's split this month still counts against last month's total.
            var spend = new SpendEntry
            {
                Id = Guid.NewGuid(),
                PaydayCycleId = cycle?.Id,
                AmountMinor = appliedMinor,
                Bucket = bucket,
                Category = "Google Split",
                Note = string.Join(" — ", noteParts),
                SpendDate = split.SplitDate,
                IsNoSpend = false,
                CreatedAtUtc = now,
                UpdatedAtUtc = now,
                IsDeleted = false
            };

            db.SpendEntries.Add(spend);
            await db.SaveChangesAsync(ct);

            return Results.Ok(new { split, spendEntry = spend });
        });
    }

    private static List<SplitParticipantDto> ParseParticipants(string json)
    {
        try
        {
            return JsonSerializer.Deserialize<List<SplitParticipantDto>>(json, JsonOpts) ?? [];
        }
        catch
        {
            return [];
        }
    }

    private static long GetRemainingMinor(SplitParticipantDto p)
    {
        var paid = p.PaidMinor ?? (p.IsPaid ? p.ShareMinor : 0);
        return Math.Max(0, p.ShareMinor - paid);
    }
}
