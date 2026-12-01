import type {
  Bill,
  DailyLimitOverride,
  PaydayCycle,
  SavingGoal,
  SpendEntry,
  SyncEntityType,
  SyncOutboxItem,
  UserSettings,
} from '../types/models';

const DB_NAME = 'ai-finance-planner-db';
const DB_VERSION = 1;

const STORES = [
  'settings',
  'paydayCycles',
  'spendEntries',
  'bills',
  'savingGoals',
  'dailyLimitOverrides',
  'syncOutbox',
  'syncMeta',
] as const;

type StoreName = (typeof STORES)[number];

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      for (const store of STORES) {
        if (!db.objectStoreNames.contains(store)) {
          db.createObjectStore(store, { keyPath: 'id' });
        }
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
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
  nightCheckHour: 21,
  updatedAtUtc: new Date(0).toISOString(),
};

export async function getSettings(): Promise<UserSettings> {
  const all = await getAllFromStore<UserSettings>('settings');
  return all[0] ?? DEFAULT_SETTINGS;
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
}

export async function loadLocalSnapshot(): Promise<LocalSnapshot> {
  const [settings, paydayCycles, spendEntries, bills, savingGoals, dailyLimitOverrides] =
    await Promise.all([
      getSettings(),
      getAllActive<PaydayCycle>('paydayCycles'),
      getAllActive<SpendEntry>('spendEntries'),
      getAllActive<Bill>('bills'),
      getAllActive<SavingGoal>('savingGoals'),
      getAllActive<DailyLimitOverride>('dailyLimitOverrides'),
    ]);

  return {
    settings,
    paydayCycles,
    spendEntries,
    bills,
    savingGoals,
    dailyLimitOverrides,
  };
}
