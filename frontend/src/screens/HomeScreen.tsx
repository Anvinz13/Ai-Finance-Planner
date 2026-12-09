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

  return (
    <>
      {showNightCheck && (
        <div
          className={`banner ${diff >= 0 ? 'banner-good' : 'banner-bad'}`}
          role="status"
        >
          Night check: Spent {formatMoney(spentTodayMinor, settings.currencySymbol)} of{' '}
          {formatMoney(effectiveMinor, settings.currencySymbol)} today.{' '}
          {diff >= 0
            ? `Under by ${formatMoney(diff, settings.currencySymbol)}.`
            : `Over by ${formatMoney(Math.abs(diff), settings.currencySymbol)}.`}
        </div>
      )}

      {(dueToday.length > 0 || dueSoon.length > 0) && (
        <div className="banner banner-warn row">
          <span>
            {dueToday.length > 0
              ? `${dueToday.length} bill due today`
              : `${dueSoon.length} bill due within 3 days`}
          </span>
          <button type="button" className="btn btn-sm" onClick={onGoBills}>
            View bills
          </button>
        </div>
      )}

      {lastMonthUnpaid.length > 0 && (
        <div className="banner banner-warn row">
          <span>
            Last month&apos;s unpaid splits: {lastMonthUnpaid.length} pending (
            {formatMoney(lastMonthUnpaidMinor, settings.currencySymbol)})
          </span>
          <button type="button" className="btn btn-sm" onClick={onGoSplit}>
            Settle
          </button>
        </div>
      )}

      <section className="card card-hero">
        <div className="row">
          <span className="muted">Left to spend today</span>
          <span className="badge badge-good">{streak} day streak</span>
        </div>

        <div
          className="big-number"
          style={{ color: remainingToday < 0 ? 'var(--bad)' : 'var(--text)' }}
        >
          {formatMoney(remainingToday, settings.currencySymbol)}
        </div>

        <div className="muted">
          Spent {formatMoney(spentTodayMinor, settings.currencySymbol)} of{' '}
          {formatMoney(effectiveMinor, settings.currencySymbol)} today
          {yesterdayOverspendMinor > 0 &&
            ` (lowered by ${formatMoney(yesterdayOverspendMinor, settings.currencySymbol)} from yesterday)`}
        </div>

        <button className="btn btn-primary" onClick={onGoSpend}>
          + Log Spend
        </button>

        {!hasLoggedToday && (
          <button className="btn" onClick={onLogNoSpend}>
            Mark No Spend Today
          </button>
        )}
      </section>

      {cycle ? (
        <section className="card">
          <div className="row">
            <strong>Payday Plan</strong>
            <span className="muted">
              {formatDate(cycle.paydayDate, settings.dateFormat)}
            </span>
          </div>
          <div className="row">
            <span>Needs ({cycle.needsPercent}%)</span>
            <strong>{formatMoney(cycle.needsAmountMinor, settings.currencySymbol)}</strong>
          </div>
          <div className="row">
            <span>Wants ({cycle.wantsPercent}%)</span>
            <strong>{formatMoney(cycle.wantsAmountMinor, settings.currencySymbol)}</strong>
          </div>
          <div className="row">
            <span>Savings ({cycle.savingsPercent}%)</span>
            <strong>{formatMoney(cycle.savingsAmountMinor, settings.currencySymbol)}</strong>
          </div>
          {paydayDraftStep !== null ? (
            <>
              <div className="muted">Update in progress (Step {paydayDraftStep} of 5)</div>
              <div className="row">
                <button type="button" className="btn btn-sm btn-primary" onClick={onStartPaydayWizard}>
                  Resume Payday Plan
                </button>
                <button type="button" className="btn btn-sm" onClick={onDiscardPaydayDraft}>
                  Discard Draft
                </button>
              </div>
            </>
          ) : (
            <button type="button" className="btn btn-sm" onClick={onStartPaydayWizard}>
              Update Payday Plan
            </button>
          )}
        </section>
      ) : (
        <section className="card">
          <strong>
            {paydayDraftStep !== null ? 'Resume your Payday Plan' : 'Set up your Payday Plan'}
          </strong>
          <p className="muted" style={{ margin: 0 }}>
            {paydayDraftStep !== null
              ? `In progress at Step ${paydayDraftStep} of 5. Your entered values are saved.`
              : 'Enter your salary to split it into Needs, Wants, and Savings.'}
          </p>
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={onStartPaydayWizard}>
              {paydayDraftStep !== null ? 'Resume Payday Plan' : 'Start 5-Minute Payday Plan'}
            </button>
            {paydayDraftStep !== null && (
              <button type="button" className="btn btn-sm" onClick={onDiscardPaydayDraft}>
                Discard
              </button>
            )}
          </div>
        </section>
      )}

      <section className="card">
        <div className="row">
          <div>
            <strong>Food Budget</strong>
            <div className="muted">{foodStatus.periodLabel}</div>
          </div>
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
                : `${formatMoney(foodStatus.remainingMinor, settings.currencySymbol)} left`}
          </span>
        </div>
        <div className="row">
          <span>Allocated</span>
          <strong>{formatMoney(foodStatus.allocatedMinor, settings.currencySymbol)}</strong>
        </div>
        <div className="row">
          <span>Spent on Food</span>
          <strong>{formatMoney(foodStatus.spentMinor, settings.currencySymbol)}</strong>
        </div>
        <div className="progress-track">
          <div
            className="progress-fill"
            style={{
              width: `${
                foodStatus.allocatedMinor > 0
                  ? Math.min(100, Math.round((foodStatus.spentMinor / foodStatus.allocatedMinor) * 100))
                  : 0
              }%`,
              background: foodStatus.remainingMinor < 0 ? 'var(--bad)' : 'var(--good)',
            }}
          />
        </div>
        <button type="button" className="btn btn-primary" onClick={onGoFood}>
          Food Budget &amp; Generate Bill
        </button>
      </section>

      <section className="card">
        <strong>Petrol &amp; Google Split</strong>
        <div className="row">
          <div>
            <div>Petrol ({petrolSummary.periodLabel})</div>
            <div className="muted">
              {petrolSummary.fillUpsCount} fill-ups
              {petrolSummary.totalLiters > 0 ? ` · ${petrolSummary.totalLiters} L` : ''}
            </div>
          </div>
          <strong>{formatMoney(petrolSummary.totalSpentMinor, settings.currencySymbol)}</strong>
        </div>
        <div className="row">
          <div>
            <div>Google Split</div>
            <div className="muted">Pending to collect</div>
          </div>
          <strong>{formatMoney(pendingSplitMinor, settings.currencySymbol)}</strong>
        </div>
        <div className="row">
          <button type="button" className="btn btn-sm" style={{ flex: 1 }} onClick={onGoPetrol}>
            Petrol Expense
          </button>
          <button type="button" className="btn btn-sm" style={{ flex: 1 }} onClick={onGoSplit}>
            Google Split
          </button>
        </div>
      </section>
    </>
  );
}
