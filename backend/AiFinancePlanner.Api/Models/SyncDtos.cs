using AiFinancePlanner.Api.Data;

namespace AiFinancePlanner.Api.Models;

public sealed record SyncPayload(
    UserSettings? Settings,
    List<PaydayCycle> PaydayCycles,
    List<SpendEntry> SpendEntries,
    List<Bill> Bills,
    List<SavingGoal> SavingGoals,
    List<DailyLimitOverride> DailyLimitOverrides,
    DateTime ServerTimestampUtc);
