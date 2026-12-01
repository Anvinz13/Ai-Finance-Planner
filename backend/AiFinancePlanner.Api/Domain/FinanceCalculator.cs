namespace AiFinancePlanner.Api.Domain;

public sealed record PaydaySplitResult(
    long NeedsAmountMinor,
    long WantsAmountMinor,
    long SavingsAmountMinor);

/// <summary>
/// Pure financial calculations using integer minor units (paise/cents) only.
/// </summary>
public static class FinanceCalculator
{
    public static PaydaySplitResult CalculatePaydaySplit(
        long salaryMinor,
        int needsPercent,
        int wantsPercent,
        int savingsPercent)
    {
        if (salaryMinor < 0)
            throw new ArgumentOutOfRangeException(nameof(salaryMinor), "Salary cannot be negative.");

        if (needsPercent < 0 || wantsPercent < 0 || savingsPercent < 0)
            throw new ArgumentOutOfRangeException(nameof(needsPercent), "Percentages cannot be negative.");

        if (needsPercent + wantsPercent + savingsPercent != 100)
            throw new ArgumentException("Needs, Wants, and Savings percentages must sum to 100.");

        long needs = salaryMinor * needsPercent / 100;
        long wants = salaryMinor * wantsPercent / 100;
        // Assign remainder to savings so needs + wants + savings == salaryMinor exactly.
        long savings = salaryMinor - needs - wants;

        return new PaydaySplitResult(needs, wants, savings);
    }

    public static long CalculateDynamicDailyLimit(long remainingNeedsAndWantsMinor, int daysLeft)
    {
        if (remainingNeedsAndWantsMinor <= 0 || daysLeft <= 0)
            return 0;

        return remainingNeedsAndWantsMinor / daysLeft;
    }

    /// <summary>
    /// Overspending yesterday reduces today's limit by the overspent amount, clamped at 0.
    /// </summary>
    public static long ApplyYesterdayOverspend(
        long plannedTodayLimitMinor,
        long yesterdaySpentMinor,
        long yesterdayLimitMinor)
    {
        if (plannedTodayLimitMinor <= 0)
            return 0;

        long overspend = Math.Max(0, yesterdaySpentMinor - yesterdayLimitMinor);
        return Math.Max(0, plannedTodayLimitMinor - overspend);
    }

    /// <summary>
    /// Counts consecutive days with at least one logged spend or "no spend" entry,
    /// anchored at today (or yesterday if today has no log yet).
    /// </summary>
    public static int CalculateLoggingStreak(IEnumerable<DateOnly> loggedDates, DateOnly today)
    {
        var dateSet = loggedDates.ToHashSet();
        var cursor = dateSet.Contains(today) ? today : today.AddDays(-1);

        int streak = 0;
        while (dateSet.Contains(cursor))
        {
            streak++;
            cursor = cursor.AddDays(-1);
        }

        return streak;
    }

    public static DateOnly GetNextBillDueDate(DateOnly currentDueDate, string repeat) =>
        repeat switch
        {
            "Weekly" => currentDueDate.AddDays(7),
            "Monthly" => currentDueDate.AddMonths(1),
            _ => currentDueDate
        };
}
