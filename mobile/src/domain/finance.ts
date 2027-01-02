import type {
  Bill,
  BillRepeat,
  DailyLimitOverride,
  DateFormatOption,
  ExpenseSplit,
  FoodBillLineItem,
  MoneyAddition,
  PaydayCycle,
  PetrolExpense,
  SavingGoal,
  SpendBucket,
  SpendEntry,
  SplitParticipant,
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
  moneyAdditions: MoneyAddition[] = [],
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

  const cycleAdditions = moneyAdditions.filter(
    (a) => !a.isDeleted && a.receivedDate >= cycle.paydayDate,
  );
  const needsAddedMinor = cycleAdditions
    .filter((a) => a.bucket === 'Needs')
    .reduce((sum, a) => sum + a.amountMinor, 0);
  const wantsAddedMinor = cycleAdditions
    .filter((a) => a.bucket === 'Wants')
    .reduce((sum, a) => sum + a.amountMinor, 0);

  return {
    needsSpentMinor,
    wantsSpentMinor,
    needsLeftMinor: Math.max(0, cycle.needsAmountMinor + needsAddedMinor - needsSpentMinor),
    wantsLeftMinor: Math.max(0, cycle.wantsAmountMinor + wantsAddedMinor - wantsSpentMinor),
  };
}

export function getCycleBalanceSummary(
  cycle: PaydayCycle | null,
  spends: SpendEntry[],
  moneyAdditions: MoneyAddition[] = [],
): {
  balanceLeftMinor: number;
  allocatedMinor: number;
  spentMinor: number;
  needsLeftMinor: number;
  wantsLeftMinor: number;
} {
  if (!cycle) {
    return {
      balanceLeftMinor: 0,
      allocatedMinor: 0,
      spentMinor: 0,
      needsLeftMinor: 0,
      wantsLeftMinor: 0,
    };
  }

  const cycleSpends = spends.filter((s) => !s.isDeleted && !s.isNoSpend && s.spendDate >= cycle.paydayDate);
  const needsSpentMinor = cycleSpends
    .filter((s) => s.bucket === 'Needs')
    .reduce((sum, s) => sum + s.amountMinor, 0);
  const wantsSpentMinor = cycleSpends
    .filter((s) => s.bucket === 'Wants')
    .reduce((sum, s) => sum + s.amountMinor, 0);

  const cycleAdditions = moneyAdditions.filter(
    (a) => !a.isDeleted && a.receivedDate >= cycle.paydayDate,
  );
  const needsAddedMinor = cycleAdditions
    .filter((a) => a.bucket === 'Needs')
    .reduce((sum, a) => sum + a.amountMinor, 0);
  const wantsAddedMinor = cycleAdditions
    .filter((a) => a.bucket === 'Wants')
    .reduce((sum, a) => sum + a.amountMinor, 0);

  const needsLeftMinor = cycle.needsAmountMinor + needsAddedMinor - needsSpentMinor;
  const wantsLeftMinor = cycle.wantsAmountMinor + wantsAddedMinor - wantsSpentMinor;
  const allocatedMinor =
    cycle.needsAmountMinor + cycle.wantsAmountMinor + needsAddedMinor + wantsAddedMinor;
  const spentMinor = needsSpentMinor + wantsSpentMinor;

  return {
    balanceLeftMinor: needsLeftMinor + wantsLeftMinor,
    allocatedMinor,
    spentMinor,
    needsLeftMinor,
    wantsLeftMinor,
  };
}

export interface InitialBalanceConfig {
  amountMinor: number;
  setDate: string; // YYYY-MM-DD
  setAtUtc: string; // ISO timestamp
}

export function getMyBalanceSummary(
  initialBalance: InitialBalanceConfig | null,
  cycles: PaydayCycle[],
  spends: SpendEntry[],
  moneyAdditions: MoneyAddition[],
  today = todayIso(),
): {
  isConfigured: boolean;
  balanceMinor: number;
  salaryAddedMinor: number;
  moneyAddedMinor: number;
  spentMinor: number;
} {
  if (!initialBalance) {
    return {
      isConfigured: false,
      balanceMinor: 0,
      salaryAddedMinor: 0,
      moneyAddedMinor: 0,
      spentMinor: 0,
    };
  }

  const salaryAddedMinor = cycles
    .filter(
      (c) =>
        !c.isDeleted &&
        c.paydayDate <= today &&
        (c.paydayDate > initialBalance.setDate ||
          (c.paydayDate === initialBalance.setDate && c.updatedAtUtc > initialBalance.setAtUtc)),
    )
    .reduce((sum, c) => sum + c.salaryMinor, 0);

  const moneyAddedMinor = moneyAdditions
    .filter(
      (a) =>
        !a.isDeleted &&
        a.receivedDate <= today &&
        (a.receivedDate > initialBalance.setDate ||
          (a.receivedDate === initialBalance.setDate &&
            a.createdAtUtc >= initialBalance.setAtUtc)),
    )
    .reduce((sum, a) => sum + a.amountMinor, 0);

  const spentMinor = spends
    .filter(
      (s) =>
        !s.isDeleted &&
        !s.isNoSpend &&
        (s.spendDate > initialBalance.setDate ||
          (s.spendDate === initialBalance.setDate && s.createdAtUtc >= initialBalance.setAtUtc)),
    )
    .reduce((sum, s) => sum + s.amountMinor, 0);

  return {
    isConfigured: true,
    balanceMinor: initialBalance.amountMinor + salaryAddedMinor + moneyAddedMinor - spentMinor,
    salaryAddedMinor,
    moneyAddedMinor,
    spentMinor,
  };
}

export function getPlannedDailyLimit(
  dateIso: string,
  cycle: PaydayCycle | null,
  spends: SpendEntry[],
  settings: UserSettings,
  overrides: DailyLimitOverride[],
  moneyAdditions: MoneyAddition[] = [],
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
  const { needsLeftMinor, wantsLeftMinor } = getCycleRemainingNeedsAndWants(
    cycle,
    spends,
    moneyAdditions,
  );
  return Math.floor((needsLeftMinor + wantsLeftMinor) / daysLeft);
}

export function getEffectiveTodayLimit(
  today: string,
  cycle: PaydayCycle | null,
  spends: SpendEntry[],
  settings: UserSettings,
  overrides: DailyLimitOverride[],
  moneyAdditions: MoneyAddition[] = [],
): { plannedMinor: number; effectiveMinor: number; yesterdayOverspendMinor: number; spentTodayMinor: number } {
  const plannedMinor = getPlannedDailyLimit(today, cycle, spends, settings, overrides, moneyAdditions);
  const yesterday = addDaysIso(today, -1);
  const yesterdayLimit = getPlannedDailyLimit(
    yesterday,
    cycle,
    spends,
    settings,
    overrides,
    moneyAdditions,
  );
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

function addMonthsIso(isoDate: string, monthsToAdd: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const targetMonthIndex = m - 1 + monthsToAdd;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const maxDay = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const dt = new Date(targetYear, normalizedMonth, Math.min(d, maxDay));
  return toIsoDate(dt);
}

export function getNextBillDueDate(currentDueDate: string, repeat: BillRepeat): string {
  if (repeat === 'Weekly') return addDaysIso(currentDueDate, 7);
  if (repeat === 'Monthly') return addMonthsIso(currentDueDate, 1);

  const match = /^Every\s+(\d+)\s+(day|days|week|weeks|month|months|year|years)$/i.exec(
    repeat.trim(),
  );
  if (match) {
    const count = Math.max(1, Number.parseInt(match[1], 10));
    const unit = match[2].toLowerCase();
    if (unit.startsWith('day')) return addDaysIso(currentDueDate, count);
    if (unit.startsWith('week')) return addDaysIso(currentDueDate, count * 7);
    if (unit.startsWith('month')) return addMonthsIso(currentDueDate, count);
    if (unit.startsWith('year')) return addMonthsIso(currentDueDate, count * 12);
  }

  return currentDueDate;
}

export function formatBillRepeat(repeat: BillRepeat): string {
  return repeat === 'None' ? 'One-time' : repeat;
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

export interface MonthlyStatistic {
  monthKey: string; // YYYY-MM
  label: string;
  salaryMinor: number;
  additionalMoneyMinor: number;
  incomeMinor: number;
  expenseMinor: number;
  balanceMinor: number;
  needsMinor: number;
  wantsMinor: number;
  entryCount: number;
  cycleCount: number;
  additionCount: number;
}

export interface CategoryBreakdownItem {
  category: string;
  bucket: SpendBucket;
  amountMinor: number;
  count: number;
  percentage: number;
}

export function getMonthlyStatistics(
  cycles: PaydayCycle[],
  spends: SpendEntry[],
  monthsCount: number | 'all' = 6,
  today = todayIso(),
  moneyAdditions: MoneyAddition[] = [],
): MonthlyStatistic[] {
  const [y, m] = today.split('-').map(Number);
  const activeCycles = cycles.filter((c) => !c.isDeleted);
  const activeSpends = spends.filter((s) => !s.isDeleted && !s.isNoSpend);
  const activeAdditions = moneyAdditions.filter((a) => !a.isDeleted);

  let totalMonths = typeof monthsCount === 'number' ? monthsCount : 6;
  if (monthsCount === 'all') {
    const allMonthKeys = [
      ...activeCycles.map((c) => c.paydayDate.slice(0, 7)),
      ...activeSpends.map((s) => s.spendDate.slice(0, 7)),
      ...activeAdditions.map((a) => a.receivedDate.slice(0, 7)),
      today.slice(0, 7),
    ].filter((k) => /^\d{4}-\d{2}$/.test(k));
    const earliest = allMonthKeys.sort()[0] ?? today.slice(0, 7);
    const [ey, em] = earliest.split('-').map(Number);
    totalMonths = Math.max(6, (y - ey) * 12 + (m - em) + 1);
    totalMonths = Math.min(totalMonths, 36);
  }

  const result: MonthlyStatistic[] = [];

  for (let i = totalMonths - 1; i >= 0; i--) {
    const dt = new Date(y, m - 1 - i, 1);
    const monthKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const label = dt.toLocaleString('en-US', { month: 'short', year: 'numeric' });

    const monthCycles = activeCycles.filter((c) => c.paydayDate.startsWith(monthKey));
    const monthSpends = activeSpends.filter((s) => s.spendDate.startsWith(monthKey));
    const monthAdditions = activeAdditions.filter((a) => a.receivedDate.startsWith(monthKey));

    const salaryMinor = monthCycles.reduce((sum, c) => sum + c.salaryMinor, 0);
    const additionalMoneyMinor = monthAdditions.reduce((sum, a) => sum + a.amountMinor, 0);
    const incomeMinor = salaryMinor + additionalMoneyMinor;
    const expenseMinor = monthSpends.reduce((sum, s) => sum + s.amountMinor, 0);
    const needsMinor = monthSpends
      .filter((s) => s.bucket === 'Needs')
      .reduce((sum, s) => sum + s.amountMinor, 0);
    const wantsMinor = monthSpends
      .filter((s) => s.bucket === 'Wants')
      .reduce((sum, s) => sum + s.amountMinor, 0);

    result.push({
      monthKey,
      label,
      salaryMinor,
      additionalMoneyMinor,
      incomeMinor,
      expenseMinor,
      balanceMinor: incomeMinor - expenseMinor,
      needsMinor,
      wantsMinor,
      entryCount: monthSpends.length,
      cycleCount: monthCycles.length,
      additionCount: monthAdditions.length,
    });
  }

  return result;
}

export function getExpenseByCategory(
  spends: SpendEntry[],
  startDate?: string,
  endDate?: string,
): CategoryBreakdownItem[] {
  const filtered = spends.filter((s) => {
    if (s.isDeleted || s.isNoSpend) return false;
    if (startDate && s.spendDate < startDate) return false;
    if (endDate && s.spendDate > endDate) return false;
    return true;
  });

  const totalMinor = filtered.reduce((sum, s) => sum + s.amountMinor, 0);
  const byCategory = new Map<string, { bucket: SpendBucket; amountMinor: number; count: number }>();

  for (const s of filtered) {
    const key = s.category.trim() || 'Other';
    const existing = byCategory.get(key);
    if (existing) {
      existing.amountMinor += s.amountMinor;
      existing.count += 1;
    } else {
      byCategory.set(key, {
        bucket: s.bucket,
        amountMinor: s.amountMinor,
        count: 1,
      });
    }
  }

  return Array.from(byCategory.entries())
    .map(([category, info]) => ({
      category,
      bucket: info.bucket,
      amountMinor: info.amountMinor,
      count: info.count,
      percentage: totalMinor > 0 ? Math.round((info.amountMinor / totalMinor) * 100) : 0,
    }))
    .sort((a, b) => b.amountMinor - a.amountMinor);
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

export interface FoodBudgetStatus {
  allocatedMinor: number;
  spentMinor: number;
  remainingMinor: number;
  percentUsed: number;
  periodLabel: string;
}

export function getFoodBudgetStatus(
  allocatedMinor: number,
  cycle: PaydayCycle | null,
  spends: SpendEntry[],
  today = todayIso(),
): FoodBudgetStatus {
  const monthPrefix = today.slice(0, 7);
  const periodLabel = cycle ? 'Current payday cycle' : 'This month';
  const spentMinor = spends
    .filter((s) => {
      if (s.isNoSpend || s.category !== 'Food') return false;
      return cycle ? s.spendDate >= cycle.paydayDate : s.spendDate.startsWith(monthPrefix);
    })
    .reduce((sum, s) => sum + s.amountMinor, 0);

  const remainingMinor = allocatedMinor - spentMinor;
  const percentUsed =
    allocatedMinor > 0 ? Math.min(999, Math.round((spentMinor / allocatedMinor) * 100)) : 0;

  return {
    allocatedMinor,
    spentMinor,
    remainingMinor,
    percentUsed,
    periodLabel,
  };
}

export function parseFoodBillItems(itemsJson: string): FoodBillLineItem[] {
  try {
    const parsed = JSON.parse(itemsJson);
    return Array.isArray(parsed) ? (parsed as FoodBillLineItem[]) : [];
  } catch {
    return [];
  }
}

export interface PetrolSummary {
  totalSpentMinor: number;
  totalLiters: number;
  avgPricePerLiterMinor: number | null;
  latestOdometerKm: number | null;
  estimatedMileageKmPerL: number | null;
  fillUpsCount: number;
  periodLabel: string;
}

export function getPetrolSummary(
  expenses: PetrolExpense[],
  cycle: PaydayCycle | null,
  today = todayIso(),
): PetrolSummary {
  const monthPrefix = today.slice(0, 7);
  const periodLabel = cycle ? 'Current payday cycle' : 'This month';
  const periodExpenses = expenses.filter((p) =>
    cycle ? p.expenseDate >= cycle.paydayDate : p.expenseDate.startsWith(monthPrefix),
  );

  const totalSpentMinor = periodExpenses.reduce((sum, p) => sum + p.amountMinor, 0);
  const totalLiters = periodExpenses.reduce((sum, p) => sum + (p.liters ?? 0), 0);

  const expensesWithPrice = periodExpenses.filter(
    (p) => p.liters !== null && p.liters > 0 && p.amountMinor > 0,
  );
  const avgPricePerLiterMinor =
    expensesWithPrice.length > 0
      ? Math.round(
          expensesWithPrice.reduce((sum, p) => sum + p.amountMinor, 0) /
            expensesWithPrice.reduce((sum, p) => sum + (p.liters ?? 0), 0),
        )
      : null;

  const sortedByOdo = [...expenses]
    .filter((p) => p.odometerKm !== null && p.odometerKm > 0)
    .sort((a, b) => (a.odometerKm ?? 0) - (b.odometerKm ?? 0));

  const latestOdometerKm =
    sortedByOdo.length > 0 ? (sortedByOdo[sortedByOdo.length - 1].odometerKm ?? null) : null;

  let estimatedMileageKmPerL: number | null = null;
  if (sortedByOdo.length >= 2) {
    const firstOdo = sortedByOdo[0].odometerKm ?? 0;
    const lastOdo = sortedByOdo[sortedByOdo.length - 1].odometerKm ?? 0;
    const distance = lastOdo - firstOdo;
    const litersBetween = sortedByOdo
      .slice(1)
      .reduce((sum, p) => sum + (p.liters ?? 0), 0);
    if (distance > 0 && litersBetween > 0) {
      estimatedMileageKmPerL = Math.round((distance / litersBetween) * 10) / 10;
    }
  }

  return {
    totalSpentMinor,
    totalLiters: Math.round(totalLiters * 100) / 100,
    avgPricePerLiterMinor,
    latestOdometerKm,
    estimatedMileageKmPerL,
    fillUpsCount: periodExpenses.length,
    periodLabel,
  };
}

export function calculateEqualSplitShares(totalMinor: number, count: number): number[] {
  if (count <= 0) return [];
  const base = Math.floor(totalMinor / count);
  const remainder = totalMinor - base * count;
  return Array.from({ length: count }, (_, idx) => (idx < remainder ? base + 1 : base));
}

export function parseSplitParticipants(participantsJson: string): SplitParticipant[] {
  try {
    const parsed = JSON.parse(participantsJson);
    return Array.isArray(parsed) ? (parsed as SplitParticipant[]) : [];
  } catch {
    return [];
  }
}

export function buildUpiPaymentUrl(params: {
  upiId: string;
  name: string;
  amountMinor: number;
  note: string;
  currencyCode: string;
}): string {
  const majorAmount = (params.amountMinor / 100).toFixed(2);
  const query = new URLSearchParams({
    pa: params.upiId.trim(),
    pn: params.name.trim(),
    am: majorAmount,
    cu: params.currencyCode || 'INR',
    tn: params.note.trim(),
  });
  return `upi://pay?${query.toString()}`;
}

export function formatGoogleSplitSummary(split: ExpenseSplit, currencySymbol: string): string {
  const participants = parseSplitParticipants(split.participantsJson);
  const lines = [
    `Google Split: ${split.title}`,
    `Total: ${formatMoney(split.totalAmountMinor, currencySymbol)} (${split.splitMode} split)`,
    `Date: ${split.splitDate}`,
    ...(split.note ? [`Note: ${split.note}`] : []),
    '',
    ...participants.map((p) => {
      const remaining = getParticipantRemainingMinor(p);
      const paid = getParticipantPaidMinor(p);
      const status = p.isSelf
        ? 'Paid'
        : remaining === 0
          ? 'Settled'
          : paid > 0
            ? `Partial (${formatMoney(paid, currencySymbol)} paid, ${formatMoney(remaining, currencySymbol)} left)`
            : 'Pending';
      return `- ${p.name}: ${formatMoney(p.shareMinor, currencySymbol)} (${status})`;
    }),
  ];
  return lines.join('\n');
}

export function getPreviousMonthKey(today = todayIso()): string {
  const [y, m] = today.split('-').map(Number);
  const dt = new Date(y, m - 2, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function getNextMonthKey(today = todayIso()): string {
  const [y, m] = today.split('-').map(Number);
  const dt = new Date(y, m, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function getParticipantPaidMinor(p: SplitParticipant): number {
  if (typeof p.paidMinor === 'number' && !Number.isNaN(p.paidMinor)) {
    return Math.max(0, Math.min(p.shareMinor, p.paidMinor));
  }
  return p.isPaid ? p.shareMinor : 0;
}

export function getParticipantRemainingMinor(p: SplitParticipant): number {
  return Math.max(0, p.shareMinor - getParticipantPaidMinor(p));
}

export function getPaydayCycleForDate(
  cycles: PaydayCycle[],
  isoDate: string,
): PaydayCycle | null {
  const eligible = cycles
    .filter((c) => !c.isDeleted && c.paydayDate <= isoDate)
    .sort((a, b) => b.paydayDate.localeCompare(a.paydayDate));
  return eligible[0] ?? null;
}

export interface PendingSplitItem {
  split: ExpenseSplit;
  participant: SplitParticipant;
  paidMinor: number;
  remainingMinor: number;
  isLastMonth: boolean;
}

export function getPendingSplitItems(
  splits: ExpenseSplit[],
  today = todayIso(),
): PendingSplitItem[] {
  const prevMonthKey = getPreviousMonthKey(today);
  const items: PendingSplitItem[] = [];

  for (const split of splits) {
    if (split.isDeleted) continue;
    const isLastMonth = split.splitDate.startsWith(prevMonthKey);
    const participants = parseSplitParticipants(split.participantsJson);
    for (const participant of participants) {
      if (participant.isSelf) continue;
      const paidMinor = getParticipantPaidMinor(participant);
      const remainingMinor = getParticipantRemainingMinor(participant);
      if (remainingMinor > 0) {
        items.push({
          split,
          participant,
          paidMinor,
          remainingMinor,
          isLastMonth,
        });
      }
    }
  }

  return items.sort((a, b) => b.split.splitDate.localeCompare(a.split.splitDate));
}

export function getLastMonthUnpaidSplits(
  splits: ExpenseSplit[],
  today = todayIso(),
): PendingSplitItem[] {
  return getPendingSplitItems(splits, today).filter((item) => item.isLastMonth);
}
