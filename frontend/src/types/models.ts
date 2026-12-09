export type DateFormatOption = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';
export type SpendBucket = 'Needs' | 'Wants';
export type BillCategory = 'Rent' | 'EMI' | 'Recharge' | 'Split' | 'Other';
export type BillRepeat = 'None' | 'Monthly' | 'Weekly';

export interface UserSettings {
  id: string;
  currencyCode: string;
  currencySymbol: string;
  dateFormat: DateFormatOption;
  needsPercent: number;
  wantsPercent: number;
  savingsPercent: number;
  baseDailyLimitMinor: number | null;
  weekendDailyLimitMinor: number | null;
  nightCheckHour: number;
  updatedAtUtc: string;
}

export interface PaydayCycle {
  id: string;
  paydayDate: string; // YYYY-MM-DD
  salaryMinor: number;
  needsPercent: number;
  wantsPercent: number;
  savingsPercent: number;
  needsAmountMinor: number;
  wantsAmountMinor: number;
  savingsAmountMinor: number;
  wizardCompleted: boolean;
  wizardSkipped: boolean;
  updatedAtUtc: string;
  isDeleted: boolean;
}

export interface SpendEntry {
  id: string;
  paydayCycleId: string | null;
  amountMinor: number;
  bucket: SpendBucket;
  category: string;
  note: string | null;
  spendDate: string; // YYYY-MM-DD
  isNoSpend: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
  isDeleted: boolean;
}

export interface Bill {
  id: string;
  name: string;
  category: BillCategory;
  amountMinor: number;
  dueDate: string; // YYYY-MM-DD
  repeat: BillRepeat;
  isPaid: boolean;
  paidDate: string | null;
  paydayCycleId: string | null;
  updatedAtUtc: string;
  isDeleted: boolean;
}

export interface SavingGoal {
  id: string;
  name: string;
  targetAmountMinor: number;
  savedAmountMinor: number;
  targetDate: string; // YYYY-MM-DD
  linkedToSavingsShare: boolean;
  updatedAtUtc: string;
  isDeleted: boolean;
}

export interface DailyLimitOverride {
  id: string;
  date: string; // YYYY-MM-DD
  limitMinor: number;
  reason: string | null;
  updatedAtUtc: string;
  isDeleted: boolean;
}

export type SyncEntityType =
  | 'settings'
  | 'paydayCycles'
  | 'spendEntries'
  | 'bills'
  | 'savingGoals'
  | 'dailyLimitOverrides';

export interface SyncOutboxItem {
  id: string;
  entityType: SyncEntityType;
  entityId: string;
  payload: unknown;
  queuedAtUtc: string;
}
