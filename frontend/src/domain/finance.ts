import type {
  Bill,
  BillRepeat,
  DailyLimitOverride,
  DateFormatOption,
  PaydayCycle,
  SavingGoal,
  SpendEntry,
  UserSettings,
} from '../types/models';

export function todayIso(): string {
  const d = new Date();
  return toIsoDate(d);
}

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toIsoDate(dt);
}

export function daysBetweenIso(startIso: string, endIso: string): number {
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const start = Date.UTC(sy, sm - 1, sd);
  const end = Date.UTC(ey, em - 1, ed);
  return Math.round((end - start) / 86_400_000);
}

export function formatMoney(minor: number, symbol: string): string {
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor);
  const major = Math.floor(abs / 100);
  const frac = abs % 100;
  const formattedMajor = major.toLocaleString('en-IN');
  return frac === 0
    ? `${sign}${symbol}${formattedMajor}`
    : `${sign}${symbol}${formattedMajor}.${String(frac).padStart(2, '0')}`;
}

export function parseMajorToMinor(input: string): number {
  const cleaned = input.replace(/[^0-9.]/g, '');
  if (!cleaned) return 0;
  const [wholePart, fracPart = ''] = cleaned.split('.');
  const whole = parseInt(wholePart || '0', 10);
  const paddedFrac = (fracPart + '00').slice(0, 2);
  const frac = parseInt(paddedFrac, 10);
  return whole * 100 + frac;
}

export function formatDate(isoDate: string, fmt: DateFormatOption): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  if (fmt === 'DD/MM/YYYY') return `${d}/${m}/${y}`;
  if (fmt === 'MM/DD/YYYY') return `${m}/${d}/${y}`;
  return isoDate;
}

export function calculatePaydaySplit(
  salaryMinor: number,
  needsPercent: number,
  wantsPercent: number,
  savingsPercent: number,
) {
  if (needsPercent + wantsPercent + savingsPercent !== 100) {
    throw new Error('Percentages must add up to 100%.');
  }
  const needsAmountMinor = Math.floor((salaryMinor * needsPercent) / 100);
  const wantsAmountMinor = Math.floor((salaryMinor * wantsPercent) / 100);
  const savingsAmountMinor = salaryMinor - needsAmountMinor - wantsAmountMinor;
  return { needsAmountMinor, wantsAmountMinor, savingsAmountMinor };
}

export function getActivePaydayCycle(cycles: PaydayCycle[]): PaydayCycle | null {
  if (cycles.length === 0) return null;
  return [...cycles].sort((a, b) => b.paydayDate.localeCompare(a.paydayDate))[0];
}

export function getCycleEndDate(cycle: PaydayCycle): string {
  const [y, m, d] = cycle.paydayDate.split('-').map(Number);
  const next = new Date(y, m, d - 1);
  return toIsoDate(next);
}

export function getCycleRemainingNeedsAndWants(
  cycle: PaydayCycle | null,
  spends: SpendEntry[],
): { needsLeftMinor: number; wantsLeftMinor: number; needsSpentMinor: number; wantsSpentMinor: number } {
  if (!cycle) {
    return { needsLeftMinor: 0, wantsLeftMinor: 0, needsSpentMinor: 0, wantsSpentMinor: 0 };
  }
  const cycleSpends = spends.filter((s) => !s.isNoSpend && s.spendDate >= cycle.paydayDate);
  const needsSpentMinor = cycleSpends
    .filter((s) => s.bucket === 'Needs')
    .reduce((sum, s) => sum + s.amountMinor, 0);
  const wantsSpentMinor = cycleSpends
    .filter((s) => s.bucket === 'Wants')
    .reduce((sum, s) => sum + s.amountMinor, 0);

  return {
    needsSpentMinor,
    wantsSpentMinor,
    needsLeftMinor: Math.max(0, cycle.needsAmountMinor - needsSpentMinor),
    wantsLeftMinor: Math.max(0, cycle.wantsAmountMinor - wantsSpentMinor),
  };
}

export function getPlannedDailyLimit(
  dateIso: string,
  cycle: PaydayCycle | null,
  spends: SpendEntry[],
  settings: UserSettings,
  overrides: DailyLimitOverride[],
): number {
  const override = overrides.find((o) => o.date === dateIso);
  if (override) return override.limitMinor;

  const [y, m, d] = dateIso.split('-').map(Number);
  const dayOfWeek = new Date(y, m - 1, d).getDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

  if (isWeekend && settings.weekendDailyLimitMinor !== null) {
    return settings.weekendDailyLimitMinor;
  }
  if (settings.baseDailyLimitMinor !== null) {
    return settings.baseDailyLimitMinor;
  }

  if (!cycle) return 0;
  const endIso = getCycleEndDate(cycle);
  const daysLeft = Math.max(1, daysBetweenIso(dateIso, endIso) + 1);
  const { needsLeftMinor, wantsLeftMinor } = getCycleRemainingNeedsAndWants(cycle, spends);
  return Math.floor((needsLeftMinor + wantsLeftMinor) / daysLeft);
}

export function getEffectiveTodayLimit(
  today: string,
  cycle: PaydayCycle | null,
  spends: SpendEntry[],
  settings: UserSettings,
  overrides: DailyLimitOverride[],
): { plannedMinor: number; effectiveMinor: number; yesterdayOverspendMinor: number; spentTodayMinor: number } {
  const plannedMinor = getPlannedDailyLimit(today, cycle, spends, settings, overrides);
  const yesterday = addDaysIso(today, -1);
  const yesterdayLimit = getPlannedDailyLimit(yesterday, cycle, spends, settings, overrides);
  const yesterdaySpent = spends
    .filter((s) => !s.isNoSpend && s.spendDate === yesterday)
    .reduce((sum, s) => sum + s.amountMinor, 0);

  const yesterdayOverspendMinor = yesterdayLimit > 0 ? Math.max(0, yesterdaySpent - yesterdayLimit) : 0;
  const effectiveMinor = Math.max(0, plannedMinor - yesterdayOverspendMinor);

  const spentTodayMinor = spends
    .filter((s) => !s.isNoSpend && s.spendDate === today)
    .reduce((sum, s) => sum + s.amountMinor, 0);

  return { plannedMinor, effectiveMinor, yesterdayOverspendMinor, spentTodayMinor };
}

export function calculateLoggingStreak(spends: SpendEntry[], today = todayIso()): number {
  const dateSet = new Set(spends.map((s) => s.spendDate));
  let cursor = dateSet.has(today) ? today : addDaysIso(today, -1);
  let streak = 0;
  while (dateSet.has(cursor)) {
    streak += 1;
    cursor = addDaysIso(cursor, -1);
  }
  return streak;
}

export function getNextBillDueDate(currentDueDate: string, repeat: BillRepeat): string {
  if (repeat === 'Weekly') return addDaysIso(currentDueDate, 7);
  if (repeat === 'Monthly') {
    const [y, m, d] = currentDueDate.split('-').map(Number);
    const dt = new Date(y, m, d);
    return toIsoDate(dt);
  }
  return currentDueDate;
}

export function getDueBillAlerts(bills: Bill[], today = todayIso()): { dueToday: Bill[]; dueSoon: Bill[] } {
  const unpaid = bills.filter((b) => !b.isPaid);
  const dueToday = unpaid.filter((b) => b.dueDate === today);
  const dueSoon = unpaid.filter((b) => {
    const diff = daysBetweenIso(today, b.dueDate);
    return diff > 0 && diff <= 3;
  });
  return { dueToday, dueSoon };
}

export function getMonthlyGoalRequired(goal: SavingGoal, today = todayIso()): number {
  const remaining = Math.max(0, goal.targetAmountMinor - goal.savedAmountMinor);
  if (remaining === 0) return 0;
  const daysLeft = Math.max(1, daysBetweenIso(today, goal.targetDate));
  const monthsLeft = Math.max(1, Math.ceil(daysLeft / 30));
  return Math.ceil(remaining / monthsLeft);
}

export interface MonthlySummary {
  monthKey: string; // YYYY-MM
  label: string;
  incomeMinor: number;
  spentMinor: number;
  savedMinor: number;
}

export function getLast6MonthsSummary(
  cycles: PaydayCycle[],
  spends: SpendEntry[],
  today = todayIso(),
): MonthlySummary[] {
  const [y, m] = today.split('-').map(Number);
  const result: MonthlySummary[] = [];

  for (let i = 5; i >= 0; i--) {
    const dt = new Date(y, m - 1 - i, 1);
    const monthKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const label = dt.toLocaleString('en-US', { month: 'short' });

    const incomeMinor = cycles
      .filter((c) => c.paydayDate.startsWith(monthKey))
      .reduce((sum, c) => sum + c.salaryMinor, 0);

    const spentMinor = spends
      .filter((s) => !s.isNoSpend && s.spendDate.startsWith(monthKey))
      .reduce((sum, s) => sum + s.amountMinor, 0);

    const savedMinor = Math.max(0, incomeMinor - spentMinor);
    result.push({ monthKey, label, incomeMinor, spentMinor, savedMinor });
  }

  return result;
}
