import { type ReactNode } from 'react';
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
  formatMoney,
  getActivePaydayCycle,
  getCycleRemainingNeedsAndWants,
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
  | 'settings';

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
  const cycleRemaining = getCycleRemainingNeedsAndWants(cycle, activeSpends, moneyAdditions);
  const cycleTotalLeft = cycleRemaining.needsLeftMinor + cycleRemaining.wantsLeftMinor;
  const todayRemainingMinor = todayLimit.effectiveMinor - todayLimit.spentTodayMinor;
  const todayOverMinor = todayRemainingMinor < 0 ? Math.abs(todayRemainingMinor) : 0;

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
      <section className="card card-hero" aria-label="Today's spending snapshot">
        <div className="row" style={{ gap: 16 }}>
          <div className="stack-tight">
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
                  {cycle ? ` · Cycle left ${formatMoney(cycleTotalLeft, sym)}` : ''}
                </>
              ) : (
                'Set a payday plan or daily limit in Settings to unlock daily guidance.'
              )}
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
              onClick={() => onNavigate('dashboard')}
            >
              Open Dashboard
            </button>
          </div>
        </div>
      </section>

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
    </div>
  );
}
