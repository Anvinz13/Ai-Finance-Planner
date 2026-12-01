import { useEffect, useState } from 'react';
import { AppLogo } from './components/AppLogo';
import { PaydayWizard } from './components/PaydayWizard';
import { DEFAULT_SETTINGS, loadLocalSnapshot, saveLocalRecord } from './db/localDb';
import { syncWithServer } from './db/syncService';
import { getActivePaydayCycle, getNextBillDueDate, todayIso } from './domain/finance';
import { BillsScreen } from './screens/BillsScreen';
import { CoachScreen } from './screens/CoachScreen';
import { GoalsScreen } from './screens/GoalsScreen';
import { HomeScreen } from './screens/HomeScreen';
import { MonthlyReportScreen } from './screens/MonthlyReportScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SpendLogScreen } from './screens/SpendLogScreen';
import type {
  Bill,
  BillCategory,
  BillRepeat,
  DailyLimitOverride,
  PaydayCycle,
  SavingGoal,
  SpendBucket,
  SpendEntry,
  UserSettings,
} from './types/models';

type Screen =
  | 'home'
  | 'spend'
  | 'bills'
  | 'goals'
  | 'coach'
  | 'report'
  | 'settings'
  | 'payday';

const PRIMARY_NAV: { id: Screen; label: string; short: string }[] = [
  { id: 'home', label: 'Home', short: 'Home' },
  { id: 'spend', label: 'Log Spend', short: 'Spend' },
  { id: 'bills', label: 'Bills', short: 'Bills' },
  { id: 'goals', label: 'Goals', short: 'Goals' },
  { id: 'coach', label: 'Coach', short: 'Coach' },
];

const SECONDARY_NAV: { id: Screen; label: string }[] = [
  { id: 'report', label: 'Report' },
  { id: 'settings', label: 'Settings' },
];

const SCREEN_TITLES: Record<Screen, string> = {
  home: "Today's Overview",
  spend: 'Log Spend',
  bills: 'Bills & Due Dates',
  goals: 'Saving Goals',
  coach: 'Money Coach',
  report: 'Monthly Report',
  settings: 'Settings',
  payday: '5-Minute Payday Plan',
};

export function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [loading, setLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState('Offline ready');

  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [cycles, setCycles] = useState<PaydayCycle[]>([]);
  const [spends, setSpends] = useState<SpendEntry[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [goals, setGoals] = useState<SavingGoal[]>([]);
  const [overrides, setOverrides] = useState<DailyLimitOverride[]>([]);

  const reloadLocal = async () => {
    const snap = await loadLocalSnapshot();
    setSettings(snap.settings);
    setCycles(snap.paydayCycles);
    setSpends(snap.spendEntries);
    setBills(snap.bills);
    setGoals(snap.savingGoals);
    setOverrides(snap.dailyLimitOverrides);
  };

  const runSync = async () => {
    const res = await syncWithServer();
    setSyncStatus(res.message);
    if (res.ok) {
      await reloadLocal();
    }
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      await reloadLocal();
      if (mounted) setLoading(false);
      await runSync();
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
    void runSync();
  };

  const handleAddSpend = async (input: {
    amountMinor: number;
    bucket: SpendBucket;
    category: string;
    note: string | null;
  }) => {
    const now = new Date().toISOString();
    const entry: SpendEntry = {
      id: crypto.randomUUID(),
      paydayCycleId: activeCycle?.id ?? null,
      amountMinor: input.amountMinor,
      bucket: input.bucket,
      category: input.category,
      note: input.note,
      spendDate: todayIso(),
      isNoSpend: false,
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };
    setSpends((prev) => [entry, ...prev]);
    await saveLocalRecord('spendEntries', entry);
    setScreen('home');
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
    void runSync();
  };

  const handleDeleteSpend = async (id: string) => {
    const target = spends.find((s) => s.id === id);
    if (!target) return;
    const deleted: SpendEntry = {
      ...target,
      isDeleted: true,
      updatedAtUtc: new Date().toISOString(),
    };
    setSpends((prev) => prev.filter((s) => s.id !== id));
    await saveLocalRecord('spendEntries', deleted);
    void runSync();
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
    void runSync();
  };

  const handleDeleteBill = async (id: string) => {
    const target = bills.find((b) => b.id === id);
    if (!target) return;
    setBills((prev) => prev.filter((b) => b.id !== id));
    await saveLocalRecord('bills', {
      ...target,
      isDeleted: true,
      updatedAtUtc: new Date().toISOString(),
    });
    void runSync();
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
    void runSync();
  };

  const handleDeleteGoal = async (id: string) => {
    const target = goals.find((g) => g.id === id);
    if (!target) return;
    setGoals((prev) => prev.filter((g) => g.id !== id));
    await saveLocalRecord('savingGoals', {
      ...target,
      isDeleted: true,
      updatedAtUtc: new Date().toISOString(),
    });
    void runSync();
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
    setScreen('home');
  };

  const handlePaydaySkip = async (cycle: PaydayCycle) => {
    setCycles((prev) => [cycle, ...prev]);
    await saveLocalRecord('paydayCycles', cycle);
    setScreen('home');
    void runSync();
  };

  if (loading) {
    return (
      <div className="app-shell">
        <div className="main-content">Loading your money plan...</div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Desktop navigation">
        <div className="sidebar-brand">
          <div className="brand-lockup">
            <AppLogo size={30} className="app-logo" />
            <span className="top-bar-title">AI Finance Planner</span>
          </div>
          <span className="muted sidebar-sync-text">{syncStatus}</span>
        </div>

        <nav className="sidebar-nav">
          {PRIMARY_NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sidebar-link ${screen === item.id ? 'active' : ''}`}
              onClick={() => setScreen(item.id)}
            >
              {item.label}
            </button>
          ))}

          <div className="sidebar-divider" />

          {SECONDARY_NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sidebar-link ${screen === item.id ? 'active' : ''}`}
              onClick={() => setScreen(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          >
            {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => void runSync()}>
            Sync
          </button>
        </div>
      </aside>

      <div className="workspace-area">
        <header className="top-bar">
          <div className="brand-lockup">
            <AppLogo size={26} className="app-logo" />
            <span className="top-bar-title">AI Finance Planner</span>
          </div>
          <div className="top-bar-actions">
            <button
              type="button"
              className={`btn btn-sm ${screen === 'report' ? 'btn-primary' : ''}`}
              onClick={() => setScreen('report')}
              aria-label="Monthly report"
            >
              Report
            </button>
            <button
              type="button"
              className={`btn btn-sm ${screen === 'settings' ? 'btn-primary' : ''}`}
              onClick={() => setScreen('settings')}
              aria-label="Settings"
            >
              Settings
            </button>
          </div>
        </header>

        <header className="desktop-header">
          <h1 className="desktop-header-title">{SCREEN_TITLES[screen]}</h1>
          {screen !== 'spend' && screen !== 'payday' && (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => setScreen('spend')}
            >
              + Log Spend
            </button>
          )}
        </header>

        <main className={`main-content ${screen === 'payday' ? 'main-content--narrow' : ''}`}>
        {screen === 'home' && (
          <HomeScreen
            settings={settings}
            cycles={cycles}
            spends={spends}
            bills={bills}
            overrides={overrides}
            onGoSpend={() => setScreen('spend')}
            onLogNoSpend={() => void handleLogNoSpend()}
            onStartPaydayWizard={() => setScreen('payday')}
            onGoBills={() => setScreen('bills')}
          />
        )}

        {screen === 'spend' && (
          <SpendLogScreen
            settings={settings}
            activeCycle={activeCycle}
            spends={spends}
            onAddSpend={(e) => void handleAddSpend(e)}
            onDeleteSpend={(id) => void handleDeleteSpend(id)}
            onOpenPaydayWizard={() => setScreen('payday')}
          />
        )}

        {screen === 'bills' && (
          <BillsScreen
            settings={settings}
            bills={bills}
            onAddBill={(b) => void handleAddBill(b)}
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
            onComplete={(c, d) => void handlePaydayComplete(c, d)}
            onSkip={(c) => void handlePaydaySkip(c)}
            onGoBills={() => setScreen('bills')}
          />
        )}
      </main>
      </div>

      <nav className="bottom-nav" aria-label="Main navigation">
        {PRIMARY_NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${screen === item.id ? 'active' : ''}`}
            onClick={() => setScreen(item.id)}
          >
            {item.short}
          </button>
        ))}
      </nav>
    </div>
  );
}

export default App;
