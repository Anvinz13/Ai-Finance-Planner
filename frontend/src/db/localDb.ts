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

const DB_NAME = 'ai-finance-planner-db';
const DB_VERSION = 5;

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

let dbPromise: Promise<IDBDatabase> | null = null;

const OPEN_DB_TIMEOUT_MS = 4000;
const BLOCKED_DB_TIMEOUT_MS = 1500;

function ensureObjectStores(db: IDBDatabase): void {
  for (const store of STORES) {
    if (!db.objectStoreNames.contains(store)) {
      db.createObjectStore(store, { keyPath: 'id' });
    }
  }
}

function hasMissingStores(db: IDBDatabase): boolean {
  return STORES.some((store) => !db.objectStoreNames.contains(store));
}

function openWithVersion(version?: number): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser context'));
      return;
    }

    let settled = false;
    let blockedTimer: number | undefined;
    const overallTimer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error('Timed out opening local IndexedDB storage'));
    }, OPEN_DB_TIMEOUT_MS);

    const cleanupTimers = () => {
      window.clearTimeout(overallTimer);
      if (blockedTimer !== undefined) {
        window.clearTimeout(blockedTimer);
      }
    };

    const request =
      version !== undefined ? indexedDB.open(DB_NAME, version) : indexedDB.open(DB_NAME);

    request.onupgradeneeded = () => {
      ensureObjectStores(request.result);
    };

    request.onblocked = () => {
      if (blockedTimer !== undefined) return;
      blockedTimer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanupTimers();
        reject(new Error('IndexedDB upgrade blocked by another open tab'));
      }, BLOCKED_DB_TIMEOUT_MS);
    };

    request.onsuccess = () => {
      if (settled) {
        request.result.close();
        return;
      }
      settled = true;
      cleanupTimers();

      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      db.onclose = () => {
        dbPromise = null;
      };

      // Self-heal if an existing database version lacks newly added object stores.
      if (hasMissingStores(db)) {
        const nextVersion = db.version + 1;
        db.close();
        openWithVersion(nextVersion).then(resolve, reject);
        return;
      }

      resolve(db);
    };

    request.onerror = () => {
      if (settled) return;
      settled = true;
      cleanupTimers();

      if (request.error?.name === 'VersionError' && version !== undefined) {
        openWithVersion().then(resolve, reject);
        return;
      }

      reject(request.error ?? new Error('Failed to open local IndexedDB storage'));
    };
  });
}

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = openWithVersion(DB_VERSION).catch((err) => {
    dbPromise = null;
    throw err;
  });

  return dbPromise;
}

async function getAllFromStore<T>(storeName: StoreName): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

async function putInStore<T>(storeName: StoreName, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteFromStore(storeName: StoreName, id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export const DEFAULT_SETTINGS: UserSettings = {
  id: '00000000-0000-0000-0000-000000000001',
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

const DEFAULT_FOOD_MENU_ITEMS: Omit<FoodMenuItem, 'updatedAtUtc' | 'isDeleted'>[] = [
  { id: '10000000-0000-0000-0000-000000000001', name: 'Breakfast / Tiffin', category: 'Meals', priceMinor: 8000 },
  { id: '10000000-0000-0000-0000-000000000002', name: 'Lunch Meal', category: 'Meals', priceMinor: 15000 },
  { id: '10000000-0000-0000-0000-000000000003', name: 'Dinner Meal', category: 'Meals', priceMinor: 18000 },
  { id: '10000000-0000-0000-0000-000000000004', name: 'Tea / Coffee', category: 'Drinks', priceMinor: 4000 },
  { id: '10000000-0000-0000-0000-000000000005', name: 'Snacks', category: 'Snacks', priceMinor: 6000 },
  { id: '10000000-0000-0000-0000-000000000006', name: 'Takeout / Dining', category: 'Dining', priceMinor: 35000 },
];

export async function getSettings(): Promise<UserSettings> {
  const all = await getAllFromStore<UserSettings>('settings');
  return all[0] ? { ...DEFAULT_SETTINGS, ...all[0] } : DEFAULT_SETTINGS;
}

export async function saveLocalRecord<T extends { id: string }>(
  entityType: SyncEntityType,
  record: T,
  queueForSync = true,
): Promise<void> {
  await putInStore(entityType, record);
  if (queueForSync) {
    const outboxItem: SyncOutboxItem = {
      id: `${entityType}:${record.id}`,
      entityType,
      entityId: record.id,
      payload: record,
      queuedAtUtc: new Date().toISOString(),
    };
    await putInStore('syncOutbox', outboxItem);
  }
}

export async function getAllActive<T extends { isDeleted?: boolean }>(
  entityType: Exclude<SyncEntityType, 'settings'>,
): Promise<T[]> {
  const rows = await getAllFromStore<T>(entityType);
  return rows.filter((r) => !r.isDeleted);
}

export async function getOutboxItems(): Promise<SyncOutboxItem[]> {
  return getAllFromStore<SyncOutboxItem>('syncOutbox');
}

export async function removeOutboxItem(id: string): Promise<void> {
  await deleteFromStore('syncOutbox', id);
}

export async function getLastSyncTime(): Promise<string | null> {
  const rows = await getAllFromStore<{ id: string; value: string }>('syncMeta');
  return rows.find((r) => r.id === 'lastSyncedAtUtc')?.value ?? null;
}

export async function setLastSyncTime(isoUtc: string): Promise<void> {
  await putInStore('syncMeta', { id: 'lastSyncedAtUtc', value: isoUtc });
}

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

async function ensureDefaultFoodMenu(): Promise<void> {
  const meta = await getAllFromStore<{ id: string; value: string }>('syncMeta');
  if (meta.some((m) => m.id === 'foodMenuSeeded')) return;

  const existing = await getAllFromStore<FoodMenuItem>('foodMenuItems');
  if (existing.length === 0) {
    const now = new Date(0).toISOString();
    for (const item of DEFAULT_FOOD_MENU_ITEMS) {
      await putInStore('foodMenuItems', {
        ...item,
        updatedAtUtc: now,
        isDeleted: false,
      });
    }
  }
  await putInStore('syncMeta', { id: 'foodMenuSeeded', value: 'true' });
}

export async function loadLocalSnapshot(): Promise<LocalSnapshot> {
  await ensureDefaultFoodMenu();

  const [
    settings,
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
    getSettings(),
    getAllActive<PaydayCycle>('paydayCycles'),
    getAllActive<SpendEntry>('spendEntries'),
    getAllActive<Bill>('bills'),
    getAllActive<SavingGoal>('savingGoals'),
    getAllActive<DailyLimitOverride>('dailyLimitOverrides'),
    getAllActive<FoodMenuItem>('foodMenuItems'),
    getAllActive<FoodBill>('foodBills'),
    getAllActive<PetrolExpense>('petrolExpenses'),
    getAllActive<ExpenseSplit>('expenseSplits'),
    getAllActive<SpendTemplate>('spendTemplates'),
    getAllActive<WishlistItem>('wishlistItems'),
    getAllActive<VehicleCareRecord>('vehicleCareRecords'),
    getAllActive<MoneyAddition>('moneyAdditions'),
  ]);

  return {
    settings,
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
  };
}

const PAYDAY_DRAFT_STORAGE_KEY = 'ai-finance-planner:paydayDraft';

/** Loads an in-progress Payday Plan draft from localStorage, if valid. */
export function loadPaydayDraft(): PaydayPlanDraft | null {
  try {
    const raw = window.localStorage.getItem(PAYDAY_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PaydayPlanDraft>;
    if (
      typeof parsed.step !== 'number' ||
      parsed.step < 1 ||
      parsed.step > 5 ||
      typeof parsed.salaryText !== 'string' ||
      typeof parsed.paydayDate !== 'string' ||
      typeof parsed.needsPctText !== 'string' ||
      typeof parsed.wantsPctText !== 'string' ||
      typeof parsed.savingsPctText !== 'string' ||
      typeof parsed.dailyLimitText !== 'string'
    ) {
      return null;
    }
    return {
      step: parsed.step,
      salaryText: parsed.salaryText,
      paydayDate: parsed.paydayDate,
      needsPctText: parsed.needsPctText,
      wantsPctText: parsed.wantsPctText,
      savingsPctText: parsed.savingsPctText,
      dailyLimitText: parsed.dailyLimitText,
      warnSkip: Boolean(parsed.warnSkip),
    };
  } catch {
    return null;
  }
}

/** Persists the in-progress Payday Plan draft to localStorage. */
export function savePaydayDraft(draft: PaydayPlanDraft): void {
  try {
    window.localStorage.setItem(PAYDAY_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage errors (e.g. private browsing quota)
  }
}

/** Clears the in-progress Payday Plan draft from localStorage. */
export function clearPaydayDraft(): void {
  try {
    window.localStorage.removeItem(PAYDAY_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
