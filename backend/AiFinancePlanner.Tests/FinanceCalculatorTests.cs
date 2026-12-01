using AiFinancePlanner.Api.Domain;

namespace AiFinancePlanner.Tests;

public sealed class FinanceCalculatorTests
{
    [Fact]
    public void CalculatePaydaySplit_Default503020_SplitsExactAmount()
    {
        var result = FinanceCalculator.CalculatePaydaySplit(100_000_00, 50, 30, 20);

        Assert.Equal(50_000_00, result.NeedsAmountMinor);
        Assert.Equal(30_000_00, result.WantsAmountMinor);
        Assert.Equal(20_000_00, result.SavingsAmountMinor);
    }

    [Fact]
    public void CalculatePaydaySplit_OddPaise_PreservesTotalWithZeroLoss()
    {
        var result = FinanceCalculator.CalculatePaydaySplit(100_01, 50, 30, 20);

        Assert.Equal(100_01, result.NeedsAmountMinor + result.WantsAmountMinor + result.SavingsAmountMinor);
    }

    [Fact]
    public void CalculatePaydaySplit_InvalidSum_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() =>
            FinanceCalculator.CalculatePaydaySplit(50_000_00, 50, 30, 10));
    }

    [Fact]
    public void CalculateDynamicDailyLimit_DividesRemainingByDaysLeft()
    {
        var limit = FinanceCalculator.CalculateDynamicDailyLimit(30_000, 10);

        Assert.Equal(3_000, limit);
    }

    [Fact]
    public void CalculateDynamicDailyLimit_ZeroOrNegativeRemaining_ReturnsZero()
    {
        Assert.Equal(0, FinanceCalculator.CalculateDynamicDailyLimit(-500, 5));
        Assert.Equal(0, FinanceCalculator.CalculateDynamicDailyLimit(5000, 0));
    }

    [Fact]
    public void ApplyYesterdayOverspend_ReducesTodaysLimit()
    {
        var effective = FinanceCalculator.ApplyYesterdayOverspend(
            plannedTodayLimitMinor: 70_00,
            yesterdaySpentMinor: 95_00,
            yesterdayLimitMinor: 70_00);

        Assert.Equal(45_00, effective);
    }

    [Fact]
    public void ApplyYesterdayOverspend_LargeOverspend_ClampsAtZero()
    {
        var effective = FinanceCalculator.ApplyYesterdayOverspend(
            plannedTodayLimitMinor: 70_00,
            yesterdaySpentMinor: 200_00,
            yesterdayLimitMinor: 70_00);

        Assert.Equal(0, effective);
    }

    [Fact]
    public void ApplyYesterdayOverspend_UnderBudgetYesterday_KeepsPlannedLimit()
    {
        var effective = FinanceCalculator.ApplyYesterdayOverspend(
            plannedTodayLimitMinor: 70_00,
            yesterdaySpentMinor: 50_00,
            yesterdayLimitMinor: 70_00);

        Assert.Equal(70_00, effective);
    }

    [Fact]
    public void CalculateLoggingStreak_ConsecutiveDaysIncludingToday_ReturnsCount()
    {
        var today = new DateOnly(2026, 12, 1);
        var dates = new[]
        {
            today,
            today.AddDays(-1),
            today.AddDays(-2),
            today.AddDays(-4), // gap at -3
        };

        Assert.Equal(3, FinanceCalculator.CalculateLoggingStreak(dates, today));
    }

    [Fact]
    public void CalculateLoggingStreak_NotLoggedTodayYet_ContinuesFromYesterday()
    {
        var today = new DateOnly(2026, 12, 1);
        var dates = new[]
        {
            today.AddDays(-1),
            today.AddDays(-2),
        };

        Assert.Equal(2, FinanceCalculator.CalculateLoggingStreak(dates, today));
    }

    [Fact]
    public void CalculateLoggingStreak_MissedYesterdayAndToday_ResetsToZero()
    {
        var today = new DateOnly(2026, 12, 1);
        var dates = new[] { today.AddDays(-2), today.AddDays(-3) };

        Assert.Equal(0, FinanceCalculator.CalculateLoggingStreak(dates, today));
    }

    [Fact]
    public void GetNextBillDueDate_AdvancesMonthlyAndWeekly()
    {
        var due = new DateOnly(2026, 1, 31);

        Assert.Equal(new DateOnly(2026, 2, 28), FinanceCalculator.GetNextBillDueDate(due, "Monthly"));
        Assert.Equal(new DateOnly(2026, 2, 7), FinanceCalculator.GetNextBillDueDate(due, "Weekly"));
    }
}
