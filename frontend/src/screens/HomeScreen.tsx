import { Card, EmptyState, Icon, PageHeader } from '../components/ui';
import {
  calculateLoggingStreak,
  formatDate,
  formatMoney,
  getActivePaydayCycle,
  getCycleRemainingNeedsAndWants,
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

  const todayPct =
    effectiveMinor > 0 ? Math.min(100, Math.round((spentTodayMinor / effectiveMinor) * 100)) : 0;
  const todayStatus =
    remainingToday < 0
      ? { label: 'Over limit', badge: 'badge-bad', fill: 'progress-fill--bad' }
      : todayPct >= 80
        ? { label: 'Close to limit', badge: 'badge-warn', fill: 'progress-fill--warn' }
        : { label: 'On track', badge: 'badge-good', fill: 'progress-fill--good' };

  const { needsSpentMinor, wantsSpentMinor, needsLeftMinor, wantsLeftMinor } =
    getCycleRemainingNeedsAndWants(cycle, spends);

  const needsPctUsed =
    cycle && cycle.needsAmountMinor > 0
      ? Math.min(100, Math.round((needsSpentMinor / cycle.needsAmountMinor) * 100))
      : 0;
  const wantsPctUsed =
    cycle && cycle.wantsAmountMinor > 0
      ? Math.min(100, Math.round((wantsSpentMinor / cycle.wantsAmountMinor) * 100))
      : 0;

  return (
    <>
      <PageHeader
        title="Today's Overview"
        subtitle="See how much you can safely spend today and how this month is tracking."
      />

      <div className="page-grid-2">
        {showNightCheck && (
          <div
            className={`banner page-span-all ${diff >= 0 ? 'badge-good' : 'badge-bad'}`}
            role="status"
          >
            <span>
              Night check: Spent {formatMoney(spentTodayMinor, settings.currencySymbol)} of{' '}
              {formatMoney(effectiveMinor, settings.currencySymbol)} today.{' '}
              {diff >= 0
                ? `Under by ${formatMoney(diff, settings.currencySymbol)}.`
                : `Over by ${formatMoney(Math.abs(diff), settings.currencySymbol)}.`}
            </span>
          </div>
        )}

        {(dueToday.length > 0 || dueSoon.length > 0) && (
          <div className="banner badge-warn page-span-all" role="status">
            <span>
              {dueToday.length > 0
                ? `${dueToday.length} ${dueToday.length === 1 ? 'bill is' : 'bills are'} due today`
                : `${dueSoon.length} ${dueSoon.length === 1 ? 'bill is' : 'bills are'} due within 3 days`}
            </span>
            <button type="button" className="btn btn-sm" onClick={onGoBills}>
              View Bills
            </button>
          </div>
        )}

        <Card
          title="Left to spend today"
          action={
            <div className="btn-group">
              <span className={`badge ${todayStatus.badge}`}>{todayStatus.label}</span>
              <span className="badge badge-neutral">{streak} day streak</span>
            </div>
          }
        >
          <div
            className="big-number"
            style={{ color: remainingToday < 0 ? 'var(--bad)' : 'var(--text)' }}
          >
            {formatMoney(remainingToday, settings.currencySymbol)}
          </div>

          <div className="stack-sm">
            <div className="progress-track" aria-hidden="true">
              <div
                className={`progress-fill ${todayStatus.fill}`}
                style={{ width: `${todayPct}%` }}
              />
            </div>
            <div className="muted tabular-nums">
              Spent {formatMoney(spentTodayMinor, settings.currencySymbol)} of{' '}
              {formatMoney(effectiveMinor, settings.currencySymbol)} daily limit
              {yesterdayOverspendMinor > 0 &&
                ` (lowered by ${formatMoney(yesterdayOverspendMinor, settings.currencySymbol)} from yesterday's overspend)`}
            </div>
          </div>

          <div className="stack-sm">
            <button type="button" className="btn btn-primary btn-full" onClick={onGoSpend}>
              <Icon name="plus" size={18} />
              <span>Log Spend</span>
            </button>

            {!hasLoggedToday && (
              <button type="button" className="btn btn-full" onClick={onLogNoSpend}>
                Mark No Spend Today
              </button>
            )}
          </div>
        </Card>

        {cycle ? (
          <Card
            title="Payday Plan"
            subtitle={`Started ${formatDate(cycle.paydayDate, settings.dateFormat)} · Salary ${formatMoney(cycle.salaryMinor, settings.currencySymbol)}`}
            action={
              <button type="button" className="btn btn-sm" onClick={onStartPaydayWizard}>
                Update Plan
              </button>
            }
          >
            <div className="stack-md">
              <div className="stack-sm">
                <div className="row">
                  <strong>Needs ({cycle.needsPercent}%)</strong>
                  <span className="muted tabular-nums">
                    {formatMoney(needsLeftMinor, settings.currencySymbol)} left of{' '}
                    {formatMoney(cycle.needsAmountMinor, settings.currencySymbol)}
                  </span>
                </div>
                <div className="progress-track" aria-hidden="true">
                  <div
                    className={`progress-fill ${needsPctUsed >= 90 ? 'progress-fill--warn' : ''}`}
                    style={{ width: `${needsPctUsed}%` }}
                  />
                </div>
              </div>

              <div className="stack-sm">
                <div className="row">
                  <strong>Wants ({cycle.wantsPercent}%)</strong>
                  <span className="muted tabular-nums">
                    {formatMoney(wantsLeftMinor, settings.currencySymbol)} left of{' '}
                    {formatMoney(cycle.wantsAmountMinor, settings.currencySymbol)}
                  </span>
                </div>
                <div className="progress-track" aria-hidden="true">
                  <div
                    className={`progress-fill ${wantsPctUsed >= 90 ? 'progress-fill--warn' : ''}`}
                    style={{ width: `${wantsPctUsed}%` }}
                  />
                </div>
              </div>

              <div className="card-subtle">
                <div className="row">
                  <span>Savings ({cycle.savingsPercent}%)</span>
                  <strong className="tabular-nums" style={{ color: 'var(--good)' }}>
                    {formatMoney(cycle.savingsAmountMinor, settings.currencySymbol)}
                  </strong>
                </div>
                <span className="muted">Set aside first on payday</span>
              </div>
            </div>
          </Card>
        ) : (
          <Card title="Payday Plan">
            <EmptyState
              title="Set up your salary split"
              description="Enter your salary once to automatically calculate your Needs, Wants, Savings, and daily limit."
              action={
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={onStartPaydayWizard}
                >
                  Start 5-Minute Payday Plan
                </button>
              }
            />
          </Card>
        )}
      </div>
    </>
  );
}
