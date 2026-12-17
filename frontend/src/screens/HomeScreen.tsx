import {
  calculateLoggingStreak,
  formatDate,
  formatMoney,
  getActivePaydayCycle,
  getDueBillAlerts,
  getEffectiveTodayLimit,
  getFoodBudgetStatus,
  getLastMonthUnpaidSplits,
  getParticipantRemainingMinor,
  getPetrolSummary,
  parseSplitParticipants,
  todayIso,
} from '../domain/finance';
import type {
  Bill,
  DailyLimitOverride,
  ExpenseSplit,
  PaydayCycle,
  PetrolExpense,
  SpendEntry,
  UserSettings,
} from '../types/models';

interface Props {
  settings: UserSettings;
  cycles: PaydayCycle[];
  spends: SpendEntry[];
  bills: Bill[];
  overrides: DailyLimitOverride[];
  petrolExpenses: PetrolExpense[];
  expenseSplits: ExpenseSplit[];
  paydayDraftStep: number | null;
  onGoSpend: () => void;
  onGoFood: () => void;
  onGoPetrol: () => void;
  onGoSplit: () => void;
  onLogNoSpend: () => void;
  onStartPaydayWizard: () => void;
  onDiscardPaydayDraft: () => void;
  onGoBills: () => void;
}

export function HomeScreen({
  settings,
  cycles,
  spends,
  bills,
  overrides,
  petrolExpenses,
  expenseSplits,
  paydayDraftStep,
  onGoSpend,
  onGoFood,
  onGoPetrol,
  onGoSplit,
  onLogNoSpend,
  onStartPaydayWizard,
  onDiscardPaydayDraft,
  onGoBills,
}: Props) {
  const today = todayIso();
  const cycle = getActivePaydayCycle(cycles);
  const { effectiveMinor, yesterdayOverspendMinor, spentTodayMinor } =
    getEffectiveTodayLimit(today, cycle, spends, settings, overrides);
  const foodStatus = getFoodBudgetStatus(settings.foodBudgetMinor, cycle, spends, today);
  const petrolSummary = getPetrolSummary(petrolExpenses, cycle, today);
  const pendingSplitMinor = expenseSplits.reduce((sum, sp) => {
    const unpaid = parseSplitParticipants(sp.participantsJson).filter(
      (p) => !p.isSelf && getParticipantRemainingMinor(p) > 0,
    );
    return sum + unpaid.reduce((acc, p) => acc + getParticipantRemainingMinor(p), 0);
  }, 0);
  const lastMonthUnpaid = getLastMonthUnpaidSplits(expenseSplits, today);
  const lastMonthUnpaidMinor = lastMonthUnpaid.reduce((sum, item) => sum + item.remainingMinor, 0);

  const remainingToday = effectiveMinor - spentTodayMinor;
  const streak = calculateLoggingStreak(spends, today);
  const { dueToday, dueSoon } = getDueBillAlerts(bills, today);

  const hour = new Date().getHours();
  const showNightCheck = hour >= settings.nightCheckHour;
  const diff = effectiveMinor - spentTodayMinor;
  const hasLoggedToday = spends.some((s) => s.spendDate === today);

  const foodPct =
    foodStatus.allocatedMinor > 0
      ? Math.min(100, Math.round((foodStatus.spentMinor / foodStatus.allocatedMinor) * 100))
      : 0;

  return (
    <div className="stack-lg">
      {showNightCheck && (
        <div
          className={`banner ${diff >= 0 ? 'banner-good' : 'banner-bad'}`}
          role="status"
        >
          <span>
            <strong>Night check:</strong> Spent {formatMoney(spentTodayMinor, settings.currencySymbol)} of{' '}
            {formatMoney(effectiveMinor, settings.currencySymbol)} today.{' '}
            {diff >= 0
              ? `Under limit by ${formatMoney(diff, settings.currencySymbol)}.`
              : `Over limit by ${formatMoney(Math.abs(diff), settings.currencySymbol)}.`}
          </span>
        </div>
      )}

      {(dueToday.length > 0 || dueSoon.length > 0) && (
        <div className="banner banner-warn" role="status">
          <span>
            {dueToday.length > 0
              ? `${dueToday.length} bill due today`
              : `${dueSoon.length} bill due within 3 days`}
          </span>
          <button type="button" className="btn btn-nowrap" onClick={onGoBills}>
            View bills
          </button>
        </div>
      )}

      {lastMonthUnpaid.length > 0 && (
        <div className="banner banner-warn" role="status">
          <span>
            Last month&apos;s unpaid splits: {lastMonthUnpaid.length} pending (
            {formatMoney(lastMonthUnpaidMinor, settings.currencySymbol)})
          </span>
          <button type="button" className="btn btn-nowrap" onClick={onGoSplit}>
            Settle splits
          </button>
        </div>
      )}

      {/* Hero answer: What can I spend today? */}
      <section className="card card-hero" aria-labelledby="hero-heading">
        <div className="row">
          <div>
            <h2 id="hero-heading" className="kpi-label" style={{ margin: 0 }}>
              Left to spend today
            </h2>
            <div className="muted">Today&apos;s remaining daily budget</div>
          </div>
          <div className="btn-group">
            <span className={`badge ${remainingToday < 0 ? 'badge-bad' : 'badge-good'}`}>
              {remainingToday < 0 ? 'Over daily limit' : 'On track'}
            </span>
            <span className="badge badge-accent tabular-nums">{streak} day streak</span>
          </div>
        </div>

        <div
          className="big-number"
          style={{ color: remainingToday < 0 ? 'var(--error)' : 'var(--text)' }}
        >
          {formatMoney(remainingToday, settings.currencySymbol)}
        </div>

        <div className="muted tabular-nums">
          Spent {formatMoney(spentTodayMinor, settings.currencySymbol)} of{' '}
          {formatMoney(effectiveMinor, settings.currencySymbol)} today
          {yesterdayOverspendMinor > 0 &&
            ` (lowered by ${formatMoney(yesterdayOverspendMinor, settings.currencySymbol)} from yesterday)`}
        </div>

        <div className="btn-group">
          <button type="button" className="btn btn-primary btn-block-mobile" onClick={onGoSpend}>
            + Log Spend
          </button>
          {!hasLoggedToday && (
            <button type="button" className="btn btn-block-mobile" onClick={onLogNoSpend}>
              Mark No Spend Today
            </button>
          )}
        </div>
      </section>

      {/* 4-column KPI Strip */}
      <section aria-label="Budget summary metrics" className="kpi-grid">
        <article className="kpi-card">
          <div className="row">
            <span className="kpi-label">Food Budget</span>
            <span
              className={`badge ${
                foodStatus.allocatedMinor === 0
                  ? 'badge-warn'
                  : foodStatus.remainingMinor < 0
                    ? 'badge-bad'
                    : 'badge-good'
              }`}
            >
              {foodStatus.allocatedMinor === 0
                ? 'Not set'
                : foodStatus.remainingMinor < 0
                  ? 'Over budget'
                  : 'On track'}
            </span>
          </div>
          <div className="kpi-value">
            {formatMoney(foodStatus.remainingMinor, settings.currencySymbol)}
          </div>
          <div className="kpi-meta tabular-nums">
            Spent {formatMoney(foodStatus.spentMinor, settings.currencySymbol)} of{' '}
            {formatMoney(foodStatus.allocatedMinor, settings.currencySymbol)}
          </div>
          <div
            className="progress-track"
            role="progressbar"
            aria-valuenow={foodPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Food budget used"
          >
            <div
              className={`progress-fill ${
                foodStatus.remainingMinor < 0
                  ? 'progress-fill--bad'
                  : foodPct >= 80
                    ? 'progress-fill--warn'
                    : 'progress-fill--good'
              }`}
              style={{ width: `${foodPct}%` }}
            />
          </div>
        </article>

        <article className="kpi-card">
          <div className="row">
            <span className="kpi-label">Petrol Expense</span>
            <span className="badge">{petrolSummary.fillUpsCount} fill-ups</span>
          </div>
          <div className="kpi-value">
            {formatMoney(petrolSummary.totalSpentMinor, settings.currencySymbol)}
          </div>
          <div className="kpi-meta tabular-nums">
            {petrolSummary.avgPricePerLiterMinor !== null
              ? `Avg ${formatMoney(petrolSummary.avgPricePerLiterMinor, settings.currencySymbol)}/L`
              : petrolSummary.periodLabel}
          </div>
        </article>

        <article className="kpi-card">
          <div className="row">
            <span className="kpi-label">Google Split</span>
            <span className={`badge ${pendingSplitMinor > 0 ? 'badge-warn' : 'badge-good'}`}>
              {pendingSplitMinor > 0 ? 'Pending' : 'Settled'}
            </span>
          </div>
          <div className="kpi-value">
            {formatMoney(pendingSplitMinor, settings.currencySymbol)}
          </div>
          <div className="kpi-meta">
            {pendingSplitMinor > 0 ? 'Waiting to be collected' : 'All shared splits settled'}
          </div>
        </article>

        <article className="kpi-card">
          <div className="row">
            <span className="kpi-label">Upcoming Bills</span>
            <span className={`badge ${dueToday.length > 0 ? 'badge-bad' : dueSoon.length > 0 ? 'badge-warn' : 'badge-good'}`}>
              {dueToday.length > 0
                ? `${dueToday.length} due today`
                : dueSoon.length > 0
                  ? `${dueSoon.length} due soon`
                  : 'All clear'}
            </span>
          </div>
          <div className="kpi-value tabular-nums">{bills.filter((b) => !b.isPaid).length}</div>
          <div className="kpi-meta">Unpaid active bills</div>
        </article>
      </section>

      {/* Secondary Panels */}
      <div className="dashboard-split">
        {cycle ? (
          <section className="card">
            <div className="row">
              <div>
                <h2 className="h3">Payday Plan</h2>
                <div className="muted">
                  Cycle started {formatDate(cycle.paydayDate, settings.dateFormat)}
                </div>
              </div>
              <span className="badge badge-secondary tabular-nums">
                {formatMoney(cycle.salaryMinor, settings.currencySymbol)}
              </span>
            </div>

            <div className="stack-tight">
              <div className="list-item list-item-row">
                <span>Needs ({cycle.needsPercent}%)</span>
                <strong className="tabular-nums">
                  {formatMoney(cycle.needsAmountMinor, settings.currencySymbol)}
                </strong>
              </div>
              <div className="list-item list-item-row">
                <span>Wants ({cycle.wantsPercent}%)</span>
                <strong className="tabular-nums">
                  {formatMoney(cycle.wantsAmountMinor, settings.currencySymbol)}
                </strong>
              </div>
              <div className="list-item list-item-row">
                <span>Savings ({cycle.savingsPercent}%)</span>
                <strong className="tabular-nums">
                  {formatMoney(cycle.savingsAmountMinor, settings.currencySymbol)}
                </strong>
              </div>
            </div>

            {paydayDraftStep !== null ? (
              <div className="subcard">
                <div className="muted">Update in progress (Step {paydayDraftStep} of 5)</div>
                <div className="btn-group">
                  <button type="button" className="btn btn-primary" onClick={onStartPaydayWizard}>
                    Resume Payday Plan
                  </button>
                  <button type="button" className="btn" onClick={onDiscardPaydayDraft}>
                    Discard Draft
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <button type="button" className="btn" onClick={onStartPaydayWizard}>
                  Update Payday Plan
                </button>
              </div>
            )}
          </section>
        ) : (
          <section className="card">
            <h2 className="h3">
              {paydayDraftStep !== null ? 'Resume your Payday Plan' : 'Set up your Payday Plan'}
            </h2>
            <p className="muted" style={{ margin: 0 }}>
              {paydayDraftStep !== null
                ? `In progress at Step ${paydayDraftStep} of 5. Your entered values are saved.`
                : 'Enter your salary to split it into Needs, Wants, and Savings.'}
            </p>
            <div className="btn-group">
              <button type="button" className="btn btn-primary" onClick={onStartPaydayWizard}>
                {paydayDraftStep !== null ? 'Resume Payday Plan' : 'Start 5-Minute Payday Plan'}
              </button>
              {paydayDraftStep !== null && (
                <button type="button" className="btn" onClick={onDiscardPaydayDraft}>
                  Discard Draft
                </button>
              )}
            </div>
          </section>
        )}

        <section className="card">
          <h2 className="h3">Quick Trackers</h2>
          <p className="muted" style={{ margin: 0 }}>
            Jump straight to specialized budgets, fuel logs, or shared expense splits.
          </p>
          <div className="stack-tight">
            <div className="list-item list-item-row">
              <div className="list-item-main">
                <strong>Food Budget &amp; Bills</strong>
                <span className="muted">{foodStatus.periodLabel}</span>
              </div>
              <button type="button" className="btn btn-nowrap" onClick={onGoFood}>
                Open Food
              </button>
            </div>
            <div className="list-item list-item-row">
              <div className="list-item-main">
                <strong>Petrol Tracker</strong>
                <span className="muted">
                  {petrolSummary.estimatedMileageKmPerL !== null
                    ? `${petrolSummary.estimatedMileageKmPerL} km/L avg`
                    : 'Track liters & mileage'}
                </span>
              </div>
              <button type="button" className="btn btn-nowrap" onClick={onGoPetrol}>
                Open Petrol
              </button>
            </div>
            <div className="list-item list-item-row">
              <div className="list-item-main">
                <strong>Google Split</strong>
                <span className="muted">Split bills &amp; track UPI settlements</span>
              </div>
              <button type="button" className="btn btn-nowrap" onClick={onGoSplit}>
                Open Split
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
