import { useEffect, useState, type ReactNode } from 'react';
import { BalanceVerifyModal } from '../components/BalanceVerifyModal';
import {
  BillsIcon,
  DailySpendIcon,
  FoodIcon,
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
  getFoodBudgetStatus,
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
  | 'food'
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

  useEffect(() => {
    saveInitialBalance(initialBalance);
  }, [initialBalance]);

  useEffect(() => {
    saveBalanceCheckState(checkState);
  }, [checkState]);

  const myBalance = getMyBalanceSummary(initialBalance, cycles, activeSpends, moneyAdditions, today);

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

  const balanceStatusBadge = (() => {
    if (!myBalance.isConfigured) return { label: 'Setup needed', cls: 'badge badge-warn' };
    if (!checkState.lastVerifiedDate) return { label: 'Unverified', cls: 'badge badge-warn' };
    const daysAgo = daysBetweenIso(checkState.lastVerifiedDate, today);
    if (daysAgo <= 0) return { label: 'Verified today', cls: 'badge badge-good' };
    if (daysAgo < CHECK_INTERVAL_DAYS) {
      return { label: `Verified ${daysAgo}d ago`, cls: 'badge badge-good' };
    }
    return { label: 'Check due', cls: 'badge badge-warn' };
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

  const foodStatus = getFoodBudgetStatus(settings.foodBudgetMinor, cycle, spends, today);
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
      id: 'food',
      icon: <FoodIcon size={18} />,
      title: 'Food Budget',
      caption:
        foodStatus.allocatedMinor === 0
          ? 'Not set'
          : `${formatMoney(foodStatus.remainingMinor, settings.currencySymbol)} left`,
      onClick: () => onNavigate('food'),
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
      <section className="card card-hero" aria-label="My Balance">
        {!myBalance.isConfigured ? (
          <form className="stack" onSubmit={handleSetInitialBalance} noValidate>
            <div className="stack-tight">
              <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
                <span className="kpi-label">My Balance</span>
                <span className={balanceStatusBadge.cls}>{balanceStatusBadge.label}</span>
              </div>
              <p className="muted" style={{ margin: 0 }}>
                Enter your current balance to start tracking. Your payday salary and any money you
                add will automatically add to this balance, and spends will subtract from it.
              </p>
            </div>

            <div className="row" style={{ gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div className="field" style={{ flex: '1 1 200px' }}>
                <label htmlFor="initial-balance-input">
                  Current Balance ({sym})
                </label>
                <input
                  id="initial-balance-input"
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 5000"
                  value={initialInputText}
                  onChange={(e) => setInitialInputText(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary">
                Set Balance
              </button>
            </div>

            {initialInputError && (
              <div className="banner banner-bad" role="alert">
                {initialInputError}
              </div>
            )}
          </form>
        ) : (
          <div className="stack">
            <div className="stack-tight">
              <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
                <span className="kpi-label">My Balance</span>
                <span className={balanceStatusBadge.cls}>{balanceStatusBadge.label}</span>
              </div>
              <div
                className="big-number"
                style={myBalance.balanceMinor < 0 ? { color: 'var(--error)' } : undefined}
              >
                {formatMoney(myBalance.balanceMinor, sym)}
              </div>
              <p className="muted">
                Updates automatically with spends, added money, and payday salary on your pay date.
              </p>
            </div>

            <div className="btn-group">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onNavigate('spend')}
              >
                + Log Spend
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => onNavigate('add-money')}
              >
                + Add Money
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setVerifyModalOpen(true)}
              >
                Verify Balance
              </button>
            </div>
          </div>
        )}
      </section>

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
