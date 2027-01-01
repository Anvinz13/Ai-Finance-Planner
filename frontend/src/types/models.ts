export type DateFormatOption = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';
export type SpendBucket = 'Needs' | 'Wants';
export type BillKind = 'Bill' | 'Need';
export type BillCategory =
  | 'Rent'
  | 'EMI'
  | 'Recharge'
  | 'Money Borrowed'
  | 'Google Split'
  | 'Split'
  | 'Groceries'
  | 'Household'
  | 'Health'
  | 'Transport'
  | 'Personal Care'
  | 'Utilities'
  | 'Other';
export type BillRepeat = 'None' | 'Monthly' | 'Weekly' | (string & {});
export type SplitMode = 'Equal' | 'Custom';
export type SplitSourceType = 'Manual' | 'FoodBill' | 'Spend' | 'Bill' | 'Petrol';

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
  foodBudgetMinor: number;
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
  kind?: BillKind;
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

export interface FoodMenuItem {
  id: string;
  name: string;
  category: string;
  priceMinor: number;
  updatedAtUtc: string;
  isDeleted: boolean;
}

export interface FoodBillLineItem {
  itemId: string;
  name: string;
  unitPriceMinor: number;
  quantity: number;
  lineTotalMinor: number;
}

export interface FoodBill {
  id: string;
  billNumber: string;
  itemsJson: string;
  totalAmountMinor: number;
  bucket: SpendBucket;
  billDate: string; // YYYY-MM-DD
  note: string | null;
  spendEntryId: string | null;
  paydayCycleId: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  isDeleted: boolean;
}

export interface PetrolExpense {
  id: string;
  spendEntryId: string | null;
  amountMinor: number;
  liters: number | null;
  pricePerLiterMinor: number | null;
  odometerKm: number | null;
  stationName: string | null;
  vehicleName: string | null;
  expenseDate: string; // YYYY-MM-DD
  note: string | null;
  paydayCycleId: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  isDeleted: boolean;
}

export interface SplitParticipant {
  id: string;
  name: string;
  upiId: string | null;
  shareMinor: number;
  paidMinor?: number;
  paidDate?: string | null;
  isPaid: boolean;
  isSelf: boolean;
}

export interface ExpenseSplit {
  id: string;
  title: string;
  totalAmountMinor: number;
  splitMode: SplitMode;
  paidBy: string;
  participantsJson: string;
  sourceType: SplitSourceType;
  sourceId: string | null;
  bucket?: SpendBucket;
  note?: string | null;
  splitDate: string; // YYYY-MM-DD
  createdAtUtc: string;
  updatedAtUtc: string;
  isDeleted: boolean;
}

export interface SpendTemplate {
  id: string;
  name: string;
  amountMinor: number;
  bucket: SpendBucket;
  category: string;
  note: string | null;
  usageCount: number;
  updatedAtUtc: string;
  isDeleted: boolean;
}

export type WishlistPriority = 'High' | 'Medium' | 'Low';

export interface WishlistItem {
  id: string;
  name: string;
  category: string;
  estimatedPriceMinor: number;
  bucket: SpendBucket;
  priority: WishlistPriority;
  storeOrLink: string | null;
  note: string | null;
  isPurchased: boolean;
  purchasedDate: string | null;
  spendEntryId: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  isDeleted: boolean;
}

export type VehicleServiceType =
  | 'Service / Oil Change'
  | 'Insurance'
  | 'PUC / Fitness'
  | 'Tyres / Battery'
  | 'Repair'
  | 'Other';

export interface VehicleCareRecord {
  id: string;
  spendEntryId: string | null;
  vehicleName: string;
  serviceType: VehicleServiceType;
  amountMinor: number;
  odometerKm: number | null;
  serviceDate: string; // YYYY-MM-DD
  nextDueDate: string | null; // YYYY-MM-DD
  nextDueOdometerKm: number | null;
  note: string | null;
  paydayCycleId: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  isDeleted: boolean;
}

export type MoneyAdditionSource =
  | 'Lent Returned'
  | 'Family / Friend'
  | 'Gift'
  | 'Refund'
  | 'Other';

export type MoneyAdditionBucket = 'Needs' | 'Wants' | 'Savings';

export interface MoneyAddition {
  id: string;
  paydayCycleId: string | null;
  amountMinor: number;
  source: MoneyAdditionSource | (string & {});
  fromPerson: string | null;
  bucket: MoneyAdditionBucket;
  receivedDate: string; // YYYY-MM-DD
  note: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  isDeleted: boolean;
}

export type SyncEntityType =
  | 'settings'
  | 'paydayCycles'
  | 'spendEntries'
  | 'bills'
  | 'savingGoals'
  | 'dailyLimitOverrides'
  | 'foodMenuItems'
  | 'foodBills'
  | 'petrolExpenses'
  | 'expenseSplits'
  | 'spendTemplates'
  | 'wishlistItems'
  | 'vehicleCareRecords'
  | 'moneyAdditions';

export interface SyncOutboxItem {
  id: string;
  entityType: SyncEntityType;
  entityId: string;
  payload: unknown;
  queuedAtUtc: string;
}

export interface PaydayPlanDraft {
  step: number;
  salaryText: string;
  paydayDate: string;
  needsPctText: string;
  wantsPctText: string;
  savingsPctText: string;
  dailyLimitText: string;
  warnSkip: boolean;
}
