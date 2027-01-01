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
    public long FoodBudgetMinor { get; set; }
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
    public string Kind { get; set; } = "Bill"; // Bill | Need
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

/// <summary>
/// Selectable food item with price for quick food bill generation.
/// </summary>
public sealed class FoodMenuItem
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = "Meals";
    public long PriceMinor { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public bool IsDeleted { get; set; }
}

/// <summary>
/// Generated food bill whose total automatically deducts from the allocated food budget.
/// </summary>
public sealed class FoodBill
{
    public Guid Id { get; set; }
    public string BillNumber { get; set; } = string.Empty;
    public string ItemsJson { get; set; } = "[]";
    public long TotalAmountMinor { get; set; }
    public string Bucket { get; set; } = "Needs";
    public DateOnly BillDate { get; set; }
    public string? Note { get; set; }
    public Guid? SpendEntryId { get; set; }
    public Guid? PaydayCycleId { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public bool IsDeleted { get; set; }
}

/// <summary>
/// Petrol / fuel expense with optional volume, unit price, and odometer tracking.
/// </summary>
public sealed class PetrolExpense
{
    public Guid Id { get; set; }
    public Guid? SpendEntryId { get; set; }
    public long AmountMinor { get; set; }
    public double? Liters { get; set; }
    public long? PricePerLiterMinor { get; set; }
    public double? OdometerKm { get; set; }
    public string? StationName { get; set; }
    public string? VehicleName { get; set; }
    public DateOnly ExpenseDate { get; set; }
    public string? Note { get; set; }
    public Guid? PaydayCycleId { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public bool IsDeleted { get; set; }
}

/// <summary>
/// Shared expense split via Google Split (Google Pay / UPI split tracker).
/// </summary>
public sealed class ExpenseSplit
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public long TotalAmountMinor { get; set; }
    public string SplitMode { get; set; } = "Equal"; // Equal | Custom
    public string PaidBy { get; set; } = "You";
    public string ParticipantsJson { get; set; } = "[]";
    public string SourceType { get; set; } = "Manual"; // Manual | FoodBill | Spend | Bill | Petrol
    public Guid? SourceId { get; set; }
    public string Bucket { get; set; } = "Wants"; // Needs | Wants
    public string? Note { get; set; }
    public DateOnly SplitDate { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public bool IsDeleted { get; set; }
}

/// <summary>
/// Reusable 1-tap quick-add spend template.
/// </summary>
public sealed class SpendTemplate
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public long AmountMinor { get; set; }
    public string Bucket { get; set; } = "Wants"; // Needs | Wants
    public string Category { get; set; } = "Food";
    public string? Note { get; set; }
    public int UsageCount { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public bool IsDeleted { get; set; }
}

/// <summary>
/// Device Web Push subscription for mobile bill due-date alerts.
/// </summary>
public sealed class PushSubscriptionRecord
{
    public Guid Id { get; set; }
    public string Endpoint { get; set; } = string.Empty;
    public string P256dh { get; set; } = string.Empty;
    public string Auth { get; set; } = string.Empty;
    public string DeviceLabel { get; set; } = "Phone";
    public bool IsMobile { get; set; } = true;
    public int DaysBeforeDue { get; set; } = 1;
    public string? LastNotifiedDate { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Persisted VAPID keypair for Web Push.
/// </summary>
public sealed class PushVapidConfig
{
    public Guid Id { get; set; }
    public string Subject { get; set; } = "mailto:notifications@aifinanceplanner.local";
    public string PublicKey { get; set; } = string.Empty;
    public string PrivateKey { get; set; } = string.Empty;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Planned purchase item in the Shopping Wishlist.
/// </summary>
public sealed class WishlistItem
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = "Shopping";
    public long EstimatedPriceMinor { get; set; }
    public string Bucket { get; set; } = "Wants"; // Needs | Wants
    public string Priority { get; set; } = "Medium"; // High | Medium | Low
    public string? StoreOrLink { get; set; }
    public string? Note { get; set; }
    public bool IsPurchased { get; set; }
    public DateOnly? PurchasedDate { get; set; }
    public Guid? SpendEntryId { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public bool IsDeleted { get; set; }
}

/// <summary>
/// Vehicle maintenance, service, insurance, or PUC record linked to optional spend tracking.
/// </summary>
public sealed class VehicleCareRecord
{
    public Guid Id { get; set; }
    public Guid? SpendEntryId { get; set; }
    public string VehicleName { get; set; } = string.Empty;
    public string ServiceType { get; set; } = "Service / Oil Change";
    public long AmountMinor { get; set; }
    public double? OdometerKm { get; set; }
    public DateOnly ServiceDate { get; set; }
    public DateOnly? NextDueDate { get; set; }
    public double? NextDueOdometerKm { get; set; }
    public string? Note { get; set; }
    public Guid? PaydayCycleId { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public bool IsDeleted { get; set; }
}

/// <summary>
/// Additional money received (e.g., lent money returned, gift, family/friend, refund) — not salary.
/// </summary>
public sealed class MoneyAddition
{
    public Guid Id { get; set; }
    public Guid? PaydayCycleId { get; set; }
    public long AmountMinor { get; set; }
    public string Source { get; set; } = "Lent Returned";
    public string? FromPerson { get; set; }
    public string Bucket { get; set; } = "Wants"; // Needs | Wants | Savings
    public DateOnly ReceivedDate { get; set; }
    public string? Note { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public bool IsDeleted { get; set; }
}
