import { useCallback, useEffect, useRef, useState } from 'react';
import { AppLogo } from './components/AppLogo';
import { PaydayWizard } from './components/PaydayWizard';
import { Icon, type IconName } from './components/ui';
import { DEFAULT_SETTINGS, loadLocalSnapshot, saveLocalRecord } from './db/localDb';
import { syncWithServer } from './db/syncService';
import { getActivePaydayCycle, getNextBillDueDate, todayIso } from './domain/finance';
import { BillsScreen } from './screens/BillsScreen';
import { GoalsScreen } from './screens/GoalsScreen';
import { HomeScreen } from './screens/HomeScreen';
import { InsightsScreen } from './screens/InsightsScreen';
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
  | 'insights'
  | 'settings'
  | 'payday';

const PRIMARY_NAV: { id: Screen; label: string; short: string; icon: IconName }[] = [
  { id: 'home', label: 'Home', short: 'Home', icon: 'home' },
  { id: 'spend', label: 'Spend', short: 'Spend', icon: 'spend' },
  { id: 'bills', label: 'Bills', short: 'Bills', icon: 'bills' },
  { id: 'goals', label: 'Goals', short: 'Goals', icon: 'goals' },
  { id: 'insights', label: 'Insights', short: 'Insights', icon: 'insights' },
];

export function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [loading, setLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState('Offline ready');
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [cycles, setCycles] = useState<PaydayCycle[]>([]);
  const [spends, setSpends] = useState<SpendEntry[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [goals, setGoals] = useState<SavingGoal[]>([]);
  const [overrides, setOverrides] = useState<DailyLimitOverride[]>([]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  const reloadLocal = async () => {
    const snap = await loadLocalSnapshot();
    setSettings(snap.settings);
    setCycles(snap.paydayCycles);
    setSpends(snap.spendEntries);
    setBills(snap.bills);
    setGoals(snap.savingGoals);
    setOverrides(snap.dailyLimitOverrides);
  };

  const runSync = async (manual = false) => {
    const res = await syncWithServer();
    setSyncStatus(res.message);
    if (res.ok) {
      await reloadLocal();
    }
    if (manual) {
      showToast(res.message);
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
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const activeCycle = getActivePaydayCycle(cycles);

  const handleSaveSettings = async (updated: UserSettings, message = 'Settings saved') => {
    setSettings(updated);
    await saveLocalRecord('settings', updated);
    showToast(message);
    void runSync();
  };

  const handleAddSpend = async (input: {
    amountMinor: number;
    bucket: SpendBucket;
    category: string;
    note: string | null;
    spendDate?: string;
  }) => {
    const today = todayIso();
    const spendDate = input.spendDate || today;
    const now = new Date().toISOString();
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
    showToast(`${input.category} spend saved`);
    if (spendDate === today) {
      setScreen('home');
    }
    void runSync();
  };

  const handleLogNoSpend = async (spendDate?: string) => {
    const now = new Date().toISOString();
    const entry: SpendEntry = {
      id: crypto.randomUUID(),
      paydayCycleId: activeCycle?.id ?? null,
      amountMinor: 0,
      bucket: 'Needs',
      category: 'No Spend',
      note: null,
      spendDate: spendDate || todayIso(),
      isNoSpend: true,
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };
    setSpends((prev) => [entry, ...prev]);
    await saveLocalRecord('spendEntries', entry);
    showToast('No Spend Day logged');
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
    showToast('Spend entry deleted');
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
    showToast(`Bill "${input.name}" added`);
    void runSync();
  };

  const handleMarkBillPaid = async (bill: Bill) => {
    const now = new Date().toISOString();
    const today = todayIso();

    const spend: SpendEntry = {
      id: crypto.randomUUID(),
      paydayCycleId: activeCycle?.id ?? null,
      amountMinor: bill.amountMinor,
      bucket: bill.category === 'Split' ? 'Wants' : 'Needs',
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

  const handleDeleteBill = async (id: string) => {
    const target = bills.find((b) => b.id === id);
    if (!target) return;
    setBills((prev) => prev.filter((b) => b.id !== id));
    await saveLocalRecord('bills', {
      ...target,
      isDeleted: true,
      updatedAtUtc: new Date().toISOString(),
    });
    showToast(`Bill "${target.name}" deleted`);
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

  const handleDeleteGoal = async (id: string) => {
    const target = goals.find((g) => g.id === id);
    if (!target) return;
    setGoals((prev) => prev.filter((g) => g.id !== id));
    await saveLocalRecord('savingGoals', {
      ...target,
      isDeleted: true,
      updatedAtUtc: new Date().toISOString(),
    });
    showToast(`Goal "${target.name}" deleted`);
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
    showToast("Today's daily limit updated");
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
    await handleSaveSettings(updatedSettings, 'Payday plan saved');
    setScreen('home');
  };

  const handlePaydaySkip = async (cycle: PaydayCycle) => {
    setCycles((prev) => [cycle, ...prev]);
    await saveLocalRecord('paydayCycles', cycle);
    showToast('Payday plan skipped for now');
    setScreen('home');
    void runSync();
  };

  if (loading) {
    return (
      <div className="app-shell">
        <div className="main-content">
          <div className="card">
            <p className="muted" style={{ margin: 0 }}>
              Loading your money plan...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Main navigation">
        <div className="sidebar-brand">
          <button type="button" className="brand-lockup" onClick={() => setScreen('home')}>
            <AppLogo size={30} className="app-logo" />
            <span className="brand-name">AI Finance Planner</span>
          </button>
          <button
            type="button"
            className="sidebar-sync-btn"
            onClick={() => void runSync(true)}
            title="Sync with server"
          >
            <Icon name="sync" size={14} />
            <span>{syncStatus}</span>
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Primary sections">
          {PRIMARY_NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sidebar-link ${screen === item.id ? 'active' : ''}`}
              aria-current={screen === item.id ? 'page' : undefined}
              onClick={() => setScreen(item.id)}
            >
              <Icon name={item.icon} size={18} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className={`sidebar-link ${screen === 'settings' ? 'active' : ''}`}
            aria-current={screen === 'settings' ? 'page' : undefined}
            onClick={() => setScreen('settings')}
          >
            <Icon name="settings" size={18} />
            <span>Settings</span>
          </button>
          <button
            type="button"
            className="sidebar-link"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          >
            <Icon name={theme === 'light' ? 'moon' : 'sun'} size={18} />
            <span>{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
          </button>
        </div>
      </aside>

      <div className="workspace-area">
        <header className="top-bar">
          <button type="button" className="brand-lockup" onClick={() => setScreen('home')}>
            <AppLogo size={26} className="app-logo" />
            <span className="brand-name">Finance Planner</span>
          </button>
          <div className="top-bar-actions">
            <button
              type="button"
              className="btn btn-sm btn-icon"
              onClick={() => void runSync(true)}
              aria-label={`Sync (${syncStatus})`}
              title={syncStatus}
            >
              <Icon name="sync" size={18} />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-icon"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              aria-label={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
            >
              <Icon name={theme === 'light' ? 'moon' : 'sun'} size={18} />
            </button>
            <button
              type="button"
              className={`btn btn-sm btn-icon ${screen === 'settings' ? 'btn-primary' : ''}`}
              onClick={() => setScreen('settings')}
              aria-label="Settings"
              aria-current={screen === 'settings' ? 'page' : undefined}
              title="Settings"
            >
              <Icon name="settings" size={18} />
            </button>
          </div>
        </header>

        <header className="desktop-header">
          <span className="desktop-header-status">
            {activeCycle
              ? `Active payday cycle: ${activeCycle.needsPercent}/${activeCycle.wantsPercent}/${activeCycle.savingsPercent} split`
              : 'No payday plan set up yet'}
          </span>
          <div className="btn-group">
            {screen !== 'spend' && screen !== 'payday' && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => setScreen('spend')}
              >
                <Icon name="plus" size={16} />
                <span>Log Spend</span>
              </button>
            )}
          </div>
        </header>

        <main className="main-content">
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
              onLogNoSpend={(d) => void handleLogNoSpend(d)}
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

          {screen === 'insights' && (
            <InsightsScreen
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
              theme={theme}
              syncStatus={syncStatus}
              onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              onSaveSettings={(u) => void handleSaveSettings(u)}
              onSetTodayOverride={(l, r) => void handleSetTodayOverride(l, r)}
              onSyncNow={() => void runSync(true)}
            />
          )}

          {screen === 'payday' && (
            <PaydayWizard
              settings={settings}
              bills={bills}
              onComplete={(c, d) => void handlePaydayComplete(c, d)}
              onSkip={(c) => void handlePaydaySkip(c)}
              onCancel={() => setScreen('home')}
              onGoBills={() => setScreen('bills')}
            />
          )}
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Primary sections">
        {PRIMARY_NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${screen === item.id ? 'active' : ''}`}
            aria-current={screen === item.id ? 'page' : undefined}
            onClick={() => setScreen(item.id)}
          >
            <Icon name={item.icon} size={20} />
            <span>{item.short}</span>
          </button>
        ))}
      </nav>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <Icon name="check" size={16} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default App;
