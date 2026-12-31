import { useMemo, useState } from 'react';
import {
  addDaysIso,
  calculateLoggingStreak,
  formatDate,
  formatMoney,
  getActivePaydayCycle,
  getCycleRemainingNeedsAndWants,
  getDueBillAlerts,
  getEffectiveTodayLimit,
  getFoodBudgetStatus,
  getPendingSplitItems,
  todayIso,
} from '../domain/finance';
import type {
  Bill,
  DailyLimitOverride,
  ExpenseSplit,
  PaydayCycle,
  SavingGoal,
  SpendEntry,
  UserSettings,
} from '../types/models';

type DashboardNavTarget =
  | 'spend'
  | 'bills'
  | 'split'
  | 'charts';

interface Props {
  settings: UserSettings;
  cycles: PaydayCycle[];
  spends: SpendEntry[];
  bills: Bill[];
  goals: SavingGoal[];
  expenseSplits: ExpenseSplit[];
  overrides: DailyLimitOverride[];
  paydayDraftStep: number | null;
  onStartPaydayWizard: () => void;
  onNavigate: (target: DashboardNavTarget) => void;
}

interface DayBar {
  dateIso: string;
  shortLabel: string;
  needsMinor: number;
  wantsMinor: number;
  totalMinor: number;
}

function getBucketBadge(spent: number, allocated: number): { label: string; cls: string } {
  if (allocated <= 0) return { label: 'Not set', cls: 'badge' };
  const pct = (spent / allocated) * 100;
  if (pct > 100) return { label: 'Over budget', cls: 'badge badge-bad' };
  if (pct >= 85) return { label: 'Near limit', cls: 'badge badge-warn' };
  return { label: 'On track', cls: 'badge badge-good' };
}

function getProgressFillClass(spent: number, allocated: number): string {
  if (allocated <= 0) return 'progress-fill';
  const pct = (spent / allocated) * 100;
  if (pct > 100) return 'progress-fill progress-fill--bad';
  if (pct >= 85) return 'progress-fill progress-fill--warn';
  return 'progress-fill progress-fill--good';
}

export function DashboardScreen({
  settings,
  cycles,
  spends,
  bills,
  goals,
  expenseSplits,
  overrides,
  paydayDraftStep,
  onStartPaydayWizard,
  onNavigate,
}: Props) {
  const [trendView, setTrendView] = useState<'chart' | 'table'>('chart');
  const [focusedDayIdx, setFocusedDayIdx] = useState<number | null>(null);

  const today = todayIso();
  const sym = settings.currencySymbol;
  const cycle = getActivePaydayCycle(cycles);

  const todayLimit = useMemo(
    () => getEffectiveTodayLimit(today, cycle, spends, settings, overrides),
    [today, cycle, spends, settings, overrides],
  );
  const cycleRemaining = useMemo(
    () => getCycleRemainingNeedsAndWants(cycle, spends),
    [cycle, spends],
  );
  const streak = useMemo(() => calculateLoggingStreak(spends, today), [spends, today]);
  const dueAlerts = useMemo(() => getDueBillAlerts(bills, today), [bills, today]);
  const foodStatus = getFoodBudgetStatus(settings.foodBudgetMinor, cycle, spends, today);
  const pendingSplits = getPendingSplitItems(expenseSplits);

  const unpaidBills = useMemo(() => bills.filter((b) => !b.isPaid), [bills]);
  const unpaidBillsTotalMinor = unpaidBills.reduce((sum, b) => sum + b.amountMinor, 0);

  const goalsTotals = useMemo(() => {
    const saved = goals.reduce((sum, g) => sum + g.savedAmountMinor, 0);
    const target = goals.reduce((sum, g) => sum + g.targetAmountMinor, 0);
    const pct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
    return { saved, target, pct };
  }, [goals]);

  const pendingSplitsTotalMinor = pendingSplits.reduce(
    (sum, item) => sum + item.remainingMinor,
    0,
  );

  const todayRemainingMinor = todayLimit.effectiveMinor - todayLimit.spentTodayMinor;
  const todayOverMinor = todayRemainingMinor < 0 ? Math.abs(todayRemainingMinor) : 0;
  const todayStatusBadge = (() => {
    if (todayLimit.effectiveMinor <= 0) {
      return { label: 'No limit set', cls: 'badge' };
    }
    if (todayOverMinor > 0) {
      return { label: `↑ Over ${formatMoney(todayOverMinor, sym)}`, cls: 'badge badge-bad' };
    }
    const usedPct = (todayLimit.spentTodayMinor / todayLimit.effectiveMinor) * 100;
    if (usedPct >= 85) {
      return { label: 'Near limit', cls: 'badge badge-warn' };
    }
    return { label: 'On track', cls: 'badge badge-good' };
  })();

  const cycleTotalAllocated = cycle ? cycle.needsAmountMinor + cycle.wantsAmountMinor : 0;
  const cycleTotalLeft = cycleRemaining.needsLeftMinor + cycleRemaining.wantsLeftMinor;
  const cycleLeftPct =
    cycleTotalAllocated > 0 ? Math.round((cycleTotalLeft / cycleTotalAllocated) * 100) : 0;

  const last7Days: DayBar[] = useMemo(() => {
    const days: DayBar[] = [];
    for (let offset = -6; offset <= 0; offset += 1) {
      const d = addDaysIso(today, offset);
      const daySpends = spends.filter((s) => !s.isNoSpend && s.spendDate === d);
      const needsMinor = daySpends
        .filter((s) => s.bucket === 'Needs')
        .reduce((sum, s) => sum + s.amountMinor, 0);
      const wantsMinor = daySpends
        .filter((s) => s.bucket === 'Wants')
        .reduce((sum, s) => sum + s.amountMinor, 0);
      const [, m, day] = d.split('-');
      days.push({
        dateIso: d,
        shortLabel: offset === 0 ? 'Today' : `${day}/${m}`,
        needsMinor,
        wantsMinor,
        totalMinor: needsMinor + wantsMinor,
      });
    }
    return days;
  }, [spends, today]);

  const weekTotalMinor = last7Days.reduce((sum, d) => sum + d.totalMinor, 0);
  const weekAvgMinor = Math.round(weekTotalMinor / 7);
  const maxDayMinor = Math.max(
    1,
    todayLimit.effectiveMinor,
    ...last7Days.map((d) => d.totalMinor),
  );

  const recentSpends = useMemo(
    () =>
      [...spends]
        .filter((s) => !s.isNoSpend)
        .sort((a, b) => {
          const dateCmp = b.spendDate.localeCompare(a.spendDate);
          return dateCmp !== 0 ? dateCmp : b.createdAtUtc.localeCompare(a.createdAtUtc);
        })
        .slice(0, 5),
    [spends],
  );

  const activeDay =
    focusedDayIdx !== null && last7Days[focusedDayIdx]
      ? last7Days[focusedDayIdx]
      : last7Days[last7Days.length - 1];

  const needsBadge = getBucketBadge(cycleRemaining.needsSpentMinor, cycle?.needsAmountMinor ?? 0);
  const wantsBadge = getBucketBadge(cycleRemaining.wantsSpentMinor, cycle?.wantsAmountMinor ?? 0);
  const foodBadge = getBucketBadge(foodStatus.spentMinor, foodStatus.allocatedMinor);

  const attentionCount =
    dueAlerts.dueToday.length + dueAlerts.dueSoon.length + pendingSplits.length;

  return (
    <div className="stack-lg">
      {/* Cycle / Quick Action Hero Banner */}
      <section className="card card-hero" aria-label="Payday cycle overview">
        <div className="row" style={{ gap: 12 }}>
          <div className="stack-tight">
            <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
              <h2 className="h3">
                {cycle
                  ? `Payday Cycle · ${formatDate(cycle.paydayDate, settings.dateFormat)}`
                  : 'Welcome to AI Finance Planner'}
              </h2>
              {streak > 0 && (
                <span className="badge badge-accent">{streak}-day streak</span>
              )}
            </div>
            <p className="muted">
              {cycle
                ? `Salary ${formatMoney(cycle.salaryMinor, sym)} split ${cycle.needsPercent}/${cycle.wantsPercent}/${cycle.savingsPercent} (Needs / Wants / Savings)`
                : 'Set up your 5-Minute Payday Plan to unlock daily spending limits and bucket tracking.'}
            </p>
          </div>

          <div className="btn-group">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate('spend')}
            >
              + Log Spend
            </button>
            <button
              type="button"
              className="btn"
              onClick={onStartPaydayWizard}
            >
              {paydayDraftStep !== null
                ? `Resume Plan (${paydayDraftStep}/5)`
                : cycle
                  ? 'New Payday Plan'
                  : 'Start Payday Plan'}
            </button>
          </div>
        </div>
      </section>

      {/* 4-Card KPI Summary Strip */}
      <section className="kpi-grid" aria-label="Key financial metrics">
        <article className="kpi-card">
          <div className="row-nowrap">
            <span className="kpi-label">Today&apos;s Spend Left</span>
            <span className={todayStatusBadge.cls}>{todayStatusBadge.label}</span>
          </div>
          <div className="kpi-value">
            {todayLimit.effectiveMinor > 0
              ? formatMoney(Math.max(0, todayRemainingMinor), sym)
              : '—'}
          </div>
          <div className="kpi-meta">
            {todayLimit.effectiveMinor > 0 ? (
              <>
                Spent {formatMoney(todayLimit.spentTodayMinor, sym)} of{' '}
                {formatMoney(todayLimit.effectiveMinor, sym)}
                {todayLimit.yesterdayOverspendMinor > 0
                  ? ` (−${formatMoney(todayLimit.yesterdayOverspendMinor, sym)} carryover)`
                  : ''}
              </>
            ) : (
              'Set a payday plan or daily limit in Settings'
            )}
          </div>
        </article>

        <article className="kpi-card">
          <div className="row-nowrap">
            <span className="kpi-label">Cycle Budget Left</span>
            <span className="badge badge-secondary">
              {cycle ? `${cycleLeftPct}% left` : 'No cycle'}
            </span>
          </div>
          <div className="kpi-value">
            {cycle ? formatMoney(cycleTotalLeft, sym) : '—'}
          </div>
          <div className="kpi-meta">
            {cycle
              ? `Needs ${formatMoney(cycleRemaining.needsLeftMinor, sym)} · Wants ${formatMoney(cycleRemaining.wantsLeftMinor, sym)}`
              : 'Needs + Wants remaining for active cycle'}
          </div>
        </article>

        <article className="kpi-card">
          <div className="row-nowrap">
            <span className="kpi-label">Unpaid Bills</span>
            <span
              className={
                dueAlerts.dueToday.length > 0
                  ? 'badge badge-bad'
                  : dueAlerts.dueSoon.length > 0
                    ? 'badge badge-warn'
                    : 'badge badge-good'
              }
            >
              {dueAlerts.dueToday.length > 0
                ? `${dueAlerts.dueToday.length} due today`
                : dueAlerts.dueSoon.length > 0
                  ? `${dueAlerts.dueSoon.length} due soon`
                  : 'All clear'}
            </span>
          </div>
          <div className="kpi-value">{formatMoney(unpaidBillsTotalMinor, sym)}</div>
          <div className="kpi-meta">
            {unpaidBills.length > 0
              ? `${unpaidBills.length} unpaid bill${unpaidBills.length === 1 ? '' : 's'} this cycle`
              : 'No unpaid bills pending'}
          </div>
        </article>

        <article className="kpi-card">
          <div className="row-nowrap">
            <span className="kpi-label">Saving Goals</span>
            <span className="badge badge-accent">
              {goals.length > 0 ? `${goalsTotals.pct}% saved` : '0 goals'}
            </span>
          </div>
          <div className="kpi-value">{formatMoney(goalsTotals.saved, sym)}</div>
          <div className="kpi-meta">
            {goals.length > 0
              ? `Of ${formatMoney(goalsTotals.target, sym)} across ${goals.length} goal${goals.length === 1 ? '' : 's'}`
              : 'Add a saving goal to track progress'}
          </div>
        </article>
      </section>

      {/* Primary Analytical Split */}
      <div className="dashboard-split">
        {/* Left: 7-Day Spend Trend & Budget Buckets */}
        <div className="stack">
          <section className="card" aria-label="Last 7 days spending">
            <div className="row" style={{ gap: 12 }}>
              <div>
                <h2 className="h3">Last 7 Days Spending</h2>
                <p className="muted">
                  {weekTotalMinor > 0
                    ? `${formatMoney(weekTotalMinor, sym)} total · avg ${formatMoney(weekAvgMinor, sym)}/day`
                    : 'No expenses logged in the last 7 days'}
                </p>
              </div>
              <div className="segmented" role="group" aria-label="7-day spending view mode">
                <button
                  type="button"
                  className={`segmented-btn ${trendView === 'chart' ? 'active' : ''}`}
                  aria-pressed={trendView === 'chart'}
                  onClick={() => setTrendView('chart')}
                >
                  Chart
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${trendView === 'table' ? 'active' : ''}`}
                  aria-pressed={trendView === 'table'}
                  onClick={() => setTrendView('table')}
                >
                  Table
                </button>
              </div>
            </div>

            {weekTotalMinor === 0 ? (
              <div className="empty-state">
                <p>No spending recorded in the past 7 days.</p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onNavigate('spend')}
                >
                  Log first spend
                </button>
              </div>
            ) : trendView === 'chart' ? (
              <div className="stack-tight">
                <div className="dashboard-legend" aria-label="Chart legend">
                  <span className="dashboard-legend-item">
                    <span className="legend-swatch legend-swatch--needs" aria-hidden="true" />
                    Needs
                  </span>
                  <span className="dashboard-legend-item">
                    <span className="legend-swatch legend-swatch--wants" aria-hidden="true" />
                    Wants
                  </span>
                  {todayLimit.effectiveMinor > 0 && (
                    <span className="dashboard-legend-item">
                      <span className="legend-swatch legend-swatch--limit" aria-hidden="true" />
                      Daily limit ({formatMoney(todayLimit.effectiveMinor, sym)})
                    </span>
                  )}
                </div>

                <div className="dashboard-chart-bars" role="list" aria-label="Daily spend bars">
                  {todayLimit.effectiveMinor > 0 && (
                    <div
                      className="dashboard-limit-line"
                      style={{
                        bottom: `${Math.min(100, Math.round((todayLimit.effectiveMinor / maxDayMinor) * 100))}%`,
                      }}
                      aria-hidden="true"
                    />
                  )}
                  {last7Days.map((day, idx) => {
                    const needsH = Math.round((day.needsMinor / maxDayMinor) * 100);
                    const wantsH = Math.round((day.wantsMinor / maxDayMinor) * 100);
                    const isSelected = activeDay?.dateIso === day.dateIso;
                    return (
                      <button
                        key={day.dateIso}
                        type="button"
                        role="listitem"
                        className={`dashboard-bar-col ${isSelected ? 'is-selected' : ''}`}
                        onClick={() => setFocusedDayIdx(idx)}
                        onFocus={() => setFocusedDayIdx(idx)}
                        aria-label={`${formatDate(day.dateIso, settings.dateFormat)}: ${formatMoney(day.totalMinor, sym)} total (${formatMoney(day.needsMinor, sym)} Needs, ${formatMoney(day.wantsMinor, sym)} Wants)`}
                      >
                        <span className="dashboard-bar-track">
                          <span className="dashboard-bar-stack">
                            {wantsH > 0 && (
                              <span
                                className="dashboard-bar-seg dashboard-bar-seg--wants"
                                style={{ height: `${Math.max(3, wantsH)}%` }}
                              />
                            )}
                            {needsH > 0 && (
                              <span
                                className="dashboard-bar-seg dashboard-bar-seg--needs"
                                style={{ height: `${Math.max(3, needsH)}%` }}
                              />
                            )}
                          </span>
                        </span>
                        <span className="dashboard-bar-label">{day.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>

                {activeDay && (
                  <div className="subcard dashboard-day-readout" aria-live="polite">
                    <div className="row-nowrap">
                      <strong>{formatDate(activeDay.dateIso, settings.dateFormat)}</strong>
                      <strong className="tabular-nums">
                        {formatMoney(activeDay.totalMinor, sym)}
                      </strong>
                    </div>
                    <div className="muted">
                      Needs {formatMoney(activeDay.needsMinor, sym)} · Wants{' '}
                      {formatMoney(activeDay.wantsMinor, sym)}
                      {todayLimit.effectiveMinor > 0
                        ? activeDay.totalMinor > todayLimit.effectiveMinor
                          ? ` · Over limit by ${formatMoney(activeDay.totalMinor - todayLimit.effectiveMinor, sym)}`
                          : ' · Within limit'
                        : ''}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="table-wrap">
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col" className="num">Needs</th>
                      <th scope="col" className="num">Wants</th>
                      <th scope="col" className="num">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {last7Days.map((day) => (
                      <tr key={day.dateIso}>
                        <td>{formatDate(day.dateIso, settings.dateFormat)}</td>
                        <td className="num">{formatMoney(day.needsMinor, sym)}</td>
                        <td className="num">{formatMoney(day.wantsMinor, sym)}</td>
                        <td className="num">
                          <strong>{formatMoney(day.totalMinor, sym)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card" aria-label="Cycle budget buckets">
            <div className="row-nowrap">
              <h2 className="h3">Budget Buckets</h2>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onNavigate('charts')}
              >
                Full charts
              </button>
            </div>

            {!cycle ? (
              <div className="empty-state">
                <p>No active payday cycle. Create a Payday Plan to track Needs, Wants, and Food budgets.</p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={onStartPaydayWizard}
                >
                  Start Payday Plan
                </button>
              </div>
            ) : (
              <div className="stack">
                <div className="stack-tight">
                  <div className="row-nowrap">
                    <span>
                      <strong>Needs</strong> ({cycle.needsPercent}%)
                    </span>
                    <div className="row" style={{ gap: 8 }}>
                      <span className="tabular-nums muted">
                        {formatMoney(cycleRemaining.needsSpentMinor, sym)} /{' '}
                        {formatMoney(cycle.needsAmountMinor, sym)}
                      </span>
                      <span className={needsBadge.cls}>{needsBadge.label}</span>
                    </div>
                  </div>
                  <div className="progress-track">
                    <div
                      className={getProgressFillClass(
                        cycleRemaining.needsSpentMinor,
                        cycle.needsAmountMinor,
                      )}
                      style={{
                        width: `${
                          cycle.needsAmountMinor > 0
                            ? Math.min(
                                100,
                                Math.round(
                                  (cycleRemaining.needsSpentMinor / cycle.needsAmountMinor) * 100,
                                ),
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>

                <div className="stack-tight">
                  <div className="row-nowrap">
                    <span>
                      <strong>Wants</strong> ({cycle.wantsPercent}%)
                    </span>
                    <div className="row" style={{ gap: 8 }}>
                      <span className="tabular-nums muted">
                        {formatMoney(cycleRemaining.wantsSpentMinor, sym)} /{' '}
                        {formatMoney(cycle.wantsAmountMinor, sym)}
                      </span>
                      <span className={wantsBadge.cls}>{wantsBadge.label}</span>
                    </div>
                  </div>
                  <div className="progress-track">
                    <div
                      className={getProgressFillClass(
                        cycleRemaining.wantsSpentMinor,
                        cycle.wantsAmountMinor,
                      )}
                      style={{
                        width: `${
                          cycle.wantsAmountMinor > 0
                            ? Math.min(
                                100,
                                Math.round(
                                  (cycleRemaining.wantsSpentMinor / cycle.wantsAmountMinor) * 100,
                                ),
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>

                {foodStatus.allocatedMinor > 0 && (
                  <div className="stack-tight">
                    <div className="row-nowrap">
                      <span>
                        <strong>Food Budget</strong>
                      </span>
                      <div className="row" style={{ gap: 8 }}>
                        <span className="tabular-nums muted">
                          {formatMoney(foodStatus.spentMinor, sym)} /{' '}
                          {formatMoney(foodStatus.allocatedMinor, sym)}
                        </span>
                        <span className={foodBadge.cls}>{foodBadge.label}</span>
                      </div>
                    </div>
                    <div className="progress-track">
                      <div
                        className={getProgressFillClass(
                          foodStatus.spentMinor,
                          foodStatus.allocatedMinor,
                        )}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round((foodStatus.spentMinor / foodStatus.allocatedMinor) * 100),
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Right: Attention & Recent Spends */}
        <div className="stack">
          <section className="card" aria-label="Items needing attention">
            <div className="row-nowrap">
              <h2 className="h3">Needs Attention</h2>
              <span className={attentionCount > 0 ? 'badge badge-warn' : 'badge badge-good'}>
                {attentionCount > 0 ? `${attentionCount} item${attentionCount === 1 ? '' : 's'}` : 'All clear'}
              </span>
            </div>

            {attentionCount === 0 ? (
              <div className="subcard">
                <strong>You&apos;re caught up</strong>
                <span className="muted">
                  No bills due in the next 3 days and no pending expense splits.
                </span>
              </div>
            ) : (
              <div className="stack-tight">
                {dueAlerts.dueToday.map((bill) => (
                  <div key={bill.id} className="list-item">
                    <div className="list-item-main">
                      <strong>{bill.name}</strong>
                      <span className="muted">Due today · {bill.category}</span>
                    </div>
                    <div className="list-item-actions">
                      <span className="badge badge-bad tabular-nums">
                        {formatMoney(bill.amountMinor, sym)}
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onNavigate('bills')}
                      >
                        Pay
                      </button>
                    </div>
                  </div>
                ))}

                {dueAlerts.dueSoon.map((bill) => (
                  <div key={bill.id} className="list-item">
                    <div className="list-item-main">
                      <strong>{bill.name}</strong>
                      <span className="muted">
                        Due {formatDate(bill.dueDate, settings.dateFormat)} · {bill.category}
                      </span>
                    </div>
                    <div className="list-item-actions">
                      <span className="badge badge-warn tabular-nums">
                        {formatMoney(bill.amountMinor, sym)}
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onNavigate('bills')}
                      >
                        View
                      </button>
                    </div>
                  </div>
                ))}

                {pendingSplits.length > 0 && (
                  <div className="list-item">
                    <div className="list-item-main">
                      <strong>Pending Google Splits</strong>
                      <span className="muted">
                        {pendingSplits.length} unsettled share
                        {pendingSplits.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="list-item-actions">
                      <span className="badge badge-accent tabular-nums">
                        {formatMoney(pendingSplitsTotalMinor, sym)}
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onNavigate('split')}
                      >
                        Settle
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="card" aria-label="Recent spending">
            <div className="row-nowrap">
              <h2 className="h3">Recent Spends</h2>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onNavigate('spend')}
              >
                View all
              </button>
            </div>

            {recentSpends.length === 0 ? (
              <div className="empty-state">
                <p>No expenses logged yet.</p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onNavigate('spend')}
                >
                  + Log Spend
                </button>
              </div>
            ) : (
              <div className="stack-tight">
                {recentSpends.map((entry) => (
                  <div key={entry.id} className="list-item">
                    <div className="list-item-main">
                      <strong>{entry.category}</strong>
                      <span className="muted">
                        {formatDate(entry.spendDate, settings.dateFormat)}
                        {entry.note ? ` · ${entry.note}` : ''}
                      </span>
                    </div>
                    <div className="list-item-actions">
                      <span
                        className={
                          entry.bucket === 'Needs' ? 'badge badge-secondary' : 'badge badge-accent'
                        }
                      >
                        {entry.bucket}
                      </span>
                      <strong className="tabular-nums">
                        {formatMoney(entry.amountMinor, sym)}
                      </strong>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
