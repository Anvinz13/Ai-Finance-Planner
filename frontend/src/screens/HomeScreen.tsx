import { useEffect, useState, type ReactNode } from 'react';
import { BalanceVerifyModal } from '../components/BalanceVerifyModal';
import { ActionButton, Badge, Card, Field, type BadgeTone } from '../components/ui';
import {
  BillsIcon,
  DailySpendIcon,
  PetrolIcon,
  PlusIcon,
  SettingsIcon,
  ShoppingBagIcon,
  SpendIcon,
  WrenchIcon,
} from '../components/Icons';
import {
  addDaysIso,
  daysBetweenIso,
  formatMoney,
  getActivePaydayCycle,
  getMyBalanceSummary,
  getPetrolSummary,
  parseMajorToMinor,
  todayIso,
  type InitialBalanceConfig,
} from '../domain/finance';
import type {
  Bill,
  DailyLimitOverride,
  MoneyAddition,
  PaydayCycle,
  PetrolExpense,
  SpendEntry,
  UserSettings,
  VehicleCareRecord,
  WishlistItem,
} from '../types/models';

type HomeNavTarget =
  | 'dashboard'
  | 'spend'
  | 'add-money'
  | 'petrol'
  | 'bills'
  | 'wishlist'
  | 'vehicle-care'
  | 'settings'
  | 'payday';

interface BalanceCheckState {
  lastVerifiedDate: string | null;
  lastVerifiedBalanceMinor: number | null;
  snoozedUntil: string | null;
}

const INITIAL_BALANCE_STORAGE_KEY = 'afp-initial-balance-v1';
const BALANCE_CHECK_STORAGE_KEY = 'afp-balance-check-v1';
const CHECK_INTERVAL_DAYS = 7;
const SNOOZE_DAYS = 3;

function loadInitialBalance(): InitialBalanceConfig | null {
  try {
    const raw = localStorage.getItem(INITIAL_BALANCE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<InitialBalanceConfig>;
    if (
      typeof parsed.amountMinor === 'number' &&
      typeof parsed.setDate === 'string' &&
      typeof parsed.setAtUtc === 'string'
    ) {
      return {
        amountMinor: parsed.amountMinor,
        setDate: parsed.setDate,
        setAtUtc: parsed.setAtUtc,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveInitialBalance(config: InitialBalanceConfig | null): void {
  try {
    if (!config) {
      localStorage.removeItem(INITIAL_BALANCE_STORAGE_KEY);
    } else {
      localStorage.setItem(INITIAL_BALANCE_STORAGE_KEY, JSON.stringify(config));
    }
  } catch {
    // Ignore storage access errors
  }
}

function loadBalanceCheckState(): BalanceCheckState {
  try {
    const raw = localStorage.getItem(BALANCE_CHECK_STORAGE_KEY);
    if (!raw) {
      return { lastVerifiedDate: null, lastVerifiedBalanceMinor: null, snoozedUntil: null };
    }
    const parsed = JSON.parse(raw) as Partial<BalanceCheckState>;
    return {
      lastVerifiedDate: typeof parsed.lastVerifiedDate === 'string' ? parsed.lastVerifiedDate : null,
      lastVerifiedBalanceMinor:
        typeof parsed.lastVerifiedBalanceMinor === 'number'
          ? parsed.lastVerifiedBalanceMinor
          : null,
      snoozedUntil: typeof parsed.snoozedUntil === 'string' ? parsed.snoozedUntil : null,
    };
  } catch {
    return { lastVerifiedDate: null, lastVerifiedBalanceMinor: null, snoozedUntil: null };
  }
}

function saveBalanceCheckState(state: BalanceCheckState): void {
  try {
    localStorage.setItem(BALANCE_CHECK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage access errors
  }
}

interface Props {
  settings: UserSettings;
  cycles: PaydayCycle[];
  spends: SpendEntry[];
  moneyAdditions: MoneyAddition[];
  bills: Bill[];
  overrides: DailyLimitOverride[];
  petrolExpenses: PetrolExpense[];
  wishlistItems: WishlistItem[];
  vehicleCareRecords: VehicleCareRecord[];
  onNavigate: (target: HomeNavTarget) => void;
  onReconcileBalance: (input: { diffMinor: number }) => Promise<void>;
  onAddSalary: (input: { amountMinor: number }) => Promise<void>;
  onShowToast: (message: string) => void;
}

export function HomeScreen({
  settings,
  cycles,
  spends,
  moneyAdditions,
  bills,
  petrolExpenses,
  wishlistItems,
  vehicleCareRecords,
  onNavigate,
  onReconcileBalance,
  onAddSalary,
  onShowToast,
}: Props) {
  const today = todayIso();
  const sym = settings.currencySymbol;
  const currentMonthKey = today.slice(0, 7);
  const cycle = getActivePaydayCycle(cycles);
  const activeSpends = spends.filter((s) => !s.isDeleted);

  const [initialBalance, setInitialBalance] = useState<InitialBalanceConfig | null>(() =>
    loadInitialBalance(),
  );
  const [initialInputText, setInitialInputText] = useState('');
  const [initialInputError, setInitialInputError] = useState('');

  const [checkState, setCheckState] = useState<BalanceCheckState>(() => loadBalanceCheckState());
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [salaryFormOpen, setSalaryFormOpen] = useState(false);
  const [salaryInputText, setSalaryInputText] = useState('');
  const [salaryInputError, setSalaryInputError] = useState('');
  const [salarySubmitting, setSalarySubmitting] = useState(false);

  useEffect(() => {
    saveInitialBalance(initialBalance);
  }, [initialBalance]);

  useEffect(() => {
    saveBalanceCheckState(checkState);
  }, [checkState]);

  const myBalance = getMyBalanceSummary(initialBalance, cycles, activeSpends, moneyAdditions, today);
  const spentTodayMinor = activeSpends
    .filter((s) => !s.isNoSpend && s.spendDate === today)
    .reduce((sum, s) => sum + s.amountMinor, 0);

  const handleSetInitialBalance = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = initialInputText.trim();
    if (!trimmed || !/[0-9]/.test(trimmed)) {
      setInitialInputError('Enter your current balance.');
      return;
    }
    const isNegative = trimmed.startsWith('-');
    const absMinor = parseMajorToMinor(trimmed);
    const amountMinor = isNegative ? -absMinor : absMinor;
    const now = new Date().toISOString();
    setInitialInputError('');
    setInitialBalance({
      amountMinor,
      setDate: today,
      setAtUtc: now,
    });
    setCheckState({
      lastVerifiedDate: today,
      lastVerifiedBalanceMinor: amountMinor,
      snoozedUntil: null,
    });
    setInitialInputText('');
    onShowToast(`My Balance set to ${formatMoney(amountMinor, sym)}`);
  };

  const isCheckDue = (() => {
    if (!myBalance.isConfigured || !initialBalance) return false;
    if (checkState.snoozedUntil && today < checkState.snoozedUntil) return false;
    if (checkState.lastVerifiedDate) {
      return daysBetweenIso(checkState.lastVerifiedDate, today) >= CHECK_INTERVAL_DAYS;
    }
    return daysBetweenIso(initialBalance.setDate, today) >= CHECK_INTERVAL_DAYS;
  })();

  const balanceStatusBadge: { label: string; tone: BadgeTone } = (() => {
    if (!myBalance.isConfigured) return { label: 'Setup needed', tone: 'warn' };
    if (!checkState.lastVerifiedDate) return { label: 'Unverified', tone: 'warn' };
    const daysAgo = daysBetweenIso(checkState.lastVerifiedDate, today);
    if (daysAgo <= 0) return { label: 'Verified today', tone: 'good' };
    if (daysAgo < CHECK_INTERVAL_DAYS) {
      return { label: `Verified ${daysAgo}d ago`, tone: 'good' };
    }
    return { label: 'Check due', tone: 'warn' };
  })();

  const markVerified = (verifiedBalanceMinor: number, toastText?: string) => {
    setCheckState({
      lastVerifiedDate: today,
      lastVerifiedBalanceMinor: verifiedBalanceMinor,
      snoozedUntil: null,
    });
    if (toastText) onShowToast(toastText);
  };

  const handleSnoozeCheck = () => {
    setCheckState((prev) => ({
      ...prev,
      snoozedUntil: addDaysIso(today, SNOOZE_DAYS),
    }));
  };

  const petrolSummary = getPetrolSummary(petrolExpenses, cycle, today);
  const unpaidBillsCount = bills.filter((b) => !b.isPaid).length;
  const pendingWishlistCount = wishlistItems.filter((w) => !w.isPurchased).length;
  const monthAddedMinor = moneyAdditions
    .filter((a) => !a.isDeleted && a.receivedDate.startsWith(currentMonthKey))
    .reduce((sum, a) => sum + a.amountMinor, 0);

  const featureTiles: {
    id: string;
    icon: ReactNode;
    title: string;
    caption: string;
    onClick: () => void;
  }[] = [
    {
      id: 'dashboard',
      icon: <DailySpendIcon size={18} />,
      title: 'Dashboard',
      caption: 'KPIs & overview',
      onClick: () => onNavigate('dashboard'),
    },
    {
      id: 'spend',
      icon: <SpendIcon size={18} />,
      title: 'Log Spend',
      caption: 'Add & history',
      onClick: () => onNavigate('spend'),
    },
    {
      id: 'add-money',
      icon: <PlusIcon size={18} />,
      title: 'Add Money',
      caption:
        monthAddedMinor > 0
          ? `+${formatMoney(monthAddedMinor, settings.currencySymbol)} this month`
          : 'Lent back & received',
      onClick: () => onNavigate('add-money'),
    },
    {
      id: 'bills',
      icon: <BillsIcon size={18} />,
      title: 'Bills',
      caption: unpaidBillsCount > 0 ? `${unpaidBillsCount} unpaid` : 'All clear',
      onClick: () => onNavigate('bills'),
    },
    {
      id: 'petrol',
      icon: <PetrolIcon size={18} />,
      title: 'Petrol',
      caption:
        petrolSummary.fillUpsCount > 0
          ? formatMoney(petrolSummary.totalSpentMinor, settings.currencySymbol)
          : '0 fill-ups',
      onClick: () => onNavigate('petrol'),
    },
    {
      id: 'wishlist',
      icon: <ShoppingBagIcon size={18} />,
      title: 'Shopping Wishlist',
      caption: pendingWishlistCount > 0 ? `${pendingWishlistCount} pending` : 'Empty',
      onClick: () => onNavigate('wishlist'),
    },
    {
      id: 'vehicle-care',
      icon: <WrenchIcon size={18} />,
      title: 'Vehicle Care',
      caption:
        vehicleCareRecords.length > 0
          ? `${vehicleCareRecords.length} ${vehicleCareRecords.length === 1 ? 'record' : 'records'}`
          : 'No records',
      onClick: () => onNavigate('vehicle-care'),
    },
    {
      id: 'settings',
      icon: <SettingsIcon size={18} />,
      title: 'Settings',
      caption: 'Theme & preferences',
      onClick: () => onNavigate('settings'),
    },
  ];

  return (
    <div className="stack-lg">
      <Card hero ariaLabel="My Balance">
        {!myBalance.isConfigured ? (
          <form className="stack" onSubmit={handleSetInitialBalance} noValidate>
            <div className="stack-tight">
              <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
                <span className="kpi-label">My Balance</span>
                <Badge tone={balanceStatusBadge.tone}>{balanceStatusBadge.label}</Badge>
              </div>
              <p className="muted" style={{ margin: 0 }}>
                Enter your current balance to start tracking. Your payday salary and any money you
                add will automatically add to this balance, and spends will subtract from it.
              </p>
            </div>

            <div className="row" style={{ gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <Field
                id="initial-balance-input"
                label={`Current Balance (${sym})`}
                unitPrefix={sym}
                type="text"
                inputMode="decimal"
                placeholder="e.g. 5000"
                value={initialInputText}
                error={initialInputError || undefined}
                onChange={(e) => setInitialInputText(e.target.value)}
                wrapperClassName="flex-grow-field"
              />
              <ActionButton type="submit" variant="primary">
                Set Balance
              </ActionButton>
            </div>
          </form>
        ) : (
          <div className="stack">
            <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
              <div className="stack-tight">
                <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
                  <span className="kpi-label">My Balance</span>
                  <Badge tone={balanceStatusBadge.tone}>{balanceStatusBadge.label}</Badge>
                </div>
                <div
                  className="big-number"
                  style={myBalance.balanceMinor < 0 ? { color: 'var(--error)' } : undefined}
                >
                  {formatMoney(myBalance.balanceMinor, sym)}
                </div>
              </div>

              <div className="stack-tight" style={{ textAlign: 'right', marginLeft: 'auto' }}>
                <span className="kpi-label">Spent Today</span>
                <div className="kpi-value">{formatMoney(spentTodayMinor, sym)}</div>
              </div>
            </div>
            <p className="muted" style={{ margin: 0 }}>
              Updates automatically with spends, added money, and payday salary on your pay date.
            </p>

            <div className="btn-group">
              <ActionButton
                variant="primary"
                icon={<PlusIcon size={16} />}
                onClick={() => onNavigate('spend')}
              >
                Log Spend
              </ActionButton>
              <ActionButton onClick={() => onNavigate('add-money')}>
                + Add Money
              </ActionButton>
              <ActionButton
                onClick={() => {
                  setSalaryFormOpen((prev) => {
                    const next = !prev;
                    if (next && !salaryInputText && cycle && cycle.salaryMinor > 0) {
                      setSalaryInputText((cycle.salaryMinor / 100).toString());
                    }
                    setSalaryInputError('');
                    return next;
                  });
                }}
              >
                Salary Added
              </ActionButton>
              <ActionButton variant="ghost" onClick={() => setVerifyModalOpen(true)}>
                Verify Balance
              </ActionButton>
            </div>

            {salaryFormOpen && (
              <form
                className="subcard"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const amountMinor = parseMajorToMinor(salaryInputText);
                  if (amountMinor <= 0) {
                    setSalaryInputError('Enter a salary amount greater than 0.');
                    return;
                  }
                  setSalaryInputError('');
                  setSalarySubmitting(true);
                  try {
                    await onAddSalary({ amountMinor });
                    setSalaryFormOpen(false);
                    setSalaryInputText('');
                  } finally {
                    setSalarySubmitting(false);
                  }
                }}
                noValidate
              >
                <div className="row" style={{ gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                  <Field
                    id="salary-added-input"
                    label={`Salary Received Today (${sym})`}
                    unitPrefix={sym}
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    placeholder="e.g. 25000"
                    value={salaryInputText}
                    error={salaryInputError || undefined}
                    onChange={(e) => {
                      setSalaryInputText(e.target.value);
                      if (salaryInputError) setSalaryInputError('');
                    }}
                    wrapperClassName="flex-grow-field"
                  />
                  <div className="btn-group">
                    <ActionButton type="submit" variant="primary" loading={salarySubmitting}>
                      Add Salary
                    </ActionButton>
                    <ActionButton
                      variant="ghost"
                      onClick={() => {
                        setSalaryFormOpen(false);
                        setSalaryInputError('');
                      }}
                    >
                      Cancel
                    </ActionButton>
                  </div>
                </div>
              </form>
            )}
          </div>
        )}
      </Card>

      {isCheckDue && myBalance.isConfigured && (
        <section className="banner banner-info" aria-label="Periodic balance verification prompt">
          <span>
            Quick balance check: Does your actual balance match{' '}
            <strong>{formatMoney(myBalance.balanceMinor, sym)}</strong>?
          </span>
          <div className="btn-group">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() =>
                markVerified(
                  myBalance.balanceMinor,
                  'Balance verified — everything matches!',
                )
              }
            >
              Yes, matches
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setVerifyModalOpen(true)}
            >
              Check / Discrepancy
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleSnoozeCheck}
            >
              Later
            </button>
          </div>
        </section>
      )}

      <section aria-label="Home shortcuts" className="stack">
        <h2 className="h3">Quick Access</h2>
        <div className="home-tiles-grid">
          {featureTiles.map((tile) => (
            <button
              key={tile.id}
              type="button"
              className="home-tile"
              onClick={tile.onClick}
            >
              <span className="home-tile-icon" aria-hidden="true">
                {tile.icon}
              </span>
              <span className="home-tile-title">{tile.title}</span>
              <span className="home-tile-caption">{tile.caption}</span>
            </button>
          ))}
        </div>
      </section>

      <BalanceVerifyModal
        open={verifyModalOpen}
        displayedBalanceMinor={myBalance.balanceMinor}
        currencySymbol={sym}
        onConfirmMatch={() => {
          setVerifyModalOpen(false);
          markVerified(
            myBalance.balanceMinor,
            'Balance verified — everything matches!',
          );
        }}
        onAdjustBalance={(diffMinor) => {
          setVerifyModalOpen(false);
          const adjustedMinor = myBalance.balanceMinor + diffMinor;
          markVerified(adjustedMinor);
          void onReconcileBalance({ diffMinor });
        }}
        onVerifyWithoutAdjust={(actualMinor) => {
          setVerifyModalOpen(false);
          markVerified(actualMinor, 'Balance check recorded');
        }}
        onGoToManualEntry={(kind) => {
          setVerifyModalOpen(false);
          onNavigate(kind);
        }}
        onClose={() => setVerifyModalOpen(false)}
      />
    </div>
  );
}
