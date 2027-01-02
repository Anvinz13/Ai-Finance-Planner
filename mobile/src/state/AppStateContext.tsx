import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ToastHost, type ToastMessage } from '../components/ToastHost';
import {
  clearPaydayDraft,
  DEFAULT_SETTINGS,
  loadBalanceVerifiedAt,
  loadInitialBalance,
  loadLocalSnapshot,
  loadNotificationPrefs,
  loadPaydayDraft,
  saveBalanceVerifiedAt,
  saveInitialBalance,
  saveLocalRecord,
  saveNotificationPrefs,
  savePaydayDraft,
} from '../db/localDb';
import { syncWithServer } from '../db/syncService';
import {
  calculatePaydaySplit,
  getActivePaydayCycle,
  getNextBillDueDate,
  getPaydayCycleForDate,
  todayIso,
  type InitialBalanceConfig,
} from '../domain/finance';
import {
  cancelBillNotification,
  rescheduleBillNotifications,
} from '../services/notificationService';
import type {
  Bill,
  BillCategory,
  BillRepeat,
  DailyLimitOverride,
  ExpenseSplit,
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
} from '../types/models';
import { generateId } from '../utils/id';

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}

interface AppStateContextValue {
  loading: boolean;
  loadError: string | null;
  syncStatus: string;
  syncing: boolean;
  settings: UserSettings;
  activeCycle: PaydayCycle | null;
  cycles: PaydayCycle[];
  spends: SpendEntry[];
  bills: Bill[];
  needs: Bill[];
  goals: SavingGoal[];
  overrides: DailyLimitOverride[];
  foodMenuItems: FoodMenuItem[];
  foodBills: FoodBill[];
  petrolExpenses: PetrolExpense[];
  expenseSplits: ExpenseSplit[];
  spendTemplates: SpendTemplate[];
  wishlistItems: WishlistItem[];
  vehicleCareRecords: VehicleCareRecord[];
  moneyAdditions: MoneyAddition[];
  paydayDraft: PaydayPlanDraft | null;
  initialBalance: InitialBalanceConfig | null;
  balanceVerifiedAt: string | null;
  notificationsEnabled: boolean;
  daysBeforeDue: number;
  reloadLocal: () => Promise<void>;
  runSync: () => Promise<{ ok: boolean; message: string }>;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  confirmAction: (opts: ConfirmOptions) => void;
  setInitialBalanceConfig: (cfg: InitialBalanceConfig | null) => Promise<void>;
  markBalanceVerified: () => Promise<void>;
  reconcileBalance: (diffMinor: number) => Promise<void>;
  setNotificationSettings: (enabled: boolean, daysBefore: number) => Promise<void>;
  saveSettings: (updated: UserSettings) => Promise<void>;
  setTodayOverride: (limitMinor: number, reason: string) => Promise<void>;
  updatePaydayDraft: (draft: PaydayPlanDraft) => void;
  completePayday: (
    input: {
      salaryMinor: number;
      paydayDate: string;
      needsPercent: number;
      wantsPercent: number;
      savingsPercent: number;
      dailyLimitMinor: number | null;
    },
    isDraft?: boolean,
  ) => Promise<void>;
  skipPayday: (paydayDate: string) => Promise<void>;
  discardPaydayDraft: () => Promise<void>;
  addSpend: (input: {
    amountMinor: number;
    bucket: SpendBucket;
    category: string;
    note: string | null;
    spendDate: string;
  }) => Promise<void>;
  deleteSpend: (id: string) => Promise<void>;
  logNoSpendToday: () => Promise<void>;
  useSpendTemplate: (tpl: SpendTemplate) => Promise<void>;
  saveSpendTemplate: (input: {
    name: string;
    amountMinor: number;
    bucket: SpendBucket;
    category: string;
    note: string | null;
  }) => Promise<void>;
  deleteSpendTemplate: (id: string) => Promise<void>;
  addBill: (input: {
    kind: 'Bill' | 'Need';
    name: string;
    category: BillCategory;
    amountMinor: number;
    dueDate: string;
    repeat: BillRepeat;
  }) => Promise<void>;
  updateBill: (
    id: string,
    updates: {
      name: string;
      category: BillCategory;
      amountMinor: number;
      dueDate: string;
      repeat: BillRepeat;
    },
  ) => Promise<void>;
  markBillPaid: (bill: Bill) => Promise<void>;
  deleteBill: (id: string) => Promise<void>;
  addGoal: (input: {
    name: string;
    targetAmountMinor: number;
    targetDate: string;
    linkedToSavingsShare: boolean;
  }) => Promise<void>;
  updateGoal: (
    goal: SavingGoal,
    updates: {
      name: string;
      targetAmountMinor: number;
      savedAmountMinor: number;
      targetDate: string;
      linkedToSavingsShare: boolean;
    },
  ) => Promise<void>;
  addGoalProgress: (goal: SavingGoal, addMinor: number) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  allocateFoodBudget: (foodBudgetMinor: number) => Promise<void>;
  addFoodMenuItem: (input: { name: string; category: string; priceMinor: number }) => Promise<void>;
  deleteFoodMenuItem: (id: string) => Promise<void>;
  generateFoodBill: (input: {
    items: FoodBillLineItem[];
    totalAmountMinor: number;
    bucket: SpendBucket;
    note: string | null;
  }) => FoodBill;
  deleteFoodBill: (bill: FoodBill) => Promise<void>;
  addPetrolExpense: (input: {
    amountMinor: number;
    liters: number | null;
    pricePerLiterMinor: number | null;
    odometerKm: number | null;
    stationName: string | null;
    vehicleName: string | null;
    expenseDate: string;
    note: string | null;
  }) => Promise<void>;
  deletePetrolExpense: (p: PetrolExpense) => Promise<void>;
  addWishlistItem: (input: {
    name: string;
    category: string;
    estimatedPriceMinor: number;
    bucket: SpendBucket;
    priority: WishlistPriority;
    storeOrLink: string | null;
    note: string | null;
  }) => Promise<void>;
  updateWishlistItem: (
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
  ) => Promise<void>;
  markWishlistPurchased: (item: WishlistItem) => Promise<void>;
  deleteWishlistItem: (item: WishlistItem) => Promise<void>;
  addVehicleCare: (input: {
    vehicleName: string;
    serviceType: VehicleServiceType;
    amountMinor: number;
    odometerKm: number | null;
    serviceDate: string;
    nextDueDate: string | null;
    nextDueOdometerKm: number | null;
    note: string | null;
  }) => Promise<void>;
  updateVehicleCare: (
    rec: VehicleCareRecord,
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
  ) => Promise<void>;
  deleteVehicleCare: (rec: VehicleCareRecord) => Promise<void>;
  addMoney: (input: {
    amountMinor: number;
    source: string;
    fromPerson: string | null;
    bucket: MoneyAdditionBucket;
    receivedDate: string;
    note: string | null;
  }) => Promise<void>;
  deleteMoney: (id: string) => Promise<void>;
  addExpenseSplit: (split: ExpenseSplit) => Promise<void>;
  updateExpenseSplit: (split: ExpenseSplit) => Promise<void>;
  deleteExpenseSplit: (split: ExpenseSplit) => Promise<void>;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function createInitialPaydayDraft(): PaydayPlanDraft {
  return {
    step: 1,
    salaryText: '',
    paydayDate: todayIso(),
    needsPctText: '50',
    wantsPctText: '30',
    savingsPctText: '20',
    dailyLimitText: '',
    warnSkip: false,
  };
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState('Offline ready');
  const [syncing, setSyncing] = useState(false);

  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [cycles, setCycles] = useState<PaydayCycle[]>([]);
  const [spends, setSpends] = useState<SpendEntry[]>([]);
  const [allBills, setAllBills] = useState<Bill[]>([]);
  const [goals, setGoals] = useState<SavingGoal[]>([]);
  const [overrides, setOverrides] = useState<DailyLimitOverride[]>([]);
  const [foodMenuItems, setFoodMenuItems] = useState<FoodMenuItem[]>([]);
  const [foodBills, setFoodBills] = useState<FoodBill[]>([]);
  const [petrolExpenses, setPetrolExpenses] = useState<PetrolExpense[]>([]);
  const [expenseSplits, setExpenseSplits] = useState<ExpenseSplit[]>([]);
  const [spendTemplates, setSpendTemplates] = useState<SpendTemplate[]>([]);
  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>([]);
  const [vehicleCareRecords, setVehicleCareRecords] = useState<VehicleCareRecord[]>([]);
  const [moneyAdditions, setMoneyAdditions] = useState<MoneyAddition[]>([]);
  const [paydayDraft, setPaydayDraft] = useState<PaydayPlanDraft | null>(null);
  const [initialBalance, setInitialBalance] = useState<InitialBalanceConfig | null>(null);
  const [balanceVerifiedAt, setBalanceVerifiedAt] = useState<string | null>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [daysBeforeDue, setDaysBeforeDue] = useState(1);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'good') => {
    const id = generateId();
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  const confirmAction = useCallback((opts: ConfirmOptions) => {
    setConfirmState(opts);
  }, []);

  const applySnapshot = useCallback(async () => {
    const snap = await loadLocalSnapshot();
    setSettings(snap.settings);
    setCycles(snap.paydayCycles);
    setSpends(snap.spendEntries);
    setAllBills(snap.bills);
    setGoals(snap.savingGoals);
    setOverrides(snap.dailyLimitOverrides);
    setFoodMenuItems(snap.foodMenuItems);
    setFoodBills(snap.foodBills);
    setPetrolExpenses(snap.petrolExpenses);
    setExpenseSplits(snap.expenseSplits);
    setSpendTemplates(snap.spendTemplates);
    setWishlistItems(snap.wishlistItems);
    setVehicleCareRecords(snap.vehicleCareRecords);
    setMoneyAdditions(snap.moneyAdditions);
    return snap;
  }, []);

  const runSync = useCallback(async () => {
    setSyncing(true);
    const res = await syncWithServer();
    setSyncStatus(res.message);
    if (res.ok) {
      await applySnapshot();
    }
    setSyncing(false);
    return res;
  }, [applySnapshot]);

  const reloadLocal = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [snap, draft, notifPrefs, initBal, verifiedAt] = await Promise.all([
        applySnapshot(),
        loadPaydayDraft(),
        loadNotificationPrefs(),
        loadInitialBalance(),
        loadBalanceVerifiedAt(),
      ]);
      setPaydayDraft(draft);
      setInitialBalance(initBal);
      setBalanceVerifiedAt(verifiedAt);
      setNotificationsEnabled(notifPrefs.enabled);
      setDaysBeforeDue(notifPrefs.daysBeforeDue);
      if (notifPrefs.enabled) {
        void rescheduleBillNotifications(snap.bills, notifPrefs.daysBeforeDue, true);
      }
      void runSync();
    } catch {
      setLoadError('Could not load saved local data.');
    } finally {
      setLoading(false);
    }
  }, [applySnapshot, runSync]);

  useEffect(() => {
    void reloadLocal();
  }, [reloadLocal]);

  const activeCycle = useMemo(() => getActivePaydayCycle(cycles), [cycles]);
  const bills = useMemo(() => allBills.filter((b) => (b.kind ?? 'Bill') === 'Bill'), [allBills]);
  const needs = useMemo(() => allBills.filter((b) => b.kind === 'Need'), [allBills]);

  const syncNotifications = useCallback(
    (nextBills: Bill[]) => {
      void rescheduleBillNotifications(nextBills, daysBeforeDue, notificationsEnabled);
    },
    [daysBeforeDue, notificationsEnabled],
  );

  const setNotificationSettings = useCallback(
    async (enabled: boolean, days: number) => {
      const clamped = Math.max(0, Math.min(7, days));
      setNotificationsEnabled(enabled);
      setDaysBeforeDue(clamped);
      await saveNotificationPrefs(enabled, clamped);
      await rescheduleBillNotifications(allBills, clamped, enabled);
    },
    [allBills],
  );

  const saveSettings = useCallback(
    async (updated: UserSettings) => {
      const record: UserSettings = { ...updated, updatedAtUtc: new Date().toISOString() };
      setSettings(record);
      await saveLocalRecord('settings', record);
      showToast('Settings saved');
      void runSync();
    },
    [runSync, showToast],
  );

  const setTodayOverride = useCallback(
    async (limitMinor: number, reason: string) => {
      const now = new Date().toISOString();
      const record: DailyLimitOverride = {
        id: generateId(),
        date: todayIso(),
        limitMinor,
        reason: reason || null,
        updatedAtUtc: now,
        isDeleted: false,
      };
      setOverrides((prev) => [...prev, record]);
      await saveLocalRecord('dailyLimitOverrides', record);
      showToast("Today's limit updated");
      void runSync();
    },
    [runSync, showToast],
  );

  const updatePaydayDraft = useCallback((draft: PaydayPlanDraft) => {
    setPaydayDraft(draft);
    void savePaydayDraft(draft);
  }, []);

  const discardPaydayDraft = useCallback(async () => {
    setPaydayDraft(null);
    await clearPaydayDraft();
  }, []);

  const completePayday = useCallback(
    async (
      input: {
        salaryMinor: number;
        paydayDate: string;
        needsPercent: number;
        wantsPercent: number;
        savingsPercent: number;
        dailyLimitMinor: number | null;
      },
      isDraft = false,
    ) => {
      const now = new Date().toISOString();
      const split = calculatePaydaySplit(
        input.salaryMinor,
        input.needsPercent,
        input.wantsPercent,
        input.savingsPercent,
      );
      const cycle: PaydayCycle = {
        id: generateId(),
        paydayDate: input.paydayDate,
        salaryMinor: input.salaryMinor,
        needsPercent: input.needsPercent,
        wantsPercent: input.wantsPercent,
        savingsPercent: input.savingsPercent,
        ...split,
        wizardCompleted: true,
        wizardSkipped: false,
        updatedAtUtc: now,
        isDeleted: false,
      };
      setCycles((prev) => [cycle, ...prev]);
      await saveLocalRecord('paydayCycles', cycle);

      const updatedSettings: UserSettings = {
        ...settings,
        needsPercent: input.needsPercent,
        wantsPercent: input.wantsPercent,
        savingsPercent: input.savingsPercent,
        baseDailyLimitMinor: input.dailyLimitMinor ?? settings.baseDailyLimitMinor,
        updatedAtUtc: now,
      };
      setSettings(updatedSettings);
      await saveLocalRecord('settings', updatedSettings);

      if (isDraft) {
        setPaydayDraft(null);
        await clearPaydayDraft();
      }
      showToast('Payday plan saved!');
      void runSync();
    },
    [runSync, settings, showToast],
  );

  const skipPayday = useCallback(
    async (paydayDate: string) => {
      const now = new Date().toISOString();
      const cycle: PaydayCycle = {
        id: generateId(),
        paydayDate,
        salaryMinor: 0,
        needsPercent: settings.needsPercent,
        wantsPercent: settings.wantsPercent,
        savingsPercent: settings.savingsPercent,
        needsAmountMinor: 0,
        wantsAmountMinor: 0,
        savingsAmountMinor: 0,
        wizardCompleted: false,
        wizardSkipped: true,
        updatedAtUtc: now,
        isDeleted: false,
      };
      setCycles((prev) => [cycle, ...prev]);
      await saveLocalRecord('paydayCycles', cycle);
      setPaydayDraft(null);
      await clearPaydayDraft();
      showToast('Payday plan skipped', 'info');
      void runSync();
    },
    [runSync, settings, showToast],
  );

  const addSpend = useCallback(
    async (input: {
      amountMinor: number;
      bucket: SpendBucket;
      category: string;
      note: string | null;
      spendDate: string;
    }) => {
      const now = new Date().toISOString();
      const targetCycle = getPaydayCycleForDate(cycles, input.spendDate);
      const entry: SpendEntry = {
        id: generateId(),
        paydayCycleId: targetCycle?.id ?? null,
        amountMinor: input.amountMinor,
        bucket: input.bucket,
        category: input.category,
        note: input.note,
        spendDate: input.spendDate,
        isNoSpend: false,
        createdAtUtc: now,
        updatedAtUtc: now,
        isDeleted: false,
      };
      setSpends((prev) => [entry, ...prev]);
      await saveLocalRecord('spendEntries', entry);
      showToast('Spend logged');
      void runSync();
    },
    [cycles, runSync, showToast],
  );

  const deleteSpend = useCallback(
    async (id: string) => {
      const target = spends.find((s) => s.id === id);
      if (!target) return;
      setSpends((prev) => prev.filter((s) => s.id !== id));
      await saveLocalRecord('spendEntries', {
        ...target,
        isDeleted: true,
        updatedAtUtc: new Date().toISOString(),
      });
      showToast('Spend deleted', 'info');
      void runSync();
    },
    [runSync, showToast, spends],
  );

  const logNoSpendToday = useCallback(async () => {
    const today = todayIso();
    const already = spends.some((s) => s.isNoSpend && s.spendDate === today);
    if (already) {
      showToast('Today is already marked No Spend', 'info');
      return;
    }
    const now = new Date().toISOString();
    const entry: SpendEntry = {
      id: generateId(),
      paydayCycleId: activeCycle?.id ?? null,
      amountMinor: 0,
      bucket: 'Wants',
      category: 'No Spend',
      note: 'No Spend Day',
      spendDate: today,
      isNoSpend: true,
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };
    setSpends((prev) => [entry, ...prev]);
    await saveLocalRecord('spendEntries', entry);
    showToast('No Spend day recorded!');
    void runSync();
  }, [activeCycle, runSync, showToast, spends]);

  const useSpendTemplate = useCallback(
    async (tpl: SpendTemplate) => {
      await addSpend({
        amountMinor: tpl.amountMinor,
        bucket: tpl.bucket,
        category: tpl.category,
        note: tpl.note ?? tpl.name,
        spendDate: todayIso(),
      });
      const updatedTpl: SpendTemplate = {
        ...tpl,
        usageCount: tpl.usageCount + 1,
        updatedAtUtc: new Date().toISOString(),
      };
      setSpendTemplates((prev) => prev.map((t) => (t.id === tpl.id ? updatedTpl : t)));
      await saveLocalRecord('spendTemplates', updatedTpl);
    },
    [addSpend],
  );

  const saveSpendTemplate = useCallback(
    async (input: {
      name: string;
      amountMinor: number;
      bucket: SpendBucket;
      category: string;
      note: string | null;
    }) => {
      const tpl: SpendTemplate = {
        id: generateId(),
        name: input.name,
        amountMinor: input.amountMinor,
        bucket: input.bucket,
        category: input.category,
        note: input.note,
        usageCount: 0,
        updatedAtUtc: new Date().toISOString(),
        isDeleted: false,
      };
      setSpendTemplates((prev) => [tpl, ...prev]);
      await saveLocalRecord('spendTemplates', tpl);
      showToast('Template saved');
      void runSync();
    },
    [runSync, showToast],
  );

  const deleteSpendTemplate = useCallback(
    async (id: string) => {
      const target = spendTemplates.find((t) => t.id === id);
      if (!target) return;
      setSpendTemplates((prev) => prev.filter((t) => t.id !== id));
      await saveLocalRecord('spendTemplates', {
        ...target,
        isDeleted: true,
        updatedAtUtc: new Date().toISOString(),
      });
      showToast('Template removed', 'info');
      void runSync();
    },
    [runSync, showToast, spendTemplates],
  );

  const addBill = useCallback(
    async (input: {
      kind: 'Bill' | 'Need';
      name: string;
      category: BillCategory;
      amountMinor: number;
      dueDate: string;
      repeat: BillRepeat;
    }) => {
      const record: Bill = {
        id: generateId(),
        kind: input.kind,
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
      const next = [record, ...allBills];
      setAllBills(next);
      await saveLocalRecord('bills', record);
      syncNotifications(next);
      showToast(input.kind === 'Need' ? 'Need added' : 'Bill added');
      void runSync();
    },
    [activeCycle, allBills, runSync, showToast, syncNotifications],
  );

  const updateBill = useCallback(
    async (
      id: string,
      updates: {
        name: string;
        category: BillCategory;
        amountMinor: number;
        dueDate: string;
        repeat: BillRepeat;
      },
    ) => {
      const target = allBills.find((b) => b.id === id);
      if (!target) return;
      const updated: Bill = {
        ...target,
        ...updates,
        updatedAtUtc: new Date().toISOString(),
      };
      const next = allBills.map((b) => (b.id === id ? updated : b));
      setAllBills(next);
      await saveLocalRecord('bills', updated);
      syncNotifications(next);
      showToast('Updated');
      void runSync();
    },
    [allBills, runSync, showToast, syncNotifications],
  );

  const markBillPaid = useCallback(
    async (bill: Bill) => {
      const today = todayIso();
      const now = new Date().toISOString();
      const isNeed = bill.kind === 'Need';
      const paidBill: Bill = {
        ...bill,
        isPaid: true,
        paidDate: today,
        updatedAtUtc: now,
      };

      const nextList: Bill[] = allBills.map((b) => (b.id === bill.id ? paidBill : b));
      await saveLocalRecord('bills', paidBill);
      await cancelBillNotification(bill.id);

      const spend: SpendEntry = {
        id: generateId(),
        paydayCycleId: activeCycle?.id ?? null,
        amountMinor: bill.amountMinor,
        bucket: 'Needs',
        category: bill.category,
        note: `${isNeed ? 'Need' : 'Bill'}: ${bill.name}`,
        spendDate: today,
        isNoSpend: false,
        createdAtUtc: now,
        updatedAtUtc: now,
        isDeleted: false,
      };
      setSpends((prev) => [spend, ...prev]);
      await saveLocalRecord('spendEntries', spend);

      const nextDueDate = getNextBillDueDate(bill.dueDate, bill.repeat);
      if (nextDueDate) {
        const nextBill: Bill = {
          id: generateId(),
          kind: bill.kind ?? 'Bill',
          name: bill.name,
          category: bill.category,
          amountMinor: bill.amountMinor,
          dueDate: nextDueDate,
          repeat: bill.repeat,
          isPaid: false,
          paidDate: null,
          paydayCycleId: activeCycle?.id ?? null,
          updatedAtUtc: now,
          isDeleted: false,
        };
        nextList.unshift(nextBill);
        await saveLocalRecord('bills', nextBill);
      }

      setAllBills(nextList);
      syncNotifications(nextList);
      showToast(isNeed ? 'Need marked done' : 'Bill marked paid & logged');
      void runSync();
    },
    [activeCycle, allBills, runSync, showToast, syncNotifications],
  );

  const deleteBill = useCallback(
    async (id: string) => {
      const target = allBills.find((b) => b.id === id);
      if (!target) return;
      const next = allBills.filter((b) => b.id !== id);
      setAllBills(next);
      await saveLocalRecord('bills', {
        ...target,
        isDeleted: true,
        updatedAtUtc: new Date().toISOString(),
      });
      await cancelBillNotification(id);
      showToast('Deleted', 'info');
      void runSync();
    },
    [allBills, runSync, showToast],
  );

  const addGoal = useCallback(
    async (input: {
      name: string;
      targetAmountMinor: number;
      targetDate: string;
      linkedToSavingsShare: boolean;
    }) => {
      const goal: SavingGoal = {
        id: generateId(),
        name: input.name,
        targetAmountMinor: input.targetAmountMinor,
        savedAmountMinor: 0,
        targetDate: input.targetDate,
        linkedToSavingsShare: input.linkedToSavingsShare,
        updatedAtUtc: new Date().toISOString(),
        isDeleted: false,
      };
      setGoals((prev) => [goal, ...prev]);
      await saveLocalRecord('savingGoals', goal);
      showToast('Goal added');
      void runSync();
    },
    [runSync, showToast],
  );

  const updateGoal = useCallback(
    async (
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
        ...updates,
        updatedAtUtc: new Date().toISOString(),
      };
      setGoals((prev) => prev.map((g) => (g.id === goal.id ? updated : g)));
      await saveLocalRecord('savingGoals', updated);
      showToast('Goal updated');
      void runSync();
    },
    [runSync, showToast],
  );

  const addGoalProgress = useCallback(
    async (goal: SavingGoal, addMinor: number) => {
      const updated: SavingGoal = {
        ...goal,
        savedAmountMinor: goal.savedAmountMinor + addMinor,
        updatedAtUtc: new Date().toISOString(),
      };
      setGoals((prev) => prev.map((g) => (g.id === goal.id ? updated : g)));
      await saveLocalRecord('savingGoals', updated);
      showToast('Progress added');
      void runSync();
    },
    [runSync, showToast],
  );

  const deleteGoal = useCallback(
    async (id: string) => {
      const target = goals.find((g) => g.id === id);
      if (!target) return;
      setGoals((prev) => prev.filter((g) => g.id !== id));
      await saveLocalRecord('savingGoals', {
        ...target,
        isDeleted: true,
        updatedAtUtc: new Date().toISOString(),
      });
      showToast('Goal deleted', 'info');
      void runSync();
    },
    [goals, runSync, showToast],
  );

  const allocateFoodBudget = useCallback(
    async (foodBudgetMinor: number) => {
      const updated: UserSettings = {
        ...settings,
        foodBudgetMinor,
        updatedAtUtc: new Date().toISOString(),
      };
      setSettings(updated);
      await saveLocalRecord('settings', updated);
      showToast('Food budget saved');
      void runSync();
    },
    [runSync, settings, showToast],
  );

  const addFoodMenuItem = useCallback(
    async (input: { name: string; category: string; priceMinor: number }) => {
      const item: FoodMenuItem = {
        id: generateId(),
        name: input.name,
        category: input.category,
        priceMinor: input.priceMinor,
        updatedAtUtc: new Date().toISOString(),
        isDeleted: false,
      };
      setFoodMenuItems((prev) => [item, ...prev]);
      await saveLocalRecord('foodMenuItems', item);
      showToast('Menu item added');
      void runSync();
    },
    [runSync, showToast],
  );

  const deleteFoodMenuItem = useCallback(
    async (id: string) => {
      const target = foodMenuItems.find((i) => i.id === id);
      if (!target) return;
      setFoodMenuItems((prev) => prev.filter((i) => i.id !== id));
      await saveLocalRecord('foodMenuItems', {
        ...target,
        isDeleted: true,
        updatedAtUtc: new Date().toISOString(),
      });
      showToast('Menu item deleted', 'info');
      void runSync();
    },
    [foodMenuItems, runSync, showToast],
  );

  const generateFoodBill = useCallback(
    (input: {
      items: FoodBillLineItem[];
      totalAmountMinor: number;
      bucket: SpendBucket;
      note: string | null;
    }): FoodBill => {
      const now = new Date().toISOString();
      const today = todayIso();
      const spendId = generateId();
      const summaryNames = input.items
        .map((i) => (i.quantity > 1 ? `${i.name} ×${i.quantity}` : i.name))
        .join(', ');
      const spend: SpendEntry = {
        id: spendId,
        paydayCycleId: activeCycle?.id ?? null,
        amountMinor: input.totalAmountMinor,
        bucket: input.bucket,
        category: 'Food',
        note: input.note ? `${summaryNames} · ${input.note}` : summaryNames,
        spendDate: today,
        isNoSpend: false,
        createdAtUtc: now,
        updatedAtUtc: now,
        isDeleted: false,
      };
      const bill: FoodBill = {
        id: generateId(),
        billNumber: `FB-${Date.now().toString().slice(-6)}`,
        itemsJson: JSON.stringify(input.items),
        totalAmountMinor: input.totalAmountMinor,
        bucket: input.bucket,
        billDate: today,
        note: input.note,
        spendEntryId: spendId,
        paydayCycleId: activeCycle?.id ?? null,
        createdAtUtc: now,
        updatedAtUtc: now,
        isDeleted: false,
      };
      setSpends((prev) => [spend, ...prev]);
      setFoodBills((prev) => [bill, ...prev]);
      void saveLocalRecord('spendEntries', spend);
      void saveLocalRecord('foodBills', bill);
      showToast('Food bill generated & logged');
      void runSync();
      return bill;
    },
    [activeCycle, runSync, showToast],
  );

  const deleteFoodBill = useCallback(
    async (bill: FoodBill) => {
      const now = new Date().toISOString();
      setFoodBills((prev) => prev.filter((b) => b.id !== bill.id));
      await saveLocalRecord('foodBills', { ...bill, isDeleted: true, updatedAtUtc: now });
      if (bill.spendEntryId) {
        const linked = spends.find((s) => s.id === bill.spendEntryId);
        if (linked) {
          setSpends((prev) => prev.filter((s) => s.id !== linked.id));
          await saveLocalRecord('spendEntries', { ...linked, isDeleted: true, updatedAtUtc: now });
        }
      }
      showToast('Food bill deleted', 'info');
      void runSync();
    },
    [runSync, showToast, spends],
  );

  const addPetrolExpense = useCallback(
    async (input: {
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
      const targetCycle = getPaydayCycleForDate(cycles, input.expenseDate);
      const spendId = generateId();
      const spend: SpendEntry = {
        id: spendId,
        paydayCycleId: targetCycle?.id ?? null,
        amountMinor: input.amountMinor,
        bucket: 'Needs',
        category: 'Petrol',
        note: input.stationName ?? input.note ?? 'Petrol fill-up',
        spendDate: input.expenseDate,
        isNoSpend: false,
        createdAtUtc: now,
        updatedAtUtc: now,
        isDeleted: false,
      };
      const record: PetrolExpense = {
        id: generateId(),
        spendEntryId: spendId,
        amountMinor: input.amountMinor,
        liters: input.liters,
        pricePerLiterMinor: input.pricePerLiterMinor,
        odometerKm: input.odometerKm,
        stationName: input.stationName,
        vehicleName: input.vehicleName,
        expenseDate: input.expenseDate,
        note: input.note,
        paydayCycleId: targetCycle?.id ?? null,
        createdAtUtc: now,
        updatedAtUtc: now,
        isDeleted: false,
      };
      setSpends((prev) => [spend, ...prev]);
      setPetrolExpenses((prev) => [record, ...prev]);
      await saveLocalRecord('spendEntries', spend);
      await saveLocalRecord('petrolExpenses', record);
      showToast('Petrol fill-up logged');
      void runSync();
    },
    [cycles, runSync, showToast],
  );

  const deletePetrolExpense = useCallback(
    async (p: PetrolExpense) => {
      const now = new Date().toISOString();
      setPetrolExpenses((prev) => prev.filter((x) => x.id !== p.id));
      await saveLocalRecord('petrolExpenses', { ...p, isDeleted: true, updatedAtUtc: now });
      if (p.spendEntryId) {
        const linked = spends.find((s) => s.id === p.spendEntryId);
        if (linked) {
          setSpends((prev) => prev.filter((s) => s.id !== linked.id));
          await saveLocalRecord('spendEntries', { ...linked, isDeleted: true, updatedAtUtc: now });
        }
      }
      showToast('Petrol entry deleted', 'info');
      void runSync();
    },
    [runSync, showToast, spends],
  );

  const addWishlistItem = useCallback(
    async (input: {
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
        id: generateId(),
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
      showToast('Wishlist item added');
      void runSync();
    },
    [runSync, showToast],
  );

  const updateWishlistItem = useCallback(
    async (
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
      const updated: WishlistItem = {
        ...item,
        ...updates,
        updatedAtUtc: new Date().toISOString(),
      };
      setWishlistItems((prev) => prev.map((w) => (w.id === item.id ? updated : w)));
      await saveLocalRecord('wishlistItems', updated);
      showToast('Wishlist item updated');
      void runSync();
    },
    [runSync, showToast],
  );

  const markWishlistPurchased = useCallback(
    async (item: WishlistItem) => {
      const today = todayIso();
      const now = new Date().toISOString();
      const spendId = generateId();
      const spend: SpendEntry = {
        id: spendId,
        paydayCycleId: activeCycle?.id ?? null,
        amountMinor: item.estimatedPriceMinor,
        bucket: item.bucket,
        category: item.category,
        note: `Wishlist: ${item.name}`,
        spendDate: today,
        isNoSpend: false,
        createdAtUtc: now,
        updatedAtUtc: now,
        isDeleted: false,
      };
      const updated: WishlistItem = {
        ...item,
        isPurchased: true,
        purchasedDate: today,
        spendEntryId: spendId,
        updatedAtUtc: now,
      };
      setSpends((prev) => [spend, ...prev]);
      setWishlistItems((prev) => prev.map((w) => (w.id === item.id ? updated : w)));
      await saveLocalRecord('spendEntries', spend);
      await saveLocalRecord('wishlistItems', updated);
      showToast('Marked purchased & logged to spend');
      void runSync();
    },
    [activeCycle, runSync, showToast],
  );

  const deleteWishlistItem = useCallback(
    async (item: WishlistItem) => {
      setWishlistItems((prev) => prev.filter((w) => w.id !== item.id));
      await saveLocalRecord('wishlistItems', {
        ...item,
        isDeleted: true,
        updatedAtUtc: new Date().toISOString(),
      });
      showToast('Wishlist item deleted', 'info');
      void runSync();
    },
    [runSync, showToast],
  );

  const addVehicleCare = useCallback(
    async (input: {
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
      const targetCycle = getPaydayCycleForDate(cycles, input.serviceDate);
      const spendId = generateId();
      const spend: SpendEntry = {
        id: spendId,
        paydayCycleId: targetCycle?.id ?? null,
        amountMinor: input.amountMinor,
        bucket: 'Needs',
        category: 'Repair',
        note: `${input.vehicleName} · ${input.serviceType}`,
        spendDate: input.serviceDate,
        isNoSpend: false,
        createdAtUtc: now,
        updatedAtUtc: now,
        isDeleted: false,
      };
      const record: VehicleCareRecord = {
        id: generateId(),
        spendEntryId: spendId,
        vehicleName: input.vehicleName,
        serviceType: input.serviceType,
        amountMinor: input.amountMinor,
        odometerKm: input.odometerKm,
        serviceDate: input.serviceDate,
        nextDueDate: input.nextDueDate,
        nextDueOdometerKm: input.nextDueOdometerKm,
        note: input.note,
        paydayCycleId: targetCycle?.id ?? null,
        createdAtUtc: now,
        updatedAtUtc: now,
        isDeleted: false,
      };
      setSpends((prev) => [spend, ...prev]);
      setVehicleCareRecords((prev) => [record, ...prev]);
      await saveLocalRecord('spendEntries', spend);
      await saveLocalRecord('vehicleCareRecords', record);
      showToast('Vehicle care record saved');
      void runSync();
    },
    [cycles, runSync, showToast],
  );

  const updateVehicleCare = useCallback(
    async (
      rec: VehicleCareRecord,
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
      const updated: VehicleCareRecord = {
        ...rec,
        ...updates,
        updatedAtUtc: new Date().toISOString(),
      };
      setVehicleCareRecords((prev) => prev.map((v) => (v.id === rec.id ? updated : v)));
      await saveLocalRecord('vehicleCareRecords', updated);
      showToast('Vehicle care updated');
      void runSync();
    },
    [runSync, showToast],
  );

  const deleteVehicleCare = useCallback(
    async (rec: VehicleCareRecord) => {
      const now = new Date().toISOString();
      setVehicleCareRecords((prev) => prev.filter((v) => v.id !== rec.id));
      await saveLocalRecord('vehicleCareRecords', { ...rec, isDeleted: true, updatedAtUtc: now });
      if (rec.spendEntryId) {
        const linked = spends.find((s) => s.id === rec.spendEntryId);
        if (linked) {
          setSpends((prev) => prev.filter((s) => s.id !== linked.id));
          await saveLocalRecord('spendEntries', { ...linked, isDeleted: true, updatedAtUtc: now });
        }
      }
      showToast('Vehicle care record deleted', 'info');
      void runSync();
    },
    [runSync, showToast, spends],
  );

  const addMoney = useCallback(
    async (input: {
      amountMinor: number;
      source: string;
      fromPerson: string | null;
      bucket: MoneyAdditionBucket;
      receivedDate: string;
      note: string | null;
    }) => {
      const now = new Date().toISOString();
      const targetCycle = getPaydayCycleForDate(cycles, input.receivedDate);
      const record: MoneyAddition = {
        id: generateId(),
        paydayCycleId: targetCycle?.id ?? null,
        amountMinor: input.amountMinor,
        source: input.source,
        fromPerson: input.fromPerson,
        bucket: input.bucket,
        receivedDate: input.receivedDate,
        note: input.note,
        createdAtUtc: now,
        updatedAtUtc: now,
        isDeleted: false,
      };
      setMoneyAdditions((prev) => [record, ...prev]);
      await saveLocalRecord('moneyAdditions', record);
      showToast('Money added to budget');
      void runSync();
    },
    [cycles, runSync, showToast],
  );

  const deleteMoney = useCallback(
    async (id: string) => {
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
    },
    [moneyAdditions, runSync, showToast],
  );

  const addExpenseSplit = useCallback(
    async (split: ExpenseSplit) => {
      setExpenseSplits((prev) => [split, ...prev]);
      await saveLocalRecord('expenseSplits', split);
      showToast('Split saved');
      void runSync();
    },
    [runSync, showToast],
  );

  const updateExpenseSplit = useCallback(
    async (split: ExpenseSplit) => {
      setExpenseSplits((prev) => prev.map((s) => (s.id === split.id ? split : s)));
      await saveLocalRecord('expenseSplits', split);
      showToast('Split updated');
      void runSync();
    },
    [runSync, showToast],
  );

  const deleteExpenseSplit = useCallback(
    async (split: ExpenseSplit) => {
      setExpenseSplits((prev) => prev.filter((s) => s.id !== split.id));
      await saveLocalRecord('expenseSplits', {
        ...split,
        isDeleted: true,
        updatedAtUtc: new Date().toISOString(),
      });
      showToast('Split deleted', 'info');
      void runSync();
    },
    [runSync, showToast],
  );

  const setInitialBalanceConfig = useCallback(
    async (cfg: InitialBalanceConfig | null) => {
      setInitialBalance(cfg);
      await saveInitialBalance(cfg);
      showToast(cfg ? 'Initial balance saved' : 'Initial balance cleared');
    },
    [showToast],
  );

  const markBalanceVerified = useCallback(async () => {
    const now = new Date().toISOString();
    setBalanceVerifiedAt(now);
    await saveBalanceVerifiedAt(now);
    showToast('Balance marked verified');
  }, [showToast]);

  const reconcileBalance = useCallback(
    async (diffMinor: number) => {
      const today = todayIso();
      if (diffMinor < 0) {
        await addSpend({
          amountMinor: Math.abs(diffMinor),
          bucket: 'Wants',
          category: 'Balance Adjustment',
          note: 'Reconciled from balance verification',
          spendDate: today,
        });
      } else if (diffMinor > 0) {
        await addMoney({
          amountMinor: diffMinor,
          source: 'Balance Adjustment',
          fromPerson: null,
          bucket: 'Wants',
          receivedDate: today,
          note: 'Reconciled from balance verification',
        });
      }
      await markBalanceVerified();
    },
    [addMoney, addSpend, markBalanceVerified],
  );

  const value = useMemo<AppStateContextValue>(
    () => ({
      loading,
      loadError,
      syncStatus,
      syncing,
      settings,
      activeCycle,
      cycles,
      spends,
      bills,
      needs,
      goals,
      overrides,
      foodMenuItems,
      foodBills,
      petrolExpenses,
      expenseSplits,
      spendTemplates,
      wishlistItems,
      vehicleCareRecords,
      moneyAdditions,
      paydayDraft,
      initialBalance,
      balanceVerifiedAt,
      notificationsEnabled,
      daysBeforeDue,
      reloadLocal,
      runSync,
      showToast,
      confirmAction,
      setInitialBalanceConfig,
      markBalanceVerified,
      reconcileBalance,
      setNotificationSettings,
      saveSettings,
      setTodayOverride,
      updatePaydayDraft,
      completePayday,
      skipPayday,
      discardPaydayDraft,
      addSpend,
      deleteSpend,
      logNoSpendToday,
      useSpendTemplate,
      saveSpendTemplate,
      deleteSpendTemplate,
      addBill,
      updateBill,
      markBillPaid,
      deleteBill,
      addGoal,
      updateGoal,
      addGoalProgress,
      deleteGoal,
      allocateFoodBudget,
      addFoodMenuItem,
      deleteFoodMenuItem,
      generateFoodBill,
      deleteFoodBill,
      addPetrolExpense,
      deletePetrolExpense,
      addWishlistItem,
      updateWishlistItem,
      markWishlistPurchased,
      deleteWishlistItem,
      addVehicleCare,
      updateVehicleCare,
      deleteVehicleCare,
      addMoney,
      deleteMoney,
      addExpenseSplit,
      updateExpenseSplit,
      deleteExpenseSplit,
    }),
    [
      loading,
      loadError,
      syncStatus,
      syncing,
      settings,
      activeCycle,
      cycles,
      spends,
      bills,
      needs,
      goals,
      overrides,
      foodMenuItems,
      foodBills,
      petrolExpenses,
      expenseSplits,
      spendTemplates,
      wishlistItems,
      vehicleCareRecords,
      moneyAdditions,
      paydayDraft,
      initialBalance,
      balanceVerifiedAt,
      notificationsEnabled,
      daysBeforeDue,
      reloadLocal,
      runSync,
      showToast,
      confirmAction,
      setInitialBalanceConfig,
      markBalanceVerified,
      reconcileBalance,
      setNotificationSettings,
      saveSettings,
      setTodayOverride,
      updatePaydayDraft,
      completePayday,
      skipPayday,
      discardPaydayDraft,
      addSpend,
      deleteSpend,
      logNoSpendToday,
      useSpendTemplate,
      saveSpendTemplate,
      deleteSpendTemplate,
      addBill,
      updateBill,
      markBillPaid,
      deleteBill,
      addGoal,
      updateGoal,
      addGoalProgress,
      deleteGoal,
      allocateFoodBudget,
      addFoodMenuItem,
      deleteFoodMenuItem,
      generateFoodBill,
      deleteFoodBill,
      addPetrolExpense,
      deletePetrolExpense,
      addWishlistItem,
      updateWishlistItem,
      markWishlistPurchased,
      deleteWishlistItem,
      addVehicleCare,
      updateVehicleCare,
      deleteVehicleCare,
      addMoney,
      deleteMoney,
      addExpenseSplit,
      updateExpenseSplit,
      deleteExpenseSplit,
    ],
  );

  return (
    <AppStateContext.Provider value={value}>
      {children}
      <ToastHost toasts={toasts} onDismiss={dismissToast} />
      <ConfirmDialog
        open={confirmState !== null}
        title={confirmState?.title ?? ''}
        message={confirmState?.message ?? ''}
        confirmLabel={confirmState?.confirmLabel ?? 'Confirm'}
        destructive={confirmState?.destructive}
        onConfirm={() => {
          const fn = confirmState?.onConfirm;
          setConfirmState(null);
          fn?.();
        }}
        onCancel={() => setConfirmState(null)}
      />
    </AppStateContext.Provider>
  );
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used within AppStateProvider');
  return ctx;
}
