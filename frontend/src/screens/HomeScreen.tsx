import {
  calculateLoggingStreak,
  formatDate,
  formatMoney,
  getActivePaydayCycle,
  getDueBillAlerts,
  getEffectiveTodayLimit,
  todayIso,
} from '../domain/finance';
import type {
  Bill,
  DailyLimitOverride,
  PaydayCycle,
  SpendEntry,
  UserSettings,
} from '../types/models';

interface Props {
  settings: UserSettings;
  cycles: PaydayCycle[];
  spends: SpendEntry[];
  bills: Bill[];
  overrides: DailyLimitOverride[];
  onGoSpend: () => void;
  onLogNoSpend: () => void;
  onStartPaydayWizard: () => void;
  onGoBills: () => void;
}

export function HomeScreen({
  settings,
  cycles,
  spends,
  bills,
  overrides,
  onGoSpend,
  onLogNoSpend,
  onStartPaydayWizard,
  onGoBills,
}: Props) {
  const today = todayIso();
  const cycle = getActivePaydayCycle(cycles);
  const { effectiveMinor, yesterdayOverspendMinor, spentTodayMinor } =
    getEffectiveTodayLimit(today, cycle, spends, settings, overrides);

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
          className={`banner ${diff >= 0 ? 'badge-good' : 'badge-bad'}`}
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
        <div className="banner badge-warn row">
          <span>
            {dueToday.length > 0
              ? `${dueToday.length} bill due today`
              : `${dueSoon.length} bill due within 3 days`}
          </span>
          <button className="btn btn-sm" onClick={onGoBills}>
            View bills
          </button>
        </div>
      )}

      <section className="card">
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
          <button className="btn btn-sm" onClick={onStartPaydayWizard}>
            Update Payday Plan
          </button>
        </section>
      ) : (
        <section className="card">
          <strong>Set up your Payday Plan</strong>
          <p className="muted" style={{ margin: 0 }}>
            Enter your salary to split it into Needs, Wants, and Savings.
          </p>
          <button className="btn btn-primary" onClick={onStartPaydayWizard}>
            Start 5-Minute Payday Plan
          </button>
        </section>
      )}
    </>
  );
}
