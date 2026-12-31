import { type ReactNode } from 'react';
import {
  BillsIcon,
  CoachIcon,
  DailySpendIcon,
  FoodIcon,
  GoalsIcon,
  NeedsIcon,
  PetrolIcon,
  ReportIcon,
  SettingsIcon,
  SpendIcon,
  SplitIcon,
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
  SavingGoal,
  SpendEntry,
  UserSettings,
} from '../types/models';

type HomeNavTarget =
  | 'spend'
  | 'food'
  | 'petrol'
  | 'bills'
  | 'needs'
  | 'goals'
  | 'split'
  | 'coach'
  | 'daily'
  | 'report'
  | 'settings';

interface Props {
  settings: UserSettings;
  cycles: PaydayCycle[];
  spends: SpendEntry[];
  bills: Bill[];
  goals: SavingGoal[];
  petrolExpenses: PetrolExpense[];
  expenseSplits: ExpenseSplit[];
  paydayDraftStep: number | null;
  onStartPaydayWizard: () => void;
  onNavigate: (target: HomeNavTarget) => void;
}

export function HomeScreen({
  settings,
  cycles,
  spends,
  bills,
  goals,
  petrolExpenses,
  expenseSplits,
  paydayDraftStep,
  onStartPaydayWizard,
  onNavigate,
}: Props) {
  const today = todayIso();
  const cycle = getActivePaydayCycle(cycles);
  const foodStatus = getFoodBudgetStatus(settings.foodBudgetMinor, cycle, spends, today);
  const petrolSummary = getPetrolSummary(petrolExpenses, cycle, today);
  const pendingSplits = getPendingSplitItems(expenseSplits);

  const unpaidBillsCount = bills.filter((b) => !b.isPaid).length;

  const featureTiles: {
    id: string;
    icon: ReactNode;
    title: string;
    caption: string;
    onClick: () => void;
  }[] = [
    {
      id: 'payday',
      icon: <GoalsIcon size={18} />,
      title: 'Payday Plan',
      caption:
        paydayDraftStep !== null
          ? `Resume ${paydayDraftStep}/5`
          : cycle
            ? formatMoney(cycle.salaryMinor, settings.currencySymbol)
            : 'Set up',
      onClick: onStartPaydayWizard,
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
      id: 'bills',
      icon: <BillsIcon size={18} />,
      title: 'Bills',
      caption: unpaidBillsCount > 0 ? `${unpaidBillsCount} unpaid` : 'All clear',
      onClick: () => onNavigate('bills'),
    },
    {
      id: 'needs',
      icon: <NeedsIcon size={18} />,
      title: 'Needs',
      caption: 'Monthly list',
      onClick: () => onNavigate('needs'),
    },
    {
      id: 'goals',
      icon: <GoalsIcon size={18} />,
      title: 'Goals',
      caption: goals.length > 0 ? `${goals.length} active` : 'Add goal',
      onClick: () => onNavigate('goals'),
    },
    {
      id: 'split',
      icon: <SplitIcon size={18} />,
      title: 'Google Split',
      caption: pendingSplits.length > 0 ? `${pendingSplits.length} pending` : 'All settled',
      onClick: () => onNavigate('split'),
    },
    {
      id: 'coach',
      icon: <CoachIcon size={18} />,
      title: 'Money Coach',
      caption: 'Ask & tips',
      onClick: () => onNavigate('coach'),
    },
    {
      id: 'daily',
      icon: <DailySpendIcon size={18} />,
      title: 'Daily Spend',
      caption: 'Charts & view',
      onClick: () => onNavigate('daily'),
    },
    {
      id: 'report',
      icon: <ReportIcon size={18} />,
      title: 'Monthly Report',
      caption: '6-mo summary',
      onClick: () => onNavigate('report'),
    },
    {
      id: 'spend',
      icon: <SpendIcon size={18} />,
      title: 'Spend History',
      caption: 'Search & filter',
      onClick: () => onNavigate('spend'),
    },
    {
      id: 'settings',
      icon: <SettingsIcon size={18} />,
      title: 'Settings',
      caption: 'Sync & theme',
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
