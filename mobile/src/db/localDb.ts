import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  Bill,
  DailyLimitOverride,
  ExpenseSplit,
  FoodBill,
  FoodMenuItem,
  MoneyAddition,
  PaydayCycle,
  PaydayPlanDraft,
  PetrolExpense,
  SavingGoal,
  SpendEntry,
  SpendTemplate,
  SyncEntityType,
  SyncOutboxItem,
  UserSettings,
  VehicleCareRecord,
  WishlistItem,
} from '../types/models';
import { generateId } from '../utils/id';

const KEY_PREFIX = '@afp_v2:';

const STORES = [
  'settings',
  'paydayCycles',
  'spendEntries',
  'bills',
  'savingGoals',
  'dailyLimitOverrides',
  'foodMenuItems',
  'foodBills',
  'petrolExpenses',
  'expenseSplits',
  'spendTemplates',
  'wishlistItems',
  'vehicleCareRecords',
  'moneyAdditions',
  'syncOutbox',
  'syncMeta',
] as const;

type StoreName = (typeof STORES)[number];

function storeKey(name: StoreName): string {
  return `${KEY_PREFIX}${name}`;
}

export const DEFAULT_SETTINGS: UserSettings = {
  id: '11111111-1111-1111-1111-111111111111',
  currencyCode: 'INR',
  currencySymbol: '₹',
  dateFormat: 'DD/MM/YYYY',
  needsPercent: 50,
  wantsPercent: 30,
  savingsPercent: 20,
  baseDailyLimitMinor: null,
  weekendDailyLimitMinor: null,
  foodBudgetMinor: 0,
  nightCheckHour: 21,
  updatedAtUtc: new Date(0).toISOString(),
};

export interface LocalSnapshot {
  settings: UserSettings;
  paydayCycles: PaydayCycle[];
  spendEntries: SpendEntry[];
  bills: Bill[];
  savingGoals: SavingGoal[];
  dailyLimitOverrides: DailyLimitOverride[];
  foodMenuItems: FoodMenuItem[];
  foodBills: FoodBill[];
  petrolExpenses: PetrolExpense[];
  expenseSplits: ExpenseSplit[];
  spendTemplates: SpendTemplate[];
  wishlistItems: WishlistItem[];
  vehicleCareRecords: VehicleCareRecord[];
  moneyAdditions: MoneyAddition[];
}

async function readStoreMap<T extends { id: string }>(store: StoreName): Promise<Record<string, T>> {
  try {
    const raw = await AsyncStorage.getItem(storeKey(store));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, T>;
    }
    return {};
  } catch {
    return {};
  }
}

async function writeStoreMap<T extends { id: string }>(
  store: StoreName,
  map: Record<string, T>,
): Promise<void> {
  await AsyncStorage.setItem(storeKey(store), JSON.stringify(map));
}

async function readStoreList<T extends { id: string }>(store: StoreName): Promise<T[]> {
  const map = await readStoreMap<T>(store);
  return Object.values(map);
}

export async function loadLocalSnapshot(): Promise<LocalSnapshot> {
  const [
    settingsList,
    paydayCycles,
    spendEntries,
    bills,
    savingGoals,
    dailyLimitOverrides,
    foodMenuItems,
    foodBills,
    petrolExpenses,
    expenseSplits,
    spendTemplates,
    wishlistItems,
    vehicleCareRecords,
    moneyAdditions,
  ] = await Promise.all([
    readStoreList<UserSettings>('settings'),
    readStoreList<PaydayCycle>('paydayCycles'),
    readStoreList<SpendEntry>('spendEntries'),
    readStoreList<Bill>('bills'),
    readStoreList<SavingGoal>('savingGoals'),
    readStoreList<DailyLimitOverride>('dailyLimitOverrides'),
    readStoreList<FoodMenuItem>('foodMenuItems'),
    readStoreList<FoodBill>('foodBills'),
    readStoreList<PetrolExpense>('petrolExpenses'),
    readStoreList<ExpenseSplit>('expenseSplits'),
    readStoreList<SpendTemplate>('spendTemplates'),
    readStoreList<WishlistItem>('wishlistItems'),
    readStoreList<VehicleCareRecord>('vehicleCareRecords'),
    readStoreList<MoneyAddition>('moneyAdditions'),
  ]);

  return {
    settings: settingsList[0] ?? DEFAULT_SETTINGS,
    paydayCycles: paydayCycles.filter((x) => !x.isDeleted),
    spendEntries: spendEntries.filter((x) => !x.isDeleted),
    bills: bills.filter((x) => !x.isDeleted),
    savingGoals: savingGoals.filter((x) => !x.isDeleted),
    dailyLimitOverrides: dailyLimitOverrides.filter((x) => !x.isDeleted),
    foodMenuItems: foodMenuItems.filter((x) => !x.isDeleted),
    foodBills: foodBills.filter((x) => !x.isDeleted),
    petrolExpenses: petrolExpenses.filter((x) => !x.isDeleted),
    expenseSplits: expenseSplits.filter((x) => !x.isDeleted),
    spendTemplates: spendTemplates.filter((x) => !x.isDeleted),
    wishlistItems: wishlistItems.filter((x) => !x.isDeleted),
    vehicleCareRecords: vehicleCareRecords.filter((x) => !x.isDeleted),
    moneyAdditions: moneyAdditions.filter((x) => !x.isDeleted),
  };
}

export async function saveLocalRecord<T extends { id: string }>(
  entityType: SyncEntityType,
  record: T,
  queueForSync = true,
): Promise<void> {
  const storeMap = await readStoreMap<T>(entityType);
  storeMap[record.id] = record;
  await writeStoreMap(entityType, storeMap);

  if (queueForSync) {
    const outboxMap = await readStoreMap<SyncOutboxItem>('syncOutbox');
    // Deduplicate by entityType + entityId so rapid edits don't create duplicate outbox entries
    const existingEntry = Object.values(outboxMap).find(
      (item) => item.entityType === entityType && item.entityId === record.id,
    );
    const outboxId = existingEntry?.id ?? generateId();
    outboxMap[outboxId] = {
      id: outboxId,
      entityType,
      entityId: record.id,
      payload: record,
      queuedAtUtc: new Date().toISOString(),
    };
    await writeStoreMap('syncOutbox', outboxMap);
  }
}

export async function getOutboxItems(): Promise<SyncOutboxItem[]> {
  return readStoreList<SyncOutboxItem>('syncOutbox');
}

export async function removeOutboxItem(id: string): Promise<void> {
  const outboxMap = await readStoreMap<SyncOutboxItem>('syncOutbox');
  delete outboxMap[id];
  await writeStoreMap('syncOutbox', outboxMap);
}

interface SyncMetaRecord {
  id: string;
  value: string;
}

export async function getLastSyncTime(): Promise<string | null> {
  const metaMap = await readStoreMap<SyncMetaRecord>('syncMeta');
  return metaMap['lastSyncTime']?.value ?? null;
}

export async function setLastSyncTime(isoUtc: string): Promise<void> {
  const metaMap = await readStoreMap<SyncMetaRecord>('syncMeta');
  metaMap['lastSyncTime'] = { id: 'lastSyncTime', value: isoUtc };
  await writeStoreMap('syncMeta', metaMap);
}

import type { InitialBalanceConfig } from '../domain/finance';
import type { SpendBucket } from '../types/models';

const PAYDAY_DRAFT_KEY = `${KEY_PREFIX}payday_draft`;
const THEME_MODE_KEY = `${KEY_PREFIX}theme_mode`;
const API_URL_KEY = `${KEY_PREFIX}api_url`;
const PUSH_DAYS_KEY = `${KEY_PREFIX}notify_days_before`;
const NOTIFY_ENABLED_KEY = `${KEY_PREFIX}notify_enabled`;
const INITIAL_BALANCE_KEY = `${KEY_PREFIX}initial_balance`;
const BALANCE_VERIFIED_KEY = `${KEY_PREFIX}balance_verified_at`;
const CUSTOM_TILES_KEY = `${KEY_PREFIX}custom_spend_tiles`;

export interface CustomSpendPreset {
  id: string;
  label: string;
  bucket: SpendBucket;
}

export async function loadInitialBalance(): Promise<InitialBalanceConfig | null> {
  try {
    const raw = await AsyncStorage.getItem(INITIAL_BALANCE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<InitialBalanceConfig>;
    if (typeof parsed.amountMinor === 'number' && typeof parsed.setDate === 'string') {
      return parsed as InitialBalanceConfig;
    }
  } catch {
    // Ignore
  }
  return null;
}

export async function saveInitialBalance(cfg: InitialBalanceConfig | null): Promise<void> {
  if (!cfg) {
    await AsyncStorage.removeItem(INITIAL_BALANCE_KEY);
  } else {
    await AsyncStorage.setItem(INITIAL_BALANCE_KEY, JSON.stringify(cfg));
  }
}

export async function loadBalanceVerifiedAt(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(BALANCE_VERIFIED_KEY);
  } catch {
    return null;
  }
}

export async function saveBalanceVerifiedAt(iso: string): Promise<void> {
  await AsyncStorage.setItem(BALANCE_VERIFIED_KEY, iso);
}

export async function loadCustomSpendPresets(): Promise<CustomSpendPreset[]> {
  try {
    const raw = await AsyncStorage.getItem(CUSTOM_TILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomSpendPreset[]) : [];
  } catch {
    return [];
  }
}

export async function saveCustomSpendPresets(items: CustomSpendPreset[]): Promise<void> {
  await AsyncStorage.setItem(CUSTOM_TILES_KEY, JSON.stringify(items));
}

export async function loadPaydayDraft(): Promise<PaydayPlanDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(PAYDAY_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PaydayPlanDraft>;
    if (typeof parsed.step !== 'number' || parsed.step < 1 || parsed.step > 5) return null;
    return parsed as PaydayPlanDraft;
  } catch {
    return null;
  }
}

export async function savePaydayDraft(draft: PaydayPlanDraft): Promise<void> {
  try {
    await AsyncStorage.setItem(PAYDAY_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage error
  }
}

export async function clearPaydayDraft(): Promise<void> {
  try {
    await AsyncStorage.removeItem(PAYDAY_DRAFT_KEY);
  } catch {
    // Ignore storage error
  }
}

export type ThemePreference = 'light' | 'dark' | 'system';

export async function loadThemePreference(): Promise<ThemePreference> {
  try {
    const saved = await AsyncStorage.getItem(THEME_MODE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {
    // Ignore
  }
  return 'system';
}

export async function saveThemePreference(mode: ThemePreference): Promise<void> {
  try {
    await AsyncStorage.setItem(THEME_MODE_KEY, mode);
  } catch {
    // Ignore
  }
}

export const DEFAULT_API_BASE_URL = 'http://10.0.2.2:5288';

export async function loadApiBaseUrl(): Promise<string> {
  try {
    const saved = await AsyncStorage.getItem(API_URL_KEY);
    if (saved && saved.trim()) return saved.trim().replace(/\/+$/, '');
  } catch {
    // Ignore
  }
  return DEFAULT_API_BASE_URL;
}

export async function saveApiBaseUrl(url: string): Promise<string> {
  const normalized = url.trim().replace(/\/+$/, '') || DEFAULT_API_BASE_URL;
  await AsyncStorage.setItem(API_URL_KEY, normalized);
  return normalized;
}

export async function loadNotificationPrefs(): Promise<{ enabled: boolean; daysBeforeDue: number }> {
  try {
    const [enabledRaw, daysRaw] = await Promise.all([
      AsyncStorage.getItem(NOTIFY_ENABLED_KEY),
      AsyncStorage.getItem(PUSH_DAYS_KEY),
    ]);
    return {
      enabled: enabledRaw === 'true',
      daysBeforeDue: daysRaw ? Math.max(0, Math.min(7, Number(daysRaw) || 1)) : 1,
    };
  } catch {
    return { enabled: false, daysBeforeDue: 1 };
  }
}

export async function saveNotificationPrefs(enabled: boolean, daysBeforeDue: number): Promise<void> {
  await Promise.all([
    AsyncStorage.setItem(NOTIFY_ENABLED_KEY, enabled ? 'true' : 'false'),
    AsyncStorage.setItem(PUSH_DAYS_KEY, String(Math.max(0, Math.min(7, daysBeforeDue)))),
  ]);
}
