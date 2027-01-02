import NetInfo from '@react-native-community/netinfo';
import {
  getLastSyncTime,
  getOutboxItems,
  loadApiBaseUrl,
  loadLocalSnapshot,
  removeOutboxItem,
  saveLocalRecord,
  setLastSyncTime,
} from './localDb';
import type {
  Bill,
  DailyLimitOverride,
  ExpenseSplit,
  FoodBill,
  FoodMenuItem,
  MoneyAddition,
  PaydayCycle,
  PetrolExpense,
  SavingGoal,
  SpendEntry,
  SpendTemplate,
  UserSettings,
  VehicleCareRecord,
  WishlistItem,
} from '../types/models';

const REQUEST_TIMEOUT_MS = 12_000;

interface SyncServerResponse {
  settings: UserSettings | null;
  paydayCycles: PaydayCycle[];
  spendEntries: SpendEntry[];
  bills: Bill[];
  savingGoals: SavingGoal[];
  dailyLimitOverrides: DailyLimitOverride[];
  foodMenuItems?: FoodMenuItem[];
  foodBills?: FoodBill[];
  petrolExpenses?: PetrolExpense[];
  expenseSplits?: ExpenseSplit[];
  spendTemplates?: SpendTemplate[];
  wishlistItems?: WishlistItem[];
  vehicleCareRecords?: VehicleCareRecord[];
  moneyAdditions?: MoneyAddition[];
  serverTimestampUtc: string;
}

let inFlightSync: Promise<{ ok: boolean; message: string }> | null = null;

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function isValidApiUrl(url: string): boolean {
  const trimmed = url.trim();
  return /^https?:\/\/[a-zA-Z0-9._-]+(:\d{1,5})?(\/.*)?$/.test(trimmed);
}

export async function checkApiHealth(apiBase?: string): Promise<{ ok: boolean; message: string }> {
  const net = await NetInfo.fetch();
  if (!net.isConnected) {
    return { ok: false, message: 'No network connection' };
  }
  const base = (apiBase ?? (await loadApiBaseUrl())).replace(/\/+$/, '');
  try {
    const res = await fetchWithTimeout(`${base}/api/health`, { method: 'GET' }, 6000);
    if (!res.ok) return { ok: false, message: `Server returned HTTP ${res.status}` };
    return { ok: true, message: 'Connected to backend API' };
  } catch {
    return { ok: false, message: 'Server unreachable — check API URL and network' };
  }
}

export function syncWithServer(): Promise<{ ok: boolean; message: string }> {
  if (inFlightSync) return inFlightSync;
  inFlightSync = performSync().finally(() => {
    inFlightSync = null;
  });
  return inFlightSync;
}

async function performSync(): Promise<{ ok: boolean; message: string }> {
  const net = await NetInfo.fetch();
  if (!net.isConnected) {
    return { ok: false, message: 'Offline — saved on this device' };
  }

  const apiBase = await loadApiBaseUrl();

  try {
    const outbox = await getOutboxItems();
    if (outbox.length > 0) {
      const snapshot = await loadLocalSnapshot();
      const pushRes = await fetchWithTimeout(`${apiBase}/api/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          settings: snapshot.settings,
          paydayCycles: outbox.filter((i) => i.entityType === 'paydayCycles').map((i) => i.payload),
          spendEntries: outbox.filter((i) => i.entityType === 'spendEntries').map((i) => i.payload),
          bills: outbox.filter((i) => i.entityType === 'bills').map((i) => i.payload),
          savingGoals: outbox.filter((i) => i.entityType === 'savingGoals').map((i) => i.payload),
          dailyLimitOverrides: outbox
            .filter((i) => i.entityType === 'dailyLimitOverrides')
            .map((i) => i.payload),
          foodMenuItems: outbox.filter((i) => i.entityType === 'foodMenuItems').map((i) => i.payload),
          foodBills: outbox.filter((i) => i.entityType === 'foodBills').map((i) => i.payload),
          petrolExpenses: outbox
            .filter((i) => i.entityType === 'petrolExpenses')
            .map((i) => i.payload),
          expenseSplits: outbox.filter((i) => i.entityType === 'expenseSplits').map((i) => i.payload),
          spendTemplates: outbox
            .filter((i) => i.entityType === 'spendTemplates')
            .map((i) => i.payload),
          wishlistItems: outbox.filter((i) => i.entityType === 'wishlistItems').map((i) => i.payload),
          vehicleCareRecords: outbox
            .filter((i) => i.entityType === 'vehicleCareRecords')
            .map((i) => i.payload),
          moneyAdditions: outbox
            .filter((i) => i.entityType === 'moneyAdditions')
            .map((i) => i.payload),
          serverTimestampUtc: new Date().toISOString(),
        }),
      });

      if (!pushRes.ok) {
        return { ok: false, message: 'Sync failed — will retry' };
      }

      for (const item of outbox) {
        await removeOutboxItem(item.id);
      }
    }

    const since = await getLastSyncTime();
    const pullUrl = since
      ? `${apiBase}/api/sync?since=${encodeURIComponent(since)}`
      : `${apiBase}/api/sync`;

    const pullRes = await fetchWithTimeout(pullUrl);
    if (!pullRes.ok) {
      return { ok: false, message: 'Could not reach server' };
    }

    const data = (await pullRes.json()) as SyncServerResponse;
    if (data.settings) await saveLocalRecord('settings', data.settings, false);
    for (const c of data.paydayCycles) await saveLocalRecord('paydayCycles', c, false);
    for (const s of data.spendEntries) await saveLocalRecord('spendEntries', s, false);
    if (data.bills.length > 0) {
      const localBills = (await loadLocalSnapshot()).bills;
      const localKindById = new Map(localBills.map((lb) => [lb.id, lb.kind]));
      for (const b of data.bills) {
        const localKind = localKindById.get(b.id);
        const merged = b.kind === undefined && localKind ? { ...b, kind: localKind } : b;
        await saveLocalRecord('bills', merged, false);
      }
    }
    for (const g of data.savingGoals) await saveLocalRecord('savingGoals', g, false);
    for (const o of data.dailyLimitOverrides) await saveLocalRecord('dailyLimitOverrides', o, false);
    for (const f of data.foodMenuItems ?? []) await saveLocalRecord('foodMenuItems', f, false);
    for (const fb of data.foodBills ?? []) await saveLocalRecord('foodBills', fb, false);
    for (const p of data.petrolExpenses ?? []) await saveLocalRecord('petrolExpenses', p, false);
    for (const sp of data.expenseSplits ?? []) await saveLocalRecord('expenseSplits', sp, false);
    for (const st of data.spendTemplates ?? []) await saveLocalRecord('spendTemplates', st, false);
    for (const wi of data.wishlistItems ?? []) await saveLocalRecord('wishlistItems', wi, false);
    for (const vc of data.vehicleCareRecords ?? []) {
      await saveLocalRecord('vehicleCareRecords', vc, false);
    }
    for (const ma of data.moneyAdditions ?? []) await saveLocalRecord('moneyAdditions', ma, false);

    await setLastSyncTime(data.serverTimestampUtc);
    return { ok: true, message: 'Synced' };
  } catch {
    return {
      ok: false,
      message: net.isConnected ? 'Server unreachable — saved locally' : 'Offline — saved locally',
    };
  }
}
