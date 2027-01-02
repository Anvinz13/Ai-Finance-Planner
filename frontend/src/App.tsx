import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppLogo } from './components/AppLogo';
import { CommandPalette, type CommandItem } from './components/CommandPalette';
import { ConfirmDialog } from './components/ConfirmDialog';
import {
  BillsIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  CoachIcon,
  DailySpendIcon,
  FoodIcon,
  GoalsIcon,
  HomeIcon,
  MenuIcon,
  MonitorIcon,
  MoonIcon,
  NeedsIcon,
  PetrolIcon,
  PlusIcon,
  ReportIcon,
  SearchIcon,
  SettingsIcon,
  ShoppingBagIcon,
  SpendIcon,
  SunIcon,
  WrenchIcon,
} from './components/Icons';
import { ToastHost, type ToastMessage } from './components/ToastHost';
import {
  clearPaydayDraft,
  DEFAULT_SETTINGS,
  loadLocalSnapshot,
  loadPaydayDraft,
  saveLocalRecord,
  savePaydayDraft,
} from './db/localDb';
import { syncWithServer } from './db/syncService';
import {
  getActivePaydayCycle,
  getNextBillDueDate,
  getPaydayCycleForDate,
  todayIso,
} from './domain/finance';
import { type DashboardSectionTab } from './screens/DashboardScreen';
import { HomeScreen } from './screens/HomeScreen';
import { SpendLogScreen } from './screens/SpendLogScreen';

const PaydayWizard = lazy(() =>
  import('./components/PaydayWizard').then((m) => ({ default: m.PaydayWizard })),
);
const AddMoneyScreen = lazy(() =>
  import('./screens/AddMoneyScreen').then((m) => ({ default: m.AddMoneyScreen })),
);
const DashboardScreen = lazy(() =>
  import('./screens/DashboardScreen').then((m) => ({ default: m.DashboardScreen })),
);
const BillsScreen = lazy(() =>
  import('./screens/BillsScreen').then((m) => ({ default: m.BillsScreen })),
);
const CoachScreen = lazy(() =>
  import('./screens/CoachScreen').then((m) => ({ default: m.CoachScreen })),
);
const FoodBudgetScreen = lazy(() =>
  import('./screens/FoodBudgetScreen').then((m) => ({ default: m.FoodBudgetScreen })),
);
const GoalsScreen = lazy(() =>
  import('./screens/GoalsScreen').then((m) => ({ default: m.GoalsScreen })),
);
const PetrolScreen = lazy(() =>
  import('./screens/PetrolScreen').then((m) => ({ default: m.PetrolScreen })),
);
const SettingsScreen = lazy(() =>
  import('./screens/SettingsScreen').then((m) => ({ default: m.SettingsScreen })),
);
const WishlistScreen = lazy(() =>
  import('./screens/WishlistScreen').then((m) => ({ default: m.WishlistScreen })),
);
const VehicleCareScreen = lazy(() =>
  import('./screens/VehicleCareScreen').then((m) => ({ default: m.VehicleCareScreen })),
);
import type {
  Bill,
  BillCategory,
  BillKind,
  BillRepeat,
  DailyLimitOverride,
  FoodBill,
  FoodBillLineItem,
  FoodMenuItem,
  MoneyAddition,
  MoneyAdditionBucket,
  PaydayCycle,
  PaydayPlanDraft,
  PetrolExpense,
  SavingGoal,
  SpendBucket,
  SpendEntry,
  SpendTemplate,
  UserSettings,
  VehicleCareRecord,
  VehicleServiceType,
  WishlistItem,
  WishlistPriority,
} from './types/models';

type Screen =
  | 'home'
  | 'dashboard'
  | 'food'
  | 'spend'
  | 'add-money'
  | 'petrol'
  | 'bills'
  | 'needs'
  | 'goals'
  | 'coach'
  | 'daily'
  | 'report'
  | 'settings'
  | 'payday'
  | 'wishlist'
  | 'vehicle-care';

const VALID_SCREENS = new Set<Screen>([
  'home',
  'dashboard',
  'food',
  'spend',
  'add-money',
  'petrol',
  'bills',
  'needs',
  'goals',
  'coach',
  'daily',
  'report',
  'settings',
  'payday',
  'wishlist',
  'vehicle-care',
]);

function parseScreenFromHash(): Screen {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (raw === 'charts') return 'report';
  return VALID_SCREENS.has(raw as Screen) ? (raw as Screen) : 'home';
}

export type ThemeMode = 'light' | 'dark' | 'system';

function getInitialThemeMode(): ThemeMode {
  try {
    const saved = localStorage.getItem('afp-theme');
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'system';
}

function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'light' || mode === 'dark') return mode;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function getInitialSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem('afp-sidebar-collapsed') === 'true';
  } catch {
    return false;
  }
}

const SCREEN_ICONS: Record<Screen, ReactNode> = {
  home: <HomeIcon size={18} />,
  dashboard: <DailySpendIcon size={18} />,
  spend: <SpendIcon size={18} />,
  'add-money': <PlusIcon size={18} />,
  bills: <BillsIcon size={18} />,
  needs: <NeedsIcon size={18} />,
  goals: <GoalsIcon size={18} />,
  coach: <CoachIcon size={18} />,
  food: <FoodIcon size={18} />,
  petrol: <PetrolIcon size={18} />,
  daily: <DailySpendIcon size={18} />,
  report: <ReportIcon size={18} />,
  settings: <SettingsIcon size={18} />,
  payday: <GoalsIcon size={18} />,
  wishlist: <ShoppingBagIcon size={18} />,
  'vehicle-care': <WrenchIcon size={18} />,
};

const NAV_GROUPS: { label: string; items: { id: Screen; label: string }[] }[] = [
  {
    label: 'Daily Flow',
    items: [
      { id: 'home', label: 'Home' },
      { id: 'dashboard', label: 'Dashboard' },
      { id: 'spend', label: 'Log Spend' },
      { id: 'add-money', label: 'Add Money' },
    ],
  },
  {
    label: 'Planning',
    items: [
      { id: 'bills', label: 'Bills' },
      { id: 'needs', label: 'Needs' },
      { id: 'goals', label: 'Goals' },
      { id: 'wishlist', label: 'Wishlist' },
    ],
  },
  {
    label: 'Trackers & Tools',
    items: [
      { id: 'food', label: 'Food Budget' },
      { id: 'petrol', label: 'Petrol Expense' },
      { id: 'vehicle-care', label: 'Vehicle Care' },
      { id: 'coach', label: 'Money Coach' },
    ],
  },
  {
    label: 'App',
    items: [
      { id: 'settings', label: 'Settings' },
    ],
  },
];

const MORE_SHEET_NAV: { id: Screen; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'add-money', label: 'Add Money' },
  { id: 'needs', label: 'Needs' },
  { id: 'wishlist', label: 'Wishlist' },
  { id: 'food', label: 'Food Budget' },
  { id: 'petrol', label: 'Petrol Expense' },
  { id: 'vehicle-care', label: 'Vehicle Care' },
  { id: 'coach', label: 'Money Coach' },
  { id: 'settings', label: 'Settings' },
];

const SCREEN_TITLES: Record<Screen, string> = {
  home: "Today's Overview",
  dashboard: 'Dashboard',
  food: 'Food Budget & Bills',
  spend: 'Log Spend',
  'add-money': 'Add Money Received',
  petrol: 'Petrol Expense',
  bills: 'Bills & Due Dates',
  needs: 'Needs',
  goals: 'Saving Goals',
  coach: 'Money Coach',
  daily: 'Daily Spend',
  report: 'Reports & Charts',
  settings: 'Settings',
  payday: '5-Minute Payday Plan',
  wishlist: 'Shopping Wishlist',
  'vehicle-care': 'Vehicle Care',
};

export function App() {
  const [screen, setScreenState] = useState<Screen>(() => parseScreenFromHash());
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => getInitialThemeMode());
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>(() => resolveTheme(getInitialThemeMode()));
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => getInitialSidebarCollapsed());
  const [cmdOpen, setCmdOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const drawerCloseRef = useRef<HTMLButtonElement | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [localLoadError, setLocalLoadError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState('Offline ready');

  const setScreen = useCallback((next: Screen) => {
    setScreenState(next);
    setDrawerOpen(false);
    const targetHash = `#/${next}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      text: string,
      tone: ToastMessage['tone'] = 'good',
      action?: ToastMessage['action'],
    ) => {
      const id = crypto.randomUUID();
      const durationMs = action ? 5000 : 3200;
      setToasts((prev) => [...prev.slice(-2), { id, text, tone, action }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, durationMs);
    },
    [],
  );

  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [cycles, setCycles] = useState<PaydayCycle[]>([]);
  const [spends, setSpends] = useState<SpendEntry[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [goals, setGoals] = useState<SavingGoal[]>([]);
  const [overrides, setOverrides] = useState<DailyLimitOverride[]>([]);
  const [foodMenuItems, setFoodMenuItems] = useState<FoodMenuItem[]>([]);
  const [foodBills, setFoodBills] = useState<FoodBill[]>([]);
  const [petrolExpenses, setPetrolExpenses] = useState<PetrolExpense[]>([]);
  const [moneyAdditions, setMoneyAdditions] = useState<MoneyAddition[]>([]);
  const [spendTemplates, setSpendTemplates] = useState<SpendTemplate[]>([]);
  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>([]);
  const [vehicleCareRecords, setVehicleCareRecords] = useState<VehicleCareRecord[]>([]);
  const [paydayDraft, setPaydayDraft] = useState<PaydayPlanDraft | null>(() => loadPaydayDraft());

  const reloadLocal = async () => {
    const snap = await loadLocalSnapshot();
    setSettings(snap.settings);
    setCycles(snap.paydayCycles);
    setSpends(snap.spendEntries);
    setBills(snap.bills);
    setGoals(snap.savingGoals);
    setOverrides(snap.dailyLimitOverrides);
    setFoodMenuItems(snap.foodMenuItems);
    setFoodBills(snap.foodBills);
    setPetrolExpenses(snap.petrolExpenses);
    setMoneyAdditions(snap.moneyAdditions);
    setSpendTemplates(snap.spendTemplates);
    setWishlistItems(snap.wishlistItems);
    setVehicleCareRecords(snap.vehicleCareRecords);
  };

  const runSync = async () => {
    const res = await syncWithServer();
    setSyncStatus(res.message);
    if (res.ok) {
      setLocalLoadError(null);
      await reloadLocal();
    }
    return res;
  };

  useEffect(() => {
    const apply = () => {
      const next = resolveTheme(themeMode);
      setResolvedTheme(next);
      document.documentElement.setAttribute('data-theme', next);
      document.documentElement.setAttribute('data-theme-mode', themeMode);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', next === 'dark' ? '#121010' : '#7C1D2E');
    };
    apply();
    try {
      localStorage.setItem('afp-theme', themeMode);
    } catch {
      // Ignore storage write errors
    }
    if (themeMode !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [themeMode]);

  useEffect(() => {
    try {
      localStorage.setItem('afp-sidebar-collapsed', String(sidebarCollapsed));
    } catch {
      // Ignore storage write errors
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setScreenState(parseScreenFromHash());
      setDrawerOpen(false);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    drawerCloseRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        menuBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      let failedLocalLoad = false;
      try {
        await reloadLocal();
        if (mounted) setLocalLoadError(null);
      } catch (err) {
        failedLocalLoad = true;
        console.error('Failed to load local database:', err);
        if (mounted) {
          const isBlocked =
            err instanceof Error && err.message.toLowerCase().includes('blocked');
          const msg = isBlocked
            ? 'Local storage upgrade is blocked by another open tab. Close other tabs of this app and click Retry.'
            : 'Could not open local browser storage. Running with temporary defaults.';
          setLocalLoadError(msg);
          setSyncStatus(isBlocked ? 'Storage upgrade blocked' : 'Local storage error');
        }
      } finally {
        if (mounted) setLoading(false);
      }

      const res = await syncWithServer();
      if (!mounted) return;
      if (res.ok) {
        setSyncStatus(res.message);
        try {
          await reloadLocal();
          if (mounted) setLocalLoadError(null);
        } catch {
          // Keep current state if local storage remains unavailable
        }
      } else if (!failedLocalLoad) {
        setSyncStatus(res.message);
      }
    })();

    const onOnline = () => void runSync();
    window.addEventListener('online', onOnline);
    return () => {
      mounted = false;
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const activeCycle = getActivePaydayCycle(cycles);

  const handleSaveSettings = async (updated: UserSettings) => {
    setSettings(updated);
    await saveLocalRecord('settings', updated);
    showToast('Settings saved');
    void runSync();
  };

  const handleAddSpend = async (input: {
    amountMinor: number;
    bucket: SpendBucket;
    category: string;
    note: string | null;
    spendDate?: string;
    petrolLiters?: number | null;
    petrolOdometerKm?: number | null;
  }) => {
    const now = new Date().toISOString();
    const spendDate = input.spendDate ?? todayIso();
    const entry: SpendEntry = {
      id: crypto.randomUUID(),
      paydayCycleId: activeCycle?.id ?? null,
      amountMinor: input.amountMinor,
      bucket: input.bucket,
      category: input.category,
      note: input.note,
      spendDate,
      isNoSpend: false,
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };
    setSpends((prev) => [entry, ...prev]);
    await saveLocalRecord('spendEntries', entry);

    let createdPetrol: PetrolExpense | null = null;
    if (input.category === 'Petrol') {
      const liters = input.petrolLiters ?? null;
      const pricePerLiterMinor =
        liters && liters > 0 ? Math.round(input.amountMinor / liters) : null;
      const petrol: PetrolExpense = {
        id: crypto.randomUUID(),
        spendEntryId: entry.id,
        amountMinor: input.amountMinor,
        liters,
        pricePerLiterMinor,
        odometerKm: input.petrolOdometerKm ?? null,
        stationName: null,
        vehicleName: null,
        expenseDate: spendDate,
        note: input.note,
        paydayCycleId: activeCycle?.id ?? null,
        createdAtUtc: now,
        updatedAtUtc: now,
        isDeleted: false,
      };
      createdPetrol = petrol;
      setPetrolExpenses((prev) => [petrol, ...prev]);
      await saveLocalRecord('petrolExpenses', petrol);
    }

    setScreen('home');
    showToast(`${input.category} spend logged`, 'good', {
      label: 'Undo',
      onClick: () => {
        const undoNow = new Date().toISOString();
        setSpends((prev) => prev.filter((s) => s.id !== entry.id));
        void saveLocalRecord('spendEntries', { ...entry, isDeleted: true, updatedAtUtc: undoNow });
        if (createdPetrol) {
          const p = createdPetrol;
          setPetrolExpenses((prev) => prev.filter((x) => x.id !== p.id));
          void saveLocalRecord('petrolExpenses', { ...p, isDeleted: true, updatedAtUtc: undoNow });
        }
        showToast('Spend undone', 'info');
        void runSync();
      },
    });
    void runSync();
  };

  const handleLogNoSpend = async () => {
    const now = new Date().toISOString();
    const entry: SpendEntry = {
      id: crypto.randomUUID(),
      paydayCycleId: activeCycle?.id ?? null,
      amountMinor: 0,
      bucket: 'Needs',
      category: 'No Spend',
      note: null,
      spendDate: todayIso(),
      isNoSpend: true,
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };
    setSpends((prev) => [entry, ...prev]);
    await saveLocalRecord('spendEntries', entry);
    showToast('No Spend day recorded!', 'good', {
      label: 'Undo',
      onClick: () => {
        setSpends((prev) => prev.filter((s) => s.id !== entry.id));
        void saveLocalRecord('spendEntries', {
          ...entry,
          isDeleted: true,
          updatedAtUtc: new Date().toISOString(),
        });
        showToast('No Spend undone', 'info');
        void runSync();
      },
    });
    void runSync();
  };

  const handleSaveSpendTemplate = async (input: {
    name: string;
    amountMinor: number;
    bucket: SpendBucket;
    category: string;
    note: string | null;
  }) => {
    const now = new Date().toISOString();
    const record: SpendTemplate = {
      id: crypto.randomUUID(),
      name: input.name,
      amountMinor: input.amountMinor,
      bucket: input.bucket,
      category: input.category,
      note: input.note,
      usageCount: 0,
      updatedAtUtc: now,
      isDeleted: false,
    };
    setSpendTemplates((prev) => [record, ...prev]);
    await saveLocalRecord('spendTemplates', record);
    showToast(`Template "${input.name}" saved`, 'good', {
      label: 'Undo',
      onClick: () => {
        setSpendTemplates((prev) => prev.filter((t) => t.id !== record.id));
        void saveLocalRecord('spendTemplates', {
          ...record,
          isDeleted: true,
          updatedAtUtc: new Date().toISOString(),
        });
        showToast('Template undone', 'info');
        void runSync();
      },
    });
    void runSync();
  };

  const handleDeleteSpendTemplate = async (id: string) => {
    const target = spendTemplates.find((t) => t.id === id);
    if (!target) return;
    const deleted: SpendTemplate = {
      ...target,
      isDeleted: true,
      updatedAtUtc: new Date().toISOString(),
    };
    setSpendTemplates((prev) => prev.filter((t) => t.id !== id));
    await saveLocalRecord('spendTemplates', deleted);
    showToast('Template deleted', 'info');
    void runSync();
  };

  const handleUseSpendTemplate = async (template: SpendTemplate) => {
    await handleAddSpend({
      amountMinor: template.amountMinor,
      bucket: template.bucket,
      category: template.category,
      note: template.note ?? template.name,
    });
    const updated: SpendTemplate = {
      ...template,
      usageCount: template.usageCount + 1,
      updatedAtUtc: new Date().toISOString(),
    };
    setSpendTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    await saveLocalRecord('spendTemplates', updated);
    void runSync();
  };

  const performDeleteSpend = async (id: string) => {
    const target = spends.find((s) => s.id === id);
    if (!target) return;
    const now = new Date().toISOString();
    const deleted: SpendEntry = {
      ...target,
      isDeleted: true,
      updatedAtUtc: now,
    };
    setSpends((prev) => prev.filter((s) => s.id !== id));
    await saveLocalRecord('spendEntries', deleted);

    const linkedFoodBill = foodBills.find((fb) => fb.spendEntryId === id);
    if (linkedFoodBill) {
      setFoodBills((prev) => prev.filter((fb) => fb.id !== linkedFoodBill.id));
      await saveLocalRecord('foodBills', {
        ...linkedFoodBill,
        isDeleted: true,
        updatedAtUtc: now,
      });
    }

    const linkedPetrol = petrolExpenses.find((p) => p.spendEntryId === id);
    if (linkedPetrol) {
      setPetrolExpenses((prev) => prev.filter((p) => p.id !== linkedPetrol.id));
      await saveLocalRecord('petrolExpenses', {
        ...linkedPetrol,
        isDeleted: true,
        updatedAtUtc: now,
      });
    }

    showToast('Spend deleted', 'info');
    void runSync();
  };

  const handleDeleteSpend = (id: string) => {
    const target = spends.find((s) => s.id === id);
    if (!target) return;
    setConfirmState({
      title: 'Delete spend entry?',
      message: `Remove "${target.isNoSpend ? 'No Spend Day' : target.category}" from your spend log? This cannot be undone.`,
      confirmLabel: 'Delete',
      onConfirm: () => {
        setConfirmState(null);
        void performDeleteSpend(id);
      },
    });
  };

  const handleAddBill = async (input: {
    kind?: BillKind;
    name: string;
    category: BillCategory;
    amountMinor: number;
    dueDate: string;
    repeat: BillRepeat;
  }) => {
    const kind: BillKind = input.kind ?? 'Bill';
    const bill: Bill = {
      id: crypto.randomUUID(),
      kind,
      name: input.name,
      category: input.category,
      amountMinor: input.amountMinor,
      dueDate: input.dueDate,
      repeat: input.repeat,
      isPaid: false,
      paidDate: null,
      paydayCycleId: activeCycle?.id ?? null,
      updatedAtUtc: new Date().toISOString(),
      isDeleted: false,
    };
    setBills((prev) => [...prev, bill]);
    await saveLocalRecord('bills', bill);
    showToast(`${kind === 'Need' ? 'Need' : 'Bill'} "${input.name}" added`, 'good', {
      label: 'Undo',
      onClick: () => {
        setBills((prev) => prev.filter((b) => b.id !== bill.id));
        void saveLocalRecord('bills', {
          ...bill,
          isDeleted: true,
          updatedAtUtc: new Date().toISOString(),
        });
        showToast(`${kind === 'Need' ? 'Need' : 'Bill'} undone`, 'info');
        void runSync();
      },
    });
    void runSync();
  };

  const handleUpdateBill = async (
    id: string,
    updates: {
      name: string;
      category: BillCategory;
      amountMinor: number;
      dueDate: string;
      repeat: BillRepeat;
    },
  ) => {
    const existing = bills.find((b) => b.id === id);
    if (!existing) return;
    const updated: Bill = {
      ...existing,
      name: updates.name,
      category: updates.category,
      amountMinor: updates.amountMinor,
      dueDate: updates.dueDate,
      repeat: updates.repeat,
      updatedAtUtc: new Date().toISOString(),
    };
    setBills((prev) => prev.map((b) => (b.id === id ? updated : b)));
    await saveLocalRecord('bills', updated);
    showToast(`${existing.kind === 'Need' ? 'Need' : 'Bill'} "${updates.name}" updated`);
    void runSync();
  };

  const handleMarkBillPaid = async (bill: Bill) => {
    const now = new Date().toISOString();
    const today = todayIso();
    const isNeed = bill.kind === 'Need';

    // Deduct from Needs first
    const spend: SpendEntry = {
      id: crypto.randomUUID(),
      paydayCycleId: activeCycle?.id ?? null,
      amountMinor: bill.amountMinor,
      bucket: 'Needs',
      category: bill.category,
      note: isNeed ? `Need: ${bill.name}` : `Bill: ${bill.name}`,
      spendDate: today,
      isNoSpend: false,
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };
    setSpends((prev) => [spend, ...prev]);
    await saveLocalRecord('spendEntries', spend);

    const updatedBill: Bill =
      bill.repeat === 'None'
        ? { ...bill, isPaid: true, paidDate: today, updatedAtUtc: now }
        : {
            ...bill,
            dueDate: getNextBillDueDate(bill.dueDate, bill.repeat),
            paidDate: today,
            updatedAtUtc: now,
          };

    setBills((prev) => prev.map((b) => (b.id === bill.id ? updatedBill : b)));
    await saveLocalRecord('bills', updatedBill);
    showToast(isNeed ? `Marked "${bill.name}" as done` : `Marked "${bill.name}" as paid`);
    void runSync();
  };

  const performDeleteBill = async (id: string) => {
    const target = bills.find((b) => b.id === id);
    if (!target) return;
    setBills((prev) => prev.filter((b) => b.id !== id));
    await saveLocalRecord('bills', {
      ...target,
      isDeleted: true,
      updatedAtUtc: new Date().toISOString(),
    });
    showToast(`${target.kind === 'Need' ? 'Need' : 'Bill'} "${target.name}" deleted`, 'info');
    void runSync();
  };

  const handleDeleteBill = (id: string) => {
    const target = bills.find((b) => b.id === id);
    if (!target) return;
    const isNeed = target.kind === 'Need';
    setConfirmState({
      title: isNeed ? 'Delete need?' : 'Delete bill?',
      message: isNeed
        ? `Delete "${target.name}"? Any future due reminders for this need will stop.`
        : `Delete "${target.name}"? Any future due reminders for this bill will stop.`,
      confirmLabel: isNeed ? 'Delete Need' : 'Delete Bill',
      onConfirm: () => {
        setConfirmState(null);
        void performDeleteBill(id);
      },
    });
  };

  const handleAddGoal = async (input: {
    name: string;
    targetAmountMinor: number;
    targetDate: string;
    linkedToSavingsShare: boolean;
  }) => {
    const goal: SavingGoal = {
      id: crypto.randomUUID(),
      name: input.name,
      targetAmountMinor: input.targetAmountMinor,
      savedAmountMinor: 0,
      targetDate: input.targetDate,
      linkedToSavingsShare: input.linkedToSavingsShare,
      updatedAtUtc: new Date().toISOString(),
      isDeleted: false,
    };
    setGoals((prev) => [...prev, goal]);
    await saveLocalRecord('savingGoals', goal);
    showToast(`Goal "${input.name}" created`, 'good', {
      label: 'Undo',
      onClick: () => {
        setGoals((prev) => prev.filter((g) => g.id !== goal.id));
        void saveLocalRecord('savingGoals', {
          ...goal,
          isDeleted: true,
          updatedAtUtc: new Date().toISOString(),
        });
        showToast('Goal undone', 'info');
        void runSync();
      },
    });
    void runSync();
  };

  const handleAddGoalProgress = async (goal: SavingGoal, addMinor: number) => {
    const updated: SavingGoal = {
      ...goal,
      savedAmountMinor: goal.savedAmountMinor + addMinor,
      updatedAtUtc: new Date().toISOString(),
    };
    setGoals((prev) => prev.map((g) => (g.id === goal.id ? updated : g)));
    await saveLocalRecord('savingGoals', updated);
    showToast(`Added savings to "${goal.name}"`, 'good', {
      label: 'Undo',
      onClick: () => {
        const reverted: SavingGoal = {
          ...goal,
          updatedAtUtc: new Date().toISOString(),
        };
        setGoals((prev) => prev.map((g) => (g.id === goal.id ? reverted : g)));
        void saveLocalRecord('savingGoals', reverted);
        showToast('Savings addition undone', 'info');
        void runSync();
      },
    });
    void runSync();
  };

  const handleUpdateGoal = async (
    goal: SavingGoal,
    updates: {
      name: string;
      targetAmountMinor: number;
      savedAmountMinor: number;
      targetDate: string;
      linkedToSavingsShare: boolean;
    },
  ) => {
    const updated: SavingGoal = {
      ...goal,
      name: updates.name,
      targetAmountMinor: updates.targetAmountMinor,
      savedAmountMinor: updates.savedAmountMinor,
      targetDate: updates.targetDate,
      linkedToSavingsShare: updates.linkedToSavingsShare,
      updatedAtUtc: new Date().toISOString(),
    };
    setGoals((prev) => prev.map((g) => (g.id === goal.id ? updated : g)));
    await saveLocalRecord('savingGoals', updated);
    showToast(`Updated "${updated.name}"`);
    void runSync();
  };

  const performDeleteGoal = async (id: string) => {
    const target = goals.find((g) => g.id === id);
    if (!target) return;
    setGoals((prev) => prev.filter((g) => g.id !== id));
    await saveLocalRecord('savingGoals', {
      ...target,
      isDeleted: true,
      updatedAtUtc: new Date().toISOString(),
    });
    showToast(`Goal "${target.name}" deleted`, 'info');
    void runSync();
  };

  const handleDeleteGoal = (id: string) => {
    const target = goals.find((g) => g.id === id);
    if (!target) return;
    setConfirmState({
      title: 'Delete saving goal?',
      message: `Remove "${target.name}" and its progress? This cannot be undone.`,
      confirmLabel: 'Delete Goal',
      onConfirm: () => {
        setConfirmState(null);
        void performDeleteGoal(id);
      },
    });
  };

  const handleSetTodayOverride = async (limitMinor: number, reason: string) => {
    const override: DailyLimitOverride = {
      id: crypto.randomUUID(),
      date: todayIso(),
      limitMinor,
      reason,
      updatedAtUtc: new Date().toISOString(),
      isDeleted: false,
    };
    setOverrides((prev) => [...prev.filter((o) => o.date !== override.date), override]);
    await saveLocalRecord('dailyLimitOverrides', override);
    void runSync();
  };

  const createInitialPaydayDraft = (): PaydayPlanDraft => {
    const sourceCycle = activeCycle && !activeCycle.wizardSkipped ? activeCycle : null;
    return {
      step: 1,
      salaryText: sourceCycle ? String(sourceCycle.salaryMinor / 100) : '50000',
      paydayDate: sourceCycle ? sourceCycle.paydayDate : todayIso(),
      needsPctText: String(sourceCycle ? sourceCycle.needsPercent : settings.needsPercent),
      wantsPctText: String(sourceCycle ? sourceCycle.wantsPercent : settings.wantsPercent),
      savingsPctText: String(sourceCycle ? sourceCycle.savingsPercent : settings.savingsPercent),
      dailyLimitText: settings.baseDailyLimitMinor
        ? String(settings.baseDailyLimitMinor / 100)
        : '',
      warnSkip: false,
    };
  };

  const openPaydayWizard = () => {
    if (!paydayDraft) {
      const initial = createInitialPaydayDraft();
      setPaydayDraft(initial);
      savePaydayDraft(initial);
    }
    setScreen('payday');
  };

  const handlePaydayDraftChange = (next: PaydayPlanDraft) => {
    setPaydayDraft(next);
    savePaydayDraft(next);
  };

  const handleDiscardPaydayDraft = () => {
    setPaydayDraft(null);
    clearPaydayDraft();
    if (screen === 'payday') {
      setScreen('home');
    }
  };

  const handlePaydayComplete = async (
    cycle: PaydayCycle,
    baseDailyLimitMinor: number | null,
  ) => {
    setCycles((prev) => [cycle, ...prev]);
    await saveLocalRecord('paydayCycles', cycle);

    const updatedSettings: UserSettings = {
      ...settings,
      needsPercent: cycle.needsPercent,
      wantsPercent: cycle.wantsPercent,
      savingsPercent: cycle.savingsPercent,
      baseDailyLimitMinor,
      updatedAtUtc: new Date().toISOString(),
    };
    await handleSaveSettings(updatedSettings);
    setPaydayDraft(null);
    clearPaydayDraft();
    setScreen('home');
  };

  const handlePaydaySkip = async (cycle: PaydayCycle) => {
    setCycles((prev) => [cycle, ...prev]);
    await saveLocalRecord('paydayCycles', cycle);
    setPaydayDraft(null);
    clearPaydayDraft();
    setScreen('home');
    void runSync();
  };

  const handleAllocateFoodBudget = async (foodBudgetMinor: number) => {
    await handleSaveSettings({
      ...settings,
      foodBudgetMinor,
      updatedAtUtc: new Date().toISOString(),
    });
  };

  const handleAddFoodMenuItem = async (input: {
    name: string;
    category: string;
    priceMinor: number;
  }) => {
    const item: FoodMenuItem = {
      id: crypto.randomUUID(),
      name: input.name,
      category: input.category,
      priceMinor: input.priceMinor,
      updatedAtUtc: new Date().toISOString(),
      isDeleted: false,
    };
    setFoodMenuItems((prev) => [...prev, item]);
    await saveLocalRecord('foodMenuItems', item);
    showToast(`Added "${input.name}" to menu`, 'good', {
      label: 'Undo',
      onClick: () => {
        setFoodMenuItems((prev) => prev.filter((i) => i.id !== item.id));
        void saveLocalRecord('foodMenuItems', {
          ...item,
          isDeleted: true,
          updatedAtUtc: new Date().toISOString(),
        });
        showToast('Menu item undone', 'info');
        void runSync();
      },
    });
    void runSync();
  };

  const handleDeleteFoodMenuItem = async (id: string) => {
    const target = foodMenuItems.find((i) => i.id === id);
    if (!target) return;
    setFoodMenuItems((prev) => prev.filter((i) => i.id !== id));
    await saveLocalRecord('foodMenuItems', {
      ...target,
      isDeleted: true,
      updatedAtUtc: new Date().toISOString(),
    });
    void runSync();
  };

  const handleGenerateFoodBill = (input: {
    items: FoodBillLineItem[];
    totalAmountMinor: number;
    bucket: SpendBucket;
    note: string | null;
  }): FoodBill => {
    const now = new Date().toISOString();
    const today = todayIso();
    const billNumber = `FB-${String(foodBills.length + 101)}`;
    const summaryItems = input.items.map((i) => `${i.name} ×${i.quantity}`).join(', ');
    const spendNote = input.note ? `${billNumber}: ${summaryItems} (${input.note})` : `${billNumber}: ${summaryItems}`;

    const spend: SpendEntry = {
      id: crypto.randomUUID(),
      paydayCycleId: activeCycle?.id ?? null,
      amountMinor: input.totalAmountMinor,
      bucket: input.bucket,
      category: 'Food',
      note: spendNote,
      spendDate: today,
      isNoSpend: false,
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };

    const bill: FoodBill = {
      id: crypto.randomUUID(),
      billNumber,
      itemsJson: JSON.stringify(input.items),
      totalAmountMinor: input.totalAmountMinor,
      bucket: input.bucket,
      billDate: today,
      note: input.note,
      spendEntryId: spend.id,
      paydayCycleId: activeCycle?.id ?? null,
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };

    setSpends((prev) => [spend, ...prev]);
    setFoodBills((prev) => [bill, ...prev]);
    void Promise.all([
      saveLocalRecord('spendEntries', spend),
      saveLocalRecord('foodBills', bill),
    ]).then(() => void runSync());

    showToast(`Food bill ${billNumber} generated`, 'good', {
      label: 'Undo',
      onClick: () => {
        const undoNow = new Date().toISOString();
        setFoodBills((prev) => prev.filter((b) => b.id !== bill.id));
        setSpends((prev) => prev.filter((s) => s.id !== spend.id));
        void Promise.all([
          saveLocalRecord('foodBills', { ...bill, isDeleted: true, updatedAtUtc: undoNow }),
          saveLocalRecord('spendEntries', { ...spend, isDeleted: true, updatedAtUtc: undoNow }),
        ]).then(() => void runSync());
        showToast('Food bill undone', 'info');
      },
    });

    return bill;
  };

  const handleDeleteFoodBill = async (bill: FoodBill) => {
    const now = new Date().toISOString();
    setFoodBills((prev) => prev.filter((b) => b.id !== bill.id));
    await saveLocalRecord('foodBills', {
      ...bill,
      isDeleted: true,
      updatedAtUtc: now,
    });

    if (bill.spendEntryId) {
      const linkedSpend = spends.find((s) => s.id === bill.spendEntryId);
      if (linkedSpend) {
        setSpends((prev) => prev.filter((s) => s.id !== linkedSpend.id));
        await saveLocalRecord('spendEntries', {
          ...linkedSpend,
          isDeleted: true,
          updatedAtUtc: now,
        });
      }
    }
    void runSync();
  };

  const handleAddPetrolExpense = async (input: {
    amountMinor: number;
    liters: number | null;
    pricePerLiterMinor: number | null;
    odometerKm: number | null;
    stationName: string | null;
    vehicleName: string | null;
    expenseDate: string;
    note: string | null;
  }) => {
    const now = new Date().toISOString();
    const noteParts = [input.stationName, input.vehicleName, input.note].filter(Boolean);
    const spend: SpendEntry = {
      id: crypto.randomUUID(),
      paydayCycleId: activeCycle?.id ?? null,
      amountMinor: input.amountMinor,
      bucket: 'Needs',
      category: 'Petrol',
      note: noteParts.length > 0 ? noteParts.join(' · ') : null,
      spendDate: input.expenseDate,
      isNoSpend: false,
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };

    const petrol: PetrolExpense = {
      id: crypto.randomUUID(),
      spendEntryId: spend.id,
      amountMinor: input.amountMinor,
      liters: input.liters,
      pricePerLiterMinor: input.pricePerLiterMinor,
      odometerKm: input.odometerKm,
      stationName: input.stationName,
      vehicleName: input.vehicleName,
      expenseDate: input.expenseDate,
      note: input.note,
      paydayCycleId: activeCycle?.id ?? null,
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };

    setSpends((prev) => [spend, ...prev]);
    setPetrolExpenses((prev) => [petrol, ...prev]);
    await saveLocalRecord('spendEntries', spend);
    await saveLocalRecord('petrolExpenses', petrol);
    showToast('Petrol expense logged', 'good', {
      label: 'Undo',
      onClick: () => {
        const undoNow = new Date().toISOString();
        setPetrolExpenses((prev) => prev.filter((p) => p.id !== petrol.id));
        setSpends((prev) => prev.filter((s) => s.id !== spend.id));
        void Promise.all([
          saveLocalRecord('petrolExpenses', { ...petrol, isDeleted: true, updatedAtUtc: undoNow }),
          saveLocalRecord('spendEntries', { ...spend, isDeleted: true, updatedAtUtc: undoNow }),
        ]).then(() => void runSync());
        showToast('Petrol expense undone', 'info');
      },
    });
    void runSync();
  };

  const handleDeletePetrolExpense = async (expense: PetrolExpense) => {
    const now = new Date().toISOString();
    setPetrolExpenses((prev) => prev.filter((p) => p.id !== expense.id));
    await saveLocalRecord('petrolExpenses', {
      ...expense,
      isDeleted: true,
      updatedAtUtc: now,
    });

    if (expense.spendEntryId) {
      const linkedSpend = spends.find((s) => s.id === expense.spendEntryId);
      if (linkedSpend) {
        setSpends((prev) => prev.filter((s) => s.id !== linkedSpend.id));
        await saveLocalRecord('spendEntries', {
          ...linkedSpend,
          isDeleted: true,
          updatedAtUtc: now,
        });
      }
    }
    void runSync();
  };

  const handleAddWishlistItem = async (input: {
    name: string;
    category: string;
    estimatedPriceMinor: number;
    bucket: SpendBucket;
    priority: WishlistPriority;
    storeOrLink: string | null;
    note: string | null;
  }) => {
    const now = new Date().toISOString();
    const item: WishlistItem = {
      id: crypto.randomUUID(),
      name: input.name,
      category: input.category,
      estimatedPriceMinor: input.estimatedPriceMinor,
      bucket: input.bucket,
      priority: input.priority,
      storeOrLink: input.storeOrLink,
      note: input.note,
      isPurchased: false,
      purchasedDate: null,
      spendEntryId: null,
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };
    setWishlistItems((prev) => [item, ...prev]);
    await saveLocalRecord('wishlistItems', item);
    showToast(`Added "${input.name}" to wishlist`, 'good', {
      label: 'Undo',
      onClick: () => {
        setWishlistItems((prev) => prev.filter((w) => w.id !== item.id));
        void saveLocalRecord('wishlistItems', {
          ...item,
          isDeleted: true,
          updatedAtUtc: new Date().toISOString(),
        });
        showToast('Wishlist item undone', 'info');
        void runSync();
      },
    });
    void runSync();
  };

  const handleMarkWishlistPurchased = async (item: WishlistItem) => {
    const now = new Date().toISOString();
    const today = todayIso();
    const spend: SpendEntry = {
      id: crypto.randomUUID(),
      paydayCycleId: activeCycle?.id ?? null,
      amountMinor: item.estimatedPriceMinor,
      bucket: item.bucket,
      category: item.category,
      note: [item.name, item.storeOrLink, item.note].filter(Boolean).join(' · ') || null,
      spendDate: today,
      isNoSpend: false,
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };
    const updatedItem: WishlistItem = {
      ...item,
      isPurchased: true,
      purchasedDate: today,
      spendEntryId: spend.id,
      updatedAtUtc: now,
    };
    setSpends((prev) => [spend, ...prev]);
    setWishlistItems((prev) => prev.map((w) => (w.id === item.id ? updatedItem : w)));
    await saveLocalRecord('spendEntries', spend);
    await saveLocalRecord('wishlistItems', updatedItem);
    showToast(`Purchased "${item.name}" and logged spend.`);
    void runSync();
  };

  const handleDeleteWishlistItem = async (item: WishlistItem) => {
    const now = new Date().toISOString();
    setWishlistItems((prev) => prev.filter((w) => w.id !== item.id));
    await saveLocalRecord('wishlistItems', {
      ...item,
      isDeleted: true,
      updatedAtUtc: now,
    });
    void runSync();
  };

  const handleUpdateWishlistItem = async (
    item: WishlistItem,
    updates: {
      name: string;
      category: string;
      estimatedPriceMinor: number;
      bucket: SpendBucket;
      priority: WishlistPriority;
      storeOrLink: string | null;
      note: string | null;
    },
  ) => {
    const now = new Date().toISOString();
    const updated: WishlistItem = {
      ...item,
      ...updates,
      updatedAtUtc: now,
    };
    setWishlistItems((prev) => prev.map((w) => (w.id === item.id ? updated : w)));
    await saveLocalRecord('wishlistItems', updated);
    void runSync();
  };

  const handleAddVehicleCare = async (input: {
    vehicleName: string;
    serviceType: VehicleServiceType;
    amountMinor: number;
    odometerKm: number | null;
    serviceDate: string;
    nextDueDate: string | null;
    nextDueOdometerKm: number | null;
    note: string | null;
  }) => {
    const now = new Date().toISOString();
    const noteParts = [input.vehicleName, input.serviceType, input.note].filter(Boolean);
    const spend: SpendEntry = {
      id: crypto.randomUUID(),
      paydayCycleId: activeCycle?.id ?? null,
      amountMinor: input.amountMinor,
      bucket: 'Needs',
      category: 'Vehicle Care',
      note: noteParts.length > 0 ? noteParts.join(' · ') : null,
      spendDate: input.serviceDate,
      isNoSpend: false,
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };
    const record: VehicleCareRecord = {
      id: crypto.randomUUID(),
      spendEntryId: spend.id,
      vehicleName: input.vehicleName,
      serviceType: input.serviceType,
      amountMinor: input.amountMinor,
      odometerKm: input.odometerKm,
      serviceDate: input.serviceDate,
      nextDueDate: input.nextDueDate,
      nextDueOdometerKm: input.nextDueOdometerKm,
      note: input.note,
      paydayCycleId: activeCycle?.id ?? null,
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };
    setSpends((prev) => [spend, ...prev]);
    setVehicleCareRecords((prev) => [record, ...prev]);
    await saveLocalRecord('spendEntries', spend);
    await saveLocalRecord('vehicleCareRecords', record);
    showToast(`${input.serviceType} logged`, 'good', {
      label: 'Undo',
      onClick: () => {
        const undoNow = new Date().toISOString();
        setVehicleCareRecords((prev) => prev.filter((r) => r.id !== record.id));
        setSpends((prev) => prev.filter((s) => s.id !== spend.id));
        void Promise.all([
          saveLocalRecord('vehicleCareRecords', { ...record, isDeleted: true, updatedAtUtc: undoNow }),
          saveLocalRecord('spendEntries', { ...spend, isDeleted: true, updatedAtUtc: undoNow }),
        ]).then(() => void runSync());
        showToast('Vehicle care record undone', 'info');
      },
    });
    void runSync();
    void runSync();
  };

  const handleUpdateVehicleCare = async (
    record: VehicleCareRecord,
    updates: {
      vehicleName: string;
      serviceType: VehicleServiceType;
      amountMinor: number;
      odometerKm: number | null;
      serviceDate: string;
      nextDueDate: string | null;
      nextDueOdometerKm: number | null;
      note: string | null;
    },
  ) => {
    const now = new Date().toISOString();
    const updated: VehicleCareRecord = {
      ...record,
      ...updates,
      updatedAtUtc: now,
    };
    setVehicleCareRecords((prev) => prev.map((r) => (r.id === record.id ? updated : r)));
    await saveLocalRecord('vehicleCareRecords', updated);

    if (record.spendEntryId) {
      const linkedSpend = spends.find((s) => s.id === record.spendEntryId);
      if (linkedSpend) {
        const noteParts = [updates.vehicleName, updates.serviceType, updates.note].filter(Boolean);
        const updatedSpend: SpendEntry = {
          ...linkedSpend,
          amountMinor: updates.amountMinor,
          spendDate: updates.serviceDate,
          note: noteParts.length > 0 ? noteParts.join(' · ') : null,
          updatedAtUtc: now,
        };
        setSpends((prev) => prev.map((s) => (s.id === linkedSpend.id ? updatedSpend : s)));
        await saveLocalRecord('spendEntries', updatedSpend);
      }
    }
    void runSync();
  };

  const handleDeleteVehicleCare = async (record: VehicleCareRecord) => {
    const now = new Date().toISOString();
    setVehicleCareRecords((prev) => prev.filter((r) => r.id !== record.id));
    await saveLocalRecord('vehicleCareRecords', {
      ...record,
      isDeleted: true,
      updatedAtUtc: now,
    });
    if (record.spendEntryId) {
      const linkedSpend = spends.find((s) => s.id === record.spendEntryId);
      if (linkedSpend) {
        setSpends((prev) => prev.filter((s) => s.id !== linkedSpend.id));
        await saveLocalRecord('spendEntries', {
          ...linkedSpend,
          isDeleted: true,
          updatedAtUtc: now,
        });
      }
    }
    void runSync();
  };

  const handleAddMoney = async (input: {
    amountMinor: number;
    source: string;
    fromPerson: string | null;
    bucket: MoneyAdditionBucket;
    receivedDate: string;
    note: string | null;
  }) => {
    const now = new Date().toISOString();
    const receivedDate = input.receivedDate || todayIso();
    const targetCycle = getPaydayCycleForDate(cycles, receivedDate) ?? activeCycle;
    const addition: MoneyAddition = {
      id: crypto.randomUUID(),
      paydayCycleId: targetCycle?.id ?? null,
      amountMinor: input.amountMinor,
      source: input.source,
      fromPerson: input.fromPerson,
      bucket: input.bucket,
      receivedDate,
      note: input.note,
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };

    setMoneyAdditions((prev) => [addition, ...prev]);
    await saveLocalRecord('moneyAdditions', addition);
    showToast(`Added money (${input.source})`, 'good', {
      label: 'Undo',
      onClick: () => {
        setMoneyAdditions((prev) => prev.filter((a) => a.id !== addition.id));
        void saveLocalRecord('moneyAdditions', {
          ...addition,
          isDeleted: true,
          updatedAtUtc: new Date().toISOString(),
        });
        showToast('Money addition undone', 'info');
        void runSync();
      },
    });
    void runSync();
  };

  const handleReconcileBalance = async (input: { diffMinor: number }) => {
    const today = todayIso();
    if (input.diffMinor < 0) {
      await handleAddSpend({
        amountMinor: Math.abs(input.diffMinor),
        bucket: 'Wants',
        category: 'Balance Adjustment',
        note: 'Reconciled from balance verification',
        spendDate: today,
      });
    } else if (input.diffMinor > 0) {
      await handleAddMoney({
        amountMinor: input.diffMinor,
        source: 'Balance Adjustment',
        fromPerson: null,
        bucket: 'Wants',
        receivedDate: today,
        note: 'Reconciled from balance verification',
      });
    }
  };

  const handleDeleteMoney = async (id: string) => {
    const target = moneyAdditions.find((a) => a.id === id);
    if (!target) return;
    setMoneyAdditions((prev) => prev.filter((a) => a.id !== id));
    await saveLocalRecord('moneyAdditions', {
      ...target,
      isDeleted: true,
      updatedAtUtc: new Date().toISOString(),
    });
    showToast('Money entry deleted', 'info');
    void runSync();
  };

  const syncDotClass = syncStatus.toLowerCase().includes('error') || syncStatus.toLowerCase().includes('blocked')
    ? 'bad'
    : syncStatus.toLowerCase().includes('offline') || syncStatus.toLowerCase().includes('unreachable') || syncStatus.toLowerCase().includes('failed')
      ? 'warn'
      : '';

  const isMoreActive = MORE_SHEET_NAV.some((item) => item.id === screen);

  const commandItems = useMemo<CommandItem[]>(() => {
    const screenItems: CommandItem[] = (
      [
        ['home', 'Home — Today’s Overview', 'home shortcuts'],
        ['dashboard', 'Dashboard', 'kpi overview budget daily limit bills goals'],
        ['spend', 'Log Spend & Spend History', 'expense add transaction history'],
        ['add-money', 'Add Money Received', 'lent returned gift refund family friend add money'],
        ['bills', 'Bills & Due Dates', 'rent emi recharge'],
        ['needs', 'Needs', 'groceries essentials household health'],
        ['goals', 'Saving Goals', 'target savings'],
        ['food', 'Food Budget & Bills', 'meals restaurant menu'],
        ['petrol', 'Petrol Expense', 'fuel mileage odometer'],
        ['vehicle-care', 'Vehicle Care', 'service oil insurance puc maintenance'],
        ['wishlist', 'Shopping Wishlist', 'planned buy shopping wishlist'],
        ['coach', 'Money Coach', 'advice afford offline'],
        ['daily', 'Daily Spend', 'per day chart pie table breakdown'],
        ['report', 'Reports & Charts', 'income expense donut bar breakdown chart 6 months csv pdf'],
        ['settings', 'Settings', 'currency date theme sync'],
        ['payday', '5-Minute Payday Plan', 'salary wizard split'],
      ] as [Screen, string, string][]
    ).map(([id, label, keywords]) => ({
      id: `nav-${id}`,
      label,
      group: 'Screens',
      keywords,
      icon: SCREEN_ICONS[id],
      onSelect: () => setScreen(id),
    }));

    return [
      {
        id: 'act-log-spend',
        label: 'Log a new spend',
        group: 'Quick Actions',
        keywords: 'add expense',
        icon: <SpendIcon size={18} />,
        onSelect: () => setScreen('spend'),
      },
      {
        id: 'act-no-spend',
        label: 'Mark No Spend Today',
        group: 'Quick Actions',
        keywords: 'streak zero',
        icon: <HomeIcon size={18} />,
        onSelect: () => void handleLogNoSpend(),
      },
      {
        id: 'act-theme',
        label: `Switch theme (currently ${themeMode})`,
        group: 'Quick Actions',
        keywords: 'dark light system appearance',
        icon:
          themeMode === 'dark' ? (
            <MoonIcon size={18} />
          ) : themeMode === 'light' ? (
            <SunIcon size={18} />
          ) : (
            <MonitorIcon size={18} />
          ),
        onSelect: () =>
          setThemeMode((m) => (m === 'system' ? 'light' : m === 'light' ? 'dark' : 'system')),
      },
      {
        id: 'act-sync',
        label: 'Sync data now',
        group: 'Quick Actions',
        keywords: 'refresh server offline',
        icon: <ReportIcon size={18} />,
        onSelect: () =>
          void runSync().then((res) => showToast(res.message, res.ok ? 'good' : 'info')),
      },
      ...screenItems,
    ];
  }, [setScreen, themeMode, showToast]);

  if (loading) {
    return (
      <div className="app-shell">
        <main id="main" tabIndex={-1} className="main-content" aria-busy="true" aria-label="Loading application">
          <div className="card">
            <div className="skeleton" style={{ width: '45%', height: 20 }} />
            <div className="skeleton" style={{ width: '65%', height: 40 }} />
            <div className="skeleton" style={{ width: '80%', height: 16 }} />
            <div className="skeleton" style={{ width: '100%', height: 44 }} />
          </div>
          <div className="card">
            <div className="skeleton" style={{ width: '50%', height: 20 }} />
            <div className="skeleton" style={{ width: '100%', height: 16 }} />
            <div className="skeleton" style={{ width: '90%', height: 16 }} />
          </div>
        </main>
      </div>
    );
  }

  const renderNavGroups = () => (
    <div className="sidebar-nav">
      {NAV_GROUPS.map((group) => (
        <div key={group.label} className="nav-group">
          <div className="nav-group-label">{group.label}</div>
          {group.items.map((item) => (
            <button
              key={item.id}
              type="button"
              title={sidebarCollapsed ? item.label : undefined}
              className={`sidebar-link ${screen === item.id ? 'active' : ''}`}
              aria-current={screen === item.id ? 'page' : undefined}
              onClick={() => setScreen(item.id)}
            >
              {SCREEN_ICONS[item.id]}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );

  const cycleThemeMode = () =>
    setThemeMode((m) => (m === 'system' ? 'light' : m === 'light' ? 'dark' : 'system'));

  const themeLabel =
    themeMode === 'system'
      ? `Theme: System (${resolvedTheme === 'dark' ? 'Dark' : 'Light'})`
      : `Theme: ${themeMode === 'dark' ? 'Dark' : 'Light'}`;

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Skip to main content
      </a>

      <aside
        className={`sidebar ${sidebarCollapsed ? 'is-collapsed' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-brand">
          <div className="sidebar-brand-row">
            <div className="brand-lockup">
              <AppLogo size={30} className="app-logo" />
              <span className="top-bar-title">Finance Planner V2</span>
            </div>
            <button
              type="button"
              className="btn btn-icon sidebar-collapse-btn"
              aria-expanded={!sidebarCollapsed}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={() => setSidebarCollapsed((c) => !c)}
            >
              {sidebarCollapsed ? <ChevronRightIcon size={18} /> : <ChevronLeftIcon size={18} />}
            </button>
          </div>
          <button
            type="button"
            className="sync-pill"
            title={syncStatus}
            onClick={() => {
              void runSync().then((res) => {
                showToast(res.message, res.ok ? 'good' : 'info');
              });
            }}
            aria-label={`Sync status: ${syncStatus}. Click to sync now.`}
          >
            <span className={`sync-dot ${syncDotClass}`} aria-hidden="true" />
            <span>{syncStatus}</span>
          </button>
        </div>

        <nav aria-label="Primary navigation">
          {renderNavGroups()}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="btn"
            title={themeLabel}
            aria-label={themeLabel}
            onClick={cycleThemeMode}
          >
            {themeMode === 'dark' ? (
              <MoonIcon size={18} />
            ) : themeMode === 'light' ? (
              <SunIcon size={18} />
            ) : (
              <MonitorIcon size={18} />
            )}
            <span className="sidebar-theme-label">{themeLabel}</span>
          </button>
        </div>
      </aside>

      <div className="workspace-area">
        <header className="top-bar">
          <div className="top-bar-left">
            <div className="brand-lockup">
              <AppLogo size={26} className="app-logo" />
              <span className="top-bar-title">Finance Planner V2</span>
            </div>
          </div>
          <div className="top-bar-actions">
            <button
              type="button"
              className="btn btn-icon"
              aria-label="Search screens and actions"
              onClick={() => setCmdOpen(true)}
            >
              <SearchIcon size={18} />
            </button>
            <button
              type="button"
              className="sync-pill"
              onClick={() => {
                void runSync().then((res) => {
                  showToast(res.message, res.ok ? 'good' : 'info');
                });
              }}
              aria-label={`Sync status: ${syncStatus}. Tap to sync now.`}
            >
              <span className={`sync-dot ${syncDotClass}`} aria-hidden="true" />
              <span>Sync</span>
            </button>
          </div>
        </header>

        <header className="desktop-header">
          <div className="desktop-header-left">
            {screen !== 'home' ? (
              <nav aria-label="Breadcrumb" className="breadcrumbs">
                <ol>
                  <li>
                    <button
                      type="button"
                      className="breadcrumb-link"
                      onClick={() => setScreen('home')}
                    >
                      Home
                    </button>
                  </li>
                  <li aria-hidden="true" className="breadcrumb-sep">
                    /
                  </li>
                  <li aria-current="page" className="breadcrumb-current">
                    {SCREEN_TITLES[screen]}
                  </li>
                </ol>
              </nav>
            ) : (
              <span className="muted" aria-hidden="true">
                Quick Overview &amp; Shortcuts
              </span>
            )}
          </div>

          <div className="desktop-header-actions">
            <button
              type="button"
              className="cmd-trigger"
              onClick={() => setCmdOpen(true)}
              aria-label="Search screens and actions (Ctrl+K)"
            >
              <SearchIcon size={16} />
              <span>Search...</span>
              <kbd className="kbd-chip">Ctrl+K</kbd>
            </button>

            {screen !== 'home' && screen !== 'spend' && screen !== 'payday' && (
              <button
                type="button"
                className="btn btn-primary btn-nowrap"
                onClick={() => setScreen('spend')}
              >
                + Log Spend
              </button>
            )}
          </div>
        </header>

        <main
          id="main"
          tabIndex={-1}
          className={`main-content ${screen === 'payday' || screen === 'settings' ? 'main-content--narrow' : ''}`}
        >
          <div className="page-header">
            <div className="page-header-text">
              <h1 className="h1">{SCREEN_TITLES[screen]}</h1>
            </div>
          </div>
        {localLoadError && (
          <div className="banner banner-info banner-row" role="alert">
            <span>{localLoadError}</span>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => window.location.reload()}
            >
              Retry
            </button>
          </div>
        )}
        <Suspense
          fallback={
            <div className="card card-span-full" aria-busy="true" aria-label="Loading screen">
              <div className="skeleton" style={{ width: '40%', height: 18 }} />
              <div className="skeleton" style={{ width: '100%', height: 48 }} />
              <div className="skeleton" style={{ width: '75%', height: 14 }} />
            </div>
          }
        >
        {screen === 'home' && (
          <HomeScreen
            settings={settings}
            cycles={cycles}
            spends={spends}
            moneyAdditions={moneyAdditions}
            bills={bills.filter((b) => (b.kind ?? 'Bill') === 'Bill')}
            overrides={overrides}
            petrolExpenses={petrolExpenses}
            wishlistItems={wishlistItems}
            vehicleCareRecords={vehicleCareRecords}
            onNavigate={(target) => setScreen(target)}
            onReconcileBalance={handleReconcileBalance}
            onAddSalary={async ({ amountMinor }) => {
              await handleAddMoney({
                amountMinor,
                source: 'Salary',
                fromPerson: null,
                bucket: 'Needs',
                receivedDate: todayIso(),
                note: 'Salary added',
              });
            }}
            onShowToast={showToast}
          />
        )}

        {(screen === 'dashboard' || screen === 'daily' || screen === 'report') && (
          <DashboardScreen
            settings={settings}
            cycles={cycles}
            spends={spends}
            moneyAdditions={moneyAdditions}
            bills={bills.filter((b) => (b.kind ?? 'Bill') === 'Bill')}
            goals={goals}
            overrides={overrides}
            paydayDraftStep={paydayDraft?.step ?? null}
            initialTab={
              (screen === 'daily'
                ? 'daily'
                : screen === 'report'
                  ? 'monthly'
                  : 'overview') as DashboardSectionTab
            }
            onStartPaydayWizard={openPaydayWizard}
            onNavigate={(target) => setScreen(target)}
          />
        )}

        {screen === 'food' && (
          <FoodBudgetScreen
            settings={settings}
            activeCycle={activeCycle}
            spends={spends}
            menuItems={foodMenuItems}
            foodBills={foodBills}
            onAllocateBudget={(m) => void handleAllocateFoodBudget(m)}
            onAddMenuItem={(item) => void handleAddFoodMenuItem(item)}
            onDeleteMenuItem={(id) => void handleDeleteFoodMenuItem(id)}
            onGenerateBill={(input) => handleGenerateFoodBill(input)}
            onDeleteBill={(bill) => void handleDeleteFoodBill(bill)}
          />
        )}

        {screen === 'add-money' && (
          <AddMoneyScreen
            settings={settings}
            activeCycle={activeCycle}
            moneyAdditions={moneyAdditions}
            onAddMoney={(m) => void handleAddMoney(m)}
            onDeleteMoney={(id) => void handleDeleteMoney(id)}
          />
        )}

        {screen === 'spend' && (
          <SpendLogScreen
            settings={settings}
            activeCycle={activeCycle}
            spends={spends}
            spendTemplates={spendTemplates}
            onAddSpend={(e) => void handleAddSpend(e)}
            onDeleteSpend={(id) => void handleDeleteSpend(id)}
            onUseTemplate={(tpl) => void handleUseSpendTemplate(tpl)}
            onSaveTemplate={(tpl) => void handleSaveSpendTemplate(tpl)}
            onDeleteTemplate={(id) => void handleDeleteSpendTemplate(id)}
            onOpenPaydayWizard={openPaydayWizard}
            onOpenPetrolScreen={() => setScreen('petrol')}
          />
        )}

        {screen === 'petrol' && (
          <PetrolScreen
            settings={settings}
            activeCycle={activeCycle}
            petrolExpenses={petrolExpenses}
            onAddPetrolExpense={(p) => void handleAddPetrolExpense(p)}
            onDeletePetrolExpense={(p) => void handleDeletePetrolExpense(p)}
          />
        )}

        {screen === 'wishlist' && (
          <WishlistScreen
            settings={settings}
            activeCycle={activeCycle}
            spends={spends}
            wishlistItems={wishlistItems}
            onAddWishlistItem={(w) => void handleAddWishlistItem(w)}
            onUpdateWishlistItem={(item, u) => void handleUpdateWishlistItem(item, u)}
            onMarkPurchased={(w) => void handleMarkWishlistPurchased(w)}
            onDeleteWishlistItem={(w) => void handleDeleteWishlistItem(w)}
          />
        )}

        {screen === 'vehicle-care' && (
          <VehicleCareScreen
            settings={settings}
            activeCycle={activeCycle}
            petrolExpenses={petrolExpenses}
            vehicleCareRecords={vehicleCareRecords}
            onAddVehicleCare={(v) => void handleAddVehicleCare(v)}
            onUpdateVehicleCare={(rec, u) => void handleUpdateVehicleCare(rec, u)}
            onDeleteVehicleCare={(v) => void handleDeleteVehicleCare(v)}
          />
        )}

        {screen === 'bills' && (
          <BillsScreen
            key="bills"
            mode="bills"
            settings={settings}
            bills={bills.filter((b) => (b.kind ?? 'Bill') === 'Bill')}
            spends={spends}
            paydayDraftStep={paydayDraft?.step ?? null}
            onResumePayday={openPaydayWizard}
            onAddBill={(b) => void handleAddBill(b)}
            onUpdateBill={(id, u) => void handleUpdateBill(id, u)}
            onMarkPaid={(b) => void handleMarkBillPaid(b)}
            onDeleteBill={(id) => void handleDeleteBill(id)}
          />
        )}

        {screen === 'needs' && (
          <BillsScreen
            key="needs"
            mode="needs"
            settings={settings}
            bills={bills.filter((b) => b.kind === 'Need')}
            spends={spends}
            paydayDraftStep={paydayDraft?.step ?? null}
            onResumePayday={openPaydayWizard}
            onAddBill={(b) => void handleAddBill(b)}
            onUpdateBill={(id, u) => void handleUpdateBill(id, u)}
            onMarkPaid={(b) => void handleMarkBillPaid(b)}
            onDeleteBill={(id) => void handleDeleteBill(id)}
          />
        )}

        {screen === 'goals' && (
          <GoalsScreen
            settings={settings}
            activeCycle={activeCycle}
            goals={goals}
            onAddGoal={(g) => void handleAddGoal(g)}
            onUpdateGoal={(g, u) => void handleUpdateGoal(g, u)}
            onAddProgress={(g, m) => void handleAddGoalProgress(g, m)}
            onDeleteGoal={(id) => void handleDeleteGoal(id)}
          />
        )}

        {screen === 'coach' && (
          <CoachScreen
            settings={settings}
            cycles={cycles}
            spends={spends}
            goals={goals}
            overrides={overrides}
          />
        )}

        {screen === 'settings' && (
          <SettingsScreen
            settings={settings}
            themeMode={themeMode}
            resolvedTheme={resolvedTheme}
            syncStatus={syncStatus}
            onChangeThemeMode={setThemeMode}
            onSaveSettings={(u) => void handleSaveSettings(u)}
            onSetTodayOverride={(l, r) => void handleSetTodayOverride(l, r)}
            onSyncNow={() => void runSync()}
          />
        )}

        {screen === 'payday' && (
          <PaydayWizard
            settings={settings}
            bills={bills.filter((b) => (b.kind ?? 'Bill') === 'Bill')}
            draft={paydayDraft ?? createInitialPaydayDraft()}
            onChangeDraft={handlePaydayDraftChange}
            onComplete={(c, d) => void handlePaydayComplete(c, d)}
            onSkip={(c) => void handlePaydaySkip(c)}
            onCancel={handleDiscardPaydayDraft}
            onGoBills={() => setScreen('bills')}
          />
        )}
        </Suspense>
      </main>
      </div>

      <nav className="bottom-nav" aria-label="Quick navigation">
        <button
          type="button"
          className={`nav-item ${screen === 'home' ? 'active' : ''}`}
          aria-current={screen === 'home' ? 'page' : undefined}
          onClick={() => setScreen('home')}
        >
          {SCREEN_ICONS.home}
          <span>Home</span>
        </button>
        <button
          type="button"
          className={`nav-item ${screen === 'bills' ? 'active' : ''}`}
          aria-current={screen === 'bills' ? 'page' : undefined}
          onClick={() => setScreen('bills')}
        >
          {SCREEN_ICONS.bills}
          <span>Bills</span>
        </button>
        <button
          type="button"
          className={`nav-item nav-item-add ${screen === 'spend' ? 'active' : ''}`}
          aria-label="Log spend"
          aria-current={screen === 'spend' ? 'page' : undefined}
          onClick={() => setScreen('spend')}
        >
          <span className="nav-item-add-btn" aria-hidden="true">
            <PlusIcon size={20} />
          </span>
          <span>Log</span>
        </button>
        <button
          type="button"
          className={`nav-item ${screen === 'goals' ? 'active' : ''}`}
          aria-current={screen === 'goals' ? 'page' : undefined}
          onClick={() => setScreen('goals')}
        >
          {SCREEN_ICONS.goals}
          <span>Goals</span>
        </button>
        <button
          ref={menuBtnRef}
          type="button"
          className={`nav-item ${drawerOpen || isMoreActive ? 'active' : ''}`}
          aria-expanded={drawerOpen}
          aria-controls="mobile-nav-drawer"
          onClick={() => setDrawerOpen((prev) => !prev)}
        >
          <MenuIcon size={18} />
          <span>Menu</span>
        </button>
      </nav>

      {drawerOpen && (
        <div
          className="drawer-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setDrawerOpen(false);
              menuBtnRef.current?.focus();
            }
          }}
        >
          <div
            id="mobile-nav-drawer"
            className="drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
          >
            <div className="row-nowrap">
              <div className="brand-lockup">
                <AppLogo size={26} className="app-logo" />
                <h2 className="h3">Finance Planner V2</h2>
              </div>
              <button
                ref={drawerCloseRef}
                type="button"
                className="btn btn-icon"
                aria-label="Close menu"
                onClick={() => {
                  setDrawerOpen(false);
                  menuBtnRef.current?.focus();
                }}
              >
                <CloseIcon size={20} />
              </button>
            </div>

            <nav aria-label="All screens">
              {renderNavGroups()}
            </nav>

            <div className="sidebar-footer">
              <button
                type="button"
                className="btn"
                onClick={cycleThemeMode}
              >
                {themeMode === 'dark' ? (
                  <MoonIcon size={18} />
                ) : themeMode === 'light' ? (
                  <SunIcon size={18} />
                ) : (
                  <MonitorIcon size={18} />
                )}
                <span>{themeLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <CommandPalette
        open={cmdOpen}
        items={commandItems}
        onClose={() => setCmdOpen(false)}
      />
      <ToastHost toasts={toasts} onDismiss={dismissToast} />
      <ConfirmDialog
        open={confirmState !== null}
        title={confirmState?.title ?? ''}
        message={confirmState?.message ?? ''}
        confirmLabel={confirmState?.confirmLabel ?? 'Confirm'}
        destructive
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}

export default App;
