import { type ReactNode } from 'react';
import {
  BillsIcon,
  DailySpendIcon,
  FoodIcon,
  PetrolIcon,
  SettingsIcon,
  ShoppingBagIcon,
  SpendIcon,
  SplitIcon,
  WrenchIcon,
} from '../components/Icons';
import {
  formatMoney,
  getActivePaydayCycle,
  getFoodBudgetStatus,
  getPendingSplitItems,
  getPetrolSummary,
  todayIso,
} from '../domain/finance';
import type {
  Bill,
  ExpenseSplit,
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
  | 'food'
  | 'petrol'
  | 'bills'
  | 'split'
  | 'wishlist'
  | 'vehicle-care'
  | 'settings';

interface Props {
  settings: UserSettings;
  cycles: PaydayCycle[];
  spends: SpendEntry[];
  bills: Bill[];
  petrolExpenses: PetrolExpense[];
  expenseSplits: ExpenseSplit[];
  wishlistItems: WishlistItem[];
  vehicleCareRecords: VehicleCareRecord[];
  onNavigate: (target: HomeNavTarget) => void;
}

export function HomeScreen({
  settings,
  cycles,
  spends,
  bills,
  petrolExpenses,
  expenseSplits,
  wishlistItems,
  vehicleCareRecords,
  onNavigate,
}: Props) {
  const today = todayIso();
  const cycle = getActivePaydayCycle(cycles);
  const foodStatus = getFoodBudgetStatus(settings.foodBudgetMinor, cycle, spends, today);
  const petrolSummary = getPetrolSummary(petrolExpenses, cycle, today);
  const pendingSplits = getPendingSplitItems(expenseSplits);
  const unpaidBillsCount = bills.filter((b) => !b.isPaid).length;
  const pendingWishlistCount = wishlistItems.filter((w) => !w.isPurchased).length;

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
      id: 'split',
      icon: <SplitIcon size={18} />,
      title: 'Google Split',
      caption: pendingSplits.length > 0 ? `${pendingSplits.length} pending` : 'All settled',
      onClick: () => onNavigate('split'),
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
    <section aria-label="Home shortcuts">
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
  );
}
