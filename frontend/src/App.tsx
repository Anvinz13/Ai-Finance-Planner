import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppLogo } from './components/AppLogo';
import { ConfirmDialog } from './components/ConfirmDialog';
import {
  BillsIcon,
  CloseIcon,
  CoachIcon,
  FoodIcon,
  GoalsIcon,
  HomeIcon,
  MenuIcon,
  PetrolIcon,
  ReportIcon,
  SettingsIcon,
  SpendIcon,
  SplitIcon,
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
  getParticipantPaidMinor,
  getPaydayCycleForDate,
  parseSplitParticipants,
  todayIso,
} from './domain/finance';
import type { SplitPrefill } from './screens/GoogleSplitScreen';
import { HomeScreen } from './screens/HomeScreen';
import { SpendLogScreen } from './screens/SpendLogScreen';

const PaydayWizard = lazy(() =>
  import('./components/PaydayWizard').then((m) => ({ default: m.PaydayWizard })),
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
const GoogleSplitScreen = lazy(() =>
  import('./screens/GoogleSplitScreen').then((m) => ({ default: m.GoogleSplitScreen })),
);
const MonthlyReportScreen = lazy(() =>
  import('./screens/MonthlyReportScreen').then((m) => ({ default: m.MonthlyReportScreen })),
);
const PetrolScreen = lazy(() =>
  import('./screens/PetrolScreen').then((m) => ({ default: m.PetrolScreen })),
);
const SettingsScreen = lazy(() =>
  import('./screens/SettingsScreen').then((m) => ({ default: m.SettingsScreen })),
);
import type {
  Bill,
  BillCategory,
  BillRepeat,
  DailyLimitOverride,
  ExpenseSplit,
  FoodBill,
  FoodBillLineItem,
  FoodMenuItem,
  PaydayCycle,
  PaydayPlanDraft,
  PetrolExpense,
  SavingGoal,
  SpendBucket,
  SpendEntry,
  SplitMode,
  SplitParticipant,
  SplitSourceType,
  UserSettings,
} from './types/models';

type Screen =
  | 'home'
  | 'food'
  | 'spend'
  | 'petrol'
  | 'bills'
  | 'split'
  | 'goals'
  | 'coach'
  | 'report'
  | 'settings'
  | 'payday';

const VALID_SCREENS = new Set<Screen>([
  'home',
  'food',
  'spend',
  'petrol',
  'bills',
  'split',
  'goals',
  'coach',
  'report',
  'settings',
  'payday',
]);

function parseScreenFromHash(): Screen {
  const raw = window.location.hash.replace(/^#\/?/, '').trim() as Screen;
  return VALID_SCREENS.has(raw) ? raw : 'home';
}

function getInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem('afp-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage access errors
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

const SCREEN_ICONS: Record<Screen, ReactNode> = {
  home: <HomeIcon size={18} />,
  spend: <SpendIcon size={18} />,
  bills: <BillsIcon size={18} />,
  goals: <GoalsIcon size={18} />,
  coach: <CoachIcon size={18} />,
  food: <FoodIcon size={18} />,
  petrol: <PetrolIcon size={18} />,
  split: <SplitIcon size={18} />,
  report: <ReportIcon size={18} />,
  settings: <SettingsIcon size={18} />,
  payday: <GoalsIcon size={18} />,
};

const PRIMARY_NAV: { id: Screen; label: string; short: string }[] = [
  { id: 'home', label: 'Home', short: 'Home' },
  { id: 'spend', label: 'Log Spend', short: 'Spend' },
  { id: 'bills', label: 'Bills', short: 'Bills' },
  { id: 'goals', label: 'Goals', short: 'Goals' },
];

const NAV_GROUPS: { label: string; items: { id: Screen; label: string }[] }[] = [
  {
    label: 'Daily Flow',
    items: [
      { id: 'home', label: 'Home' },
      { id: 'spend', label: 'Log Spend' },
      { id: 'bills', label: 'Bills' },
      { id: 'goals', label: 'Goals' },
    ],
  },
  {
    label: 'Trackers & Tools',
    items: [
      { id: 'food', label: 'Food Budget' },
      { id: 'petrol', label: 'Petrol Expense' },
      { id: 'split', label: 'Google Split' },
      { id: 'coach', label: 'Money Coach' },
    ],
  },
  {
    label: 'Insights & App',
    items: [
      { id: 'report', label: 'Monthly Report' },
      { id: 'settings', label: 'Settings' },
    ],
  },
];

const MORE_SHEET_NAV: { id: Screen; label: string }[] = [
  { id: 'food', label: 'Food Budget' },
  { id: 'petrol', label: 'Petrol Expense' },
  { id: 'split', label: 'Google Split' },
  { id: 'coach', label: 'Money Coach' },
  { id: 'report', label: 'Monthly Report' },
  { id: 'settings', label: 'Settings' },
];

const SCREEN_TITLES: Record<Screen, string> = {
  home: "Today's Overview",
  food: 'Food Budget & Bills',
  spend: 'Log Spend',
  petrol: 'Petrol Expense',
  bills: 'Bills & Due Dates',
  split: 'Google Split',
  goals: 'Saving Goals',
  coach: 'Money Coach',
  report: 'Monthly Report',
  settings: 'Settings',
  payday: '5-Minute Payday Plan',
};

export function App() {
  const [screen, setScreenState] = useState<Screen>(() => parseScreenFromHash());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => getInitialTheme());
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
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'good') => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [cycles, setCycles] = useState<PaydayCycle[]>([]);
  const [spends, setSpends] = useState<SpendEntry[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [goals, setGoals] = useState<SavingGoal[]>([]);
  const [overrides, setOverrides] = useState<DailyLimitOverride[]>([]);
  const [foodMenuItems, setFoodMenuItems] = useState<FoodMenuItem[]>([]);
  const [foodBills, setFoodBills] = useState<FoodBill[]>([]);
  const [petrolExpenses, setPetrolExpenses] = useState<PetrolExpense[]>([]);
  const [expenseSplits, setExpenseSplits] = useState<ExpenseSplit[]>([]);
  const [splitPrefill, setSplitPrefill] = useState<SplitPrefill | null>(null);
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
    setExpenseSplits(snap.expenseSplits);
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
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('afp-theme', theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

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
    petrolLiters?: number | null;
    petrolOdometerKm?: number | null;
  }) => {
    const now = new Date().toISOString();
    const today = todayIso();
    const entry: SpendEntry = {
      id: crypto.randomUUID(),
      paydayCycleId: activeCycle?.id ?? null,
      amountMinor: input.amountMinor,
      bucket: input.bucket,
      category: input.category,
      note: input.note,
      spendDate: today,
      isNoSpend: false,
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };
    setSpends((prev) => [entry, ...prev]);
    await saveLocalRecord('spendEntries', entry);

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
        expenseDate: today,
        note: input.note,
        paydayCycleId: activeCycle?.id ?? null,
        createdAtUtc: now,
        updatedAtUtc: now,
        isDeleted: false,
      };
      setPetrolExpenses((prev) => [petrol, ...prev]);
      await saveLocalRecord('petrolExpenses', petrol);
    }

    setScreen('home');
    showToast(`${input.category} spend logged`);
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
    showToast('No Spend day recorded!');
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
    name: string;
    category: BillCategory;
    amountMinor: number;
    dueDate: string;
    repeat: BillRepeat;
  }) => {
    const bill: Bill = {
      id: crypto.randomUUID(),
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
    showToast(`Bill "${input.name}" added`);
    void runSync();
  };

  const handleMarkBillPaid = async (bill: Bill) => {
    const now = new Date().toISOString();
    const today = todayIso();

    // Deduct from Needs first
    const spend: SpendEntry = {
      id: crypto.randomUUID(),
      paydayCycleId: activeCycle?.id ?? null,
      amountMinor: bill.amountMinor,
      bucket: 'Needs',
      category: bill.category,
      note: `Bill: ${bill.name}`,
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
        : { ...bill, dueDate: getNextBillDueDate(bill.dueDate, bill.repeat), updatedAtUtc: now };

    setBills((prev) => prev.map((b) => (b.id === bill.id ? updatedBill : b)));
    await saveLocalRecord('bills', updatedBill);
    showToast(`Marked "${bill.name}" as paid`);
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
    showToast(`Bill "${target.name}" deleted`, 'info');
    void runSync();
  };

  const handleDeleteBill = (id: string) => {
    const target = bills.find((b) => b.id === id);
    if (!target) return;
    setConfirmState({
      title: 'Delete bill?',
      message: `Delete "${target.name}"? Any future due reminders for this bill will stop.`,
      confirmLabel: 'Delete Bill',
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
    showToast(`Goal "${input.name}" created`);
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
    showToast(`Added savings to "${goal.name}"`);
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

  const handleOpenGoogleSplit = (prefill: SplitPrefill) => {
    setSplitPrefill(prefill);
    setScreen('split');
  };

  const handleCreateSplit = async (input: {
    title: string;
    totalAmountMinor: number;
    splitMode: SplitMode;
    participants: SplitParticipant[];
    sourceType: SplitSourceType;
    sourceId: string | null;
    bucket: SpendBucket;
    note: string | null;
    splitDate: string;
  }) => {
    const now = new Date().toISOString();
    const split: ExpenseSplit = {
      id: crypto.randomUUID(),
      title: input.title,
      totalAmountMinor: input.totalAmountMinor,
      splitMode: input.splitMode,
      paidBy: 'You',
      participantsJson: JSON.stringify(input.participants),
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      bucket: input.bucket,
      note: input.note,
      splitDate: input.splitDate || todayIso(),
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };
    setExpenseSplits((prev) => [split, ...prev]);
    await saveLocalRecord('expenseSplits', split);
    void runSync();
  };

  const handleSettleSplitParticipant = async (
    split: ExpenseSplit,
    participantId: string,
    amountMinor: number,
    bucket: SpendBucket,
  ) => {
    const now = new Date().toISOString();
    const today = todayIso();
    const participants = parseSplitParticipants(split.participantsJson);
    const target = participants.find((p) => p.id === participantId && !p.isSelf);
    if (!target) return;

    const alreadyPaid = getParticipantPaidMinor(target);
    const remaining = Math.max(0, target.shareMinor - alreadyPaid);
    if (remaining <= 0) return;

    const appliedMinor = Math.min(amountMinor, remaining);
    if (appliedMinor <= 0) return;

    const updatedParticipants = participants.map((p) => {
      if (p.id !== participantId) return p;
      const nextPaid = alreadyPaid + appliedMinor;
      return {
        ...p,
        paidMinor: nextPaid,
        paidDate: today,
        isPaid: nextPaid >= p.shareMinor,
      };
    });

    const updatedSplit: ExpenseSplit = {
      ...split,
      participantsJson: JSON.stringify(updatedParticipants),
      updatedAtUtc: now,
    };

    const targetCycle = getPaydayCycleForDate(cycles, split.splitDate);
    const noteParts = [`Split: ${split.title} (${target.name})`];
    if (split.note) noteParts.push(split.note);

    // Use split.splitDate so settling last month's split this month still counts against last month's total.
    const spendEntry: SpendEntry = {
      id: crypto.randomUUID(),
      paydayCycleId: targetCycle?.id ?? null,
      amountMinor: appliedMinor,
      bucket,
      category: 'Google Split',
      note: noteParts.join(' — '),
      spendDate: split.splitDate,
      isNoSpend: false,
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };

    setExpenseSplits((prev) => prev.map((s) => (s.id === split.id ? updatedSplit : s)));
    setSpends((prev) => [spendEntry, ...prev]);
    await saveLocalRecord('expenseSplits', updatedSplit);
    await saveLocalRecord('spendEntries', spendEntry);
    void runSync();
  };

  const handleDeleteSplit = async (id: string) => {
    const target = expenseSplits.find((s) => s.id === id);
    if (!target) return;
    setExpenseSplits((prev) => prev.filter((s) => s.id !== id));
    await saveLocalRecord('expenseSplits', {
      ...target,
      isDeleted: true,
      updatedAtUtc: new Date().toISOString(),
    });
    void runSync();
  };

  const syncDotClass = syncStatus.toLowerCase().includes('error') || syncStatus.toLowerCase().includes('blocked')
    ? 'bad'
    : syncStatus.toLowerCase().includes('offline')
      ? 'warn'
      : '';

  const isMoreActive = MORE_SHEET_NAV.some((item) => item.id === screen);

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

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Skip to main content
      </a>

      <aside className="sidebar" aria-label="Primary navigation">
        <div className="sidebar-brand">
          <div className="brand-lockup">
            <AppLogo size={30} className="app-logo" />
            <span className="top-bar-title">AI Finance Planner</span>
          </div>
          <button
            type="button"
            className="sync-pill"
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
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          >
            {theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
          </button>
        </div>
      </aside>

      <div className="workspace-area">
        <header className="top-bar">
          <div className="top-bar-left">
            <button
              ref={menuBtnRef}
              type="button"
              className="btn btn-icon"
              aria-expanded={drawerOpen}
              aria-controls="mobile-nav-drawer"
              aria-label="Open navigation menu"
              onClick={() => setDrawerOpen(true)}
            >
              <MenuIcon size={20} />
            </button>
            <div className="brand-lockup">
              <AppLogo size={26} className="app-logo" />
              <span className="top-bar-title">{SCREEN_TITLES[screen]}</span>
            </div>
          </div>
          <div className="top-bar-actions">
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
          <h1 className="h2">{SCREEN_TITLES[screen]}</h1>
          {screen !== 'spend' && screen !== 'payday' && (
            <button
              type="button"
              className="btn btn-primary btn-nowrap"
              onClick={() => setScreen('spend')}
            >
              + Log Spend
            </button>
          )}
        </header>

        <main
          id="main"
          tabIndex={-1}
          className={`main-content ${screen === 'payday' || screen === 'settings' ? 'main-content--narrow' : ''}`}
        >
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
            bills={bills}
            overrides={overrides}
            petrolExpenses={petrolExpenses}
            expenseSplits={expenseSplits}
            paydayDraftStep={paydayDraft?.step ?? null}
            onGoSpend={() => setScreen('spend')}
            onGoFood={() => setScreen('food')}
            onGoPetrol={() => setScreen('petrol')}
            onGoSplit={() => setScreen('split')}
            onLogNoSpend={() => void handleLogNoSpend()}
            onStartPaydayWizard={openPaydayWizard}
            onDiscardPaydayDraft={handleDiscardPaydayDraft}
            onGoBills={() => setScreen('bills')}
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
            onSplitBill={(prefill) => handleOpenGoogleSplit(prefill)}
          />
        )}

        {screen === 'spend' && (
          <SpendLogScreen
            settings={settings}
            activeCycle={activeCycle}
            spends={spends}
            onAddSpend={(e) => void handleAddSpend(e)}
            onDeleteSpend={(id) => void handleDeleteSpend(id)}
            onOpenPaydayWizard={openPaydayWizard}
            onOpenPetrolScreen={() => setScreen('petrol')}
            onSplitSpend={(prefill) => handleOpenGoogleSplit(prefill)}
          />
        )}

        {screen === 'petrol' && (
          <PetrolScreen
            settings={settings}
            activeCycle={activeCycle}
            petrolExpenses={petrolExpenses}
            onAddPetrolExpense={(p) => void handleAddPetrolExpense(p)}
            onDeletePetrolExpense={(p) => void handleDeletePetrolExpense(p)}
            onSplitPetrol={(prefill) => handleOpenGoogleSplit(prefill)}
          />
        )}

        {screen === 'bills' && (
          <BillsScreen
            settings={settings}
            bills={bills}
            expenseSplits={expenseSplits}
            paydayDraftStep={paydayDraft?.step ?? null}
            onResumePayday={openPaydayWizard}
            onAddBill={(b) => void handleAddBill(b)}
            onMarkPaid={(b) => void handleMarkBillPaid(b)}
            onDeleteBill={(id) => void handleDeleteBill(id)}
            onSplitBill={(prefill) => handleOpenGoogleSplit(prefill)}
            onGoSplit={() => setScreen('split')}
          />
        )}

        {screen === 'split' && (
          <GoogleSplitScreen
            settings={settings}
            splits={expenseSplits}
            prefill={splitPrefill}
            onClearPrefill={() => setSplitPrefill(null)}
            onCreateSplit={(s) => void handleCreateSplit(s)}
            onSettleParticipant={(sp, pid, amt, bkt) =>
              void handleSettleSplitParticipant(sp, pid, amt, bkt)
            }
            onDeleteSplit={(id) => void handleDeleteSplit(id)}
          />
        )}

        {screen === 'goals' && (
          <GoalsScreen
            settings={settings}
            activeCycle={activeCycle}
            goals={goals}
            onAddGoal={(g) => void handleAddGoal(g)}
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

        {screen === 'report' && (
          <MonthlyReportScreen settings={settings} cycles={cycles} spends={spends} />
        )}

        {screen === 'settings' && (
          <SettingsScreen
            settings={settings}
            theme={theme}
            syncStatus={syncStatus}
            onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            onSaveSettings={(u) => void handleSaveSettings(u)}
            onSetTodayOverride={(l, r) => void handleSetTodayOverride(l, r)}
            onSyncNow={() => void runSync()}
          />
        )}

        {screen === 'payday' && (
          <PaydayWizard
            settings={settings}
            bills={bills}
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
        {PRIMARY_NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${screen === item.id ? 'active' : ''}`}
            aria-current={screen === item.id ? 'page' : undefined}
            onClick={() => setScreen(item.id)}
          >
            {SCREEN_ICONS[item.id]}
            <span>{item.short}</span>
          </button>
        ))}
        <button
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
                <h2 className="h3">AI Finance Planner</h2>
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
                onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              >
                {theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              </button>
            </div>
          </div>
        </div>
      )}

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
