namespace AiFinancePlanner.Api.Data;

/// <summary>
/// Single-user app preferences and default budget split settings.
/// All money amounts are stored as integer minor units (paise/cents).
/// </summary>
public sealed class UserSettings
{
    public Guid Id { get; set; }
    public string CurrencyCode { get; set; } = "INR";
    public string CurrencySymbol { get; set; } = "₹";
    public string DateFormat { get; set; } = "DD/MM/YYYY";
    public int NeedsPercent { get; set; } = 50;
    public int WantsPercent { get; set; } = 30;
    public int SavingsPercent { get; set; } = 20;
    public long? BaseDailyLimitMinor { get; set; }
    public long? WeekendDailyLimitMinor { get; set; }
    public int NightCheckHour { get; set; } = 21;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Represents one payday cycle with its salary and 50/30/20 (or custom) split.
/// </summary>
public sealed class PaydayCycle
{
    public Guid Id { get; set; }
    public DateOnly PaydayDate { get; set; }
    public long SalaryMinor { get; set; }
    public int NeedsPercent { get; set; } = 50;
    public int WantsPercent { get; set; } = 30;
    public int SavingsPercent { get; set; } = 20;
    public long NeedsAmountMinor { get; set; }
    public long WantsAmountMinor { get; set; }
    public long SavingsAmountMinor { get; set; }
    public bool WizardCompleted { get; set; }
    public bool WizardSkipped { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public bool IsDeleted { get; set; }
}

/// <summary>
/// Individual spend entry or an explicit "no spend" day marker.
/// </summary>
public sealed class SpendEntry
{
    public Guid Id { get; set; }
    public Guid? PaydayCycleId { get; set; }
    public long AmountMinor { get; set; }
    public string Bucket { get; set; } = "Wants"; // Needs | Wants
    public string Category { get; set; } = "Food";
    public string? Note { get; set; }
    public DateOnly SpendDate { get; set; }
    public bool IsNoSpend { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public bool IsDeleted { get; set; }
}

/// <summary>
/// Recurring or one-off bill. Marking paid deducts from Needs first.
/// </summary>
public sealed class Bill
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = "Rent"; // Rent | EMI | Recharge | Other
    public long AmountMinor { get; set; }
    public DateOnly DueDate { get; set; }
    public string Repeat { get; set; } = "Monthly"; // None | Monthly | Weekly
    public bool IsPaid { get; set; }
    public DateOnly? PaidDate { get; set; }
    public Guid? PaydayCycleId { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public bool IsDeleted { get; set; }
}

/// <summary>
/// Long-term saving goal linked to the 20% savings share.
/// </summary>
public sealed class SavingGoal
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public long TargetAmountMinor { get; set; }
    public long SavedAmountMinor { get; set; }
    public DateOnly TargetDate { get; set; }
    public bool LinkedToSavingsShare { get; set; } = true;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public bool IsDeleted { get; set; }
}

/// <summary>
/// Manual daily limit override for a specific date (e.g. special days).
/// </summary>
public sealed class DailyLimitOverride
{
    public Guid Id { get; set; }
    public DateOnly Date { get; set; }
    public long LimitMinor { get; set; }
    public string? Reason { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public bool IsDeleted { get; set; }
}
