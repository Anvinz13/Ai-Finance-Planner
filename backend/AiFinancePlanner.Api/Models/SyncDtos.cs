using AiFinancePlanner.Api.Data;

namespace AiFinancePlanner.Api.Models;

public sealed record SyncPayload(
    UserSettings? Settings,
    List<PaydayCycle> PaydayCycles,
    List<SpendEntry> SpendEntries,
    List<Bill> Bills,
    List<SavingGoal> SavingGoals,
    List<DailyLimitOverride> DailyLimitOverrides,
    DateTime ServerTimestampUtc,
    List<FoodMenuItem>? FoodMenuItems = null,
    List<FoodBill>? FoodBills = null,
    List<PetrolExpense>? PetrolExpenses = null,
    List<ExpenseSplit>? ExpenseSplits = null,
    List<SpendTemplate>? SpendTemplates = null,
    List<WishlistItem>? WishlistItems = null,
    List<VehicleCareRecord>? VehicleCareRecords = null,
    List<MoneyAddition>? MoneyAdditions = null);
