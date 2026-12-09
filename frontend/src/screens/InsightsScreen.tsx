import { useState } from 'react';
import { PageHeader } from '../components/ui';
import type {
  DailyLimitOverride,
  PaydayCycle,
  SavingGoal,
  SpendEntry,
  UserSettings,
} from '../types/models';
import { CoachScreen } from './CoachScreen';
import { MonthlyReportScreen } from './MonthlyReportScreen';

interface Props {
  settings: UserSettings;
  cycles: PaydayCycle[];
  spends: SpendEntry[];
  goals: SavingGoal[];
  overrides: DailyLimitOverride[];
}

export function InsightsScreen({ settings, cycles, spends, goals, overrides }: Props) {
  const [tab, setTab] = useState<'coach' | 'report'>('coach');

  return (
    <>
      <PageHeader
        title="Insights"
        subtitle="Get offline money coaching and review your last 6 months."
        action={
          <div className="segmented segmented-full" role="tablist" aria-label="Insights view">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'coach'}
              className={`segmented-btn ${tab === 'coach' ? 'active' : ''}`}
              onClick={() => setTab('coach')}
            >
              Money Coach
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'report'}
              className={`segmented-btn ${tab === 'report' ? 'active' : ''}`}
              onClick={() => setTab('report')}
            >
              Monthly Report
            </button>
          </div>
        }
      />

      {tab === 'coach' ? (
        <CoachScreen
          settings={settings}
          cycles={cycles}
          spends={spends}
          goals={goals}
          overrides={overrides}
        />
      ) : (
        <MonthlyReportScreen settings={settings} cycles={cycles} spends={spends} />
      )}
    </>
  );
}
