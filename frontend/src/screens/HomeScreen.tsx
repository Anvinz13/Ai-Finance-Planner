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
  getCycleBalanceSummary,
  getEffectiveTodayLimit,
  getFoodBudgetStatus,
  getPetrolSummary,
  todayIso,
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

const BALANCE_CHECK_STORAGE_KEY = 'afp-balance-check-v1';
const CHECK_INTERVAL_DAYS = 7;
const SNOOZE_DAYS = 3;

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
  overrides,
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
  const todayLimit = getEffectiveTodayLimit(
    today,
    cycle,
    activeSpends,
    settings,
    overrides,
    moneyAdditions,
  );
  const balanceSummary = getCycleBalanceSummary(cycle, activeSpends, moneyAdditions);
  const todayRemainingMinor = todayLimit.effectiveMinor - todayLimit.spentTodayMinor;
  const todayOverMinor = todayRemainingMinor < 0 ? Math.abs(todayRemainingMinor) : 0;

  const [checkState, setCheckState] = useState<BalanceCheckState>(() => loadBalanceCheckState());
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);

  useEffect(() => {
    saveBalanceCheckState(checkState);
  }, [checkState]);

  const cycleSpendsCount = cycle
    ? activeSpends.filter((s) => !s.isNoSpend && s.spendDate >= cycle.paydayDate).length
    : 0;

  const isCheckDue = (() => {
    if (!cycle) return false;
    if (checkState.snoozedUntil && today < checkState.snoozedUntil) return false;
    if (checkState.lastVerifiedDate) {
      return daysBetweenIso(checkState.lastVerifiedDate, today) >= CHECK_INTERVAL_DAYS;
    }
    return cycleSpendsCount > 0 || daysBetweenIso(cycle.paydayDate, today) >= 2;
  })();

  const balanceStatusBadge = (() => {
    if (!cycle) return { label: 'No plan', cls: 'badge' };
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

  const todayBadge = (() => {
    if (todayLimit.effectiveMinor <= 0) return { label: 'No limit set', cls: 'badge' };
    if (todayOverMinor > 0) {
      return { label: `Over ${formatMoney(todayOverMinor, sym)}`, cls: 'badge badge-bad' };
    }
    const usedPct = (todayLimit.spentTodayMinor / todayLimit.effectiveMinor) * 100;
    if (usedPct >= 85) return { label: 'Near limit', cls: 'badge badge-warn' };
    return { label: 'On track', cls: 'badge badge-good' };
  })();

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
      <section className="card card-hero" aria-label="My balance and today's spending snapshot">
        <div className="home-hero-grid">
          <div className="stack-tight">
            <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
              <span className="kpi-label">My Balance</span>
              <span className={balanceStatusBadge.cls}>{balanceStatusBadge.label}</span>
            </div>
            <div
              className="big-number"
              style={
                cycle && balanceSummary.balanceLeftMinor < 0
                  ? { color: 'var(--error)' }
                  : undefined
              }
            >
              {cycle ? formatMoney(balanceSummary.balanceLeftMinor, sym) : '—'}
            </div>
            <p className="muted">
              {cycle ? (
                <>
                  Balance left · Needs {formatMoney(balanceSummary.needsLeftMinor, sym)} · Wants{' '}
                  {formatMoney(balanceSummary.wantsLeftMinor, sym)}
                </>
              ) : (
                'Start a Payday Plan to track your balance left.'
              )}
            </p>
          </div>

          <div className="stack-tight home-hero-secondary">
            <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
              <span className="kpi-label">Today&apos;s Spend Left</span>
              <span className={todayBadge.cls}>{todayBadge.label}</span>
            </div>
            <div className="big-number">
              {todayLimit.effectiveMinor > 0
                ? formatMoney(Math.max(0, todayRemainingMinor), sym)
                : '—'}
            </div>
            <p className="muted">
              {todayLimit.effectiveMinor > 0 ? (
                <>
                  Spent {formatMoney(todayLimit.spentTodayMinor, sym)} of{' '}
                  {formatMoney(todayLimit.effectiveMinor, sym)}
                </>
              ) : (
                'Set a payday plan or daily limit in Settings to unlock daily guidance.'
              )}
            </p>
          </div>
        </div>

        <div className="btn-group">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate('spend')}
          >
            + Log Spend
          </button>
          {cycle ? (
            <button
              type="button"
              className="btn"
              onClick={() => setVerifyModalOpen(true)}
            >
              Verify Balance
            </button>
          ) : (
            <button
              type="button"
              className="btn"
              onClick={() => onNavigate('payday')}
            >
              Set Up Payday Plan
            </button>
          )}
          <button
            type="button"
            className="btn"
            onClick={() => onNavigate('dashboard')}
          >
            Open Dashboard
          </button>
        </div>
      </section>

      {isCheckDue && cycle && (
        <section className="banner banner-info" aria-label="Periodic balance verification prompt">
          <span>
            Quick balance check: Does your actual balance match{' '}
            <strong>{formatMoney(balanceSummary.balanceLeftMinor, sym)}</strong>?
          </span>
          <div className="btn-group">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() =>
                markVerified(
                  balanceSummary.balanceLeftMinor,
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
        displayedBalanceMinor={balanceSummary.balanceLeftMinor}
        currencySymbol={sym}
        onConfirmMatch={() => {
          setVerifyModalOpen(false);
          markVerified(
            balanceSummary.balanceLeftMinor,
            'Balance verified — everything matches!',
          );
        }}
        onAdjustBalance={(diffMinor) => {
          setVerifyModalOpen(false);
          const adjustedMinor = balanceSummary.balanceLeftMinor + diffMinor;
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
