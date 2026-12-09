import { useState } from 'react';
import { Card, FormField } from '../components/ui';
import {
  daysBetweenIso,
  formatMoney,
  getActivePaydayCycle,
  getCycleEndDate,
  getCycleRemainingNeedsAndWants,
  getEffectiveTodayLimit,
  getMonthlyGoalRequired,
  parseMajorToMinor,
  todayIso,
} from '../domain/finance';
import type {
  DailyLimitOverride,
  PaydayCycle,
  SavingGoal,
  SpendEntry,
  UserSettings,
} from '../types/models';

interface Props {
  settings: UserSettings;
  cycles: PaydayCycle[];
  spends: SpendEntry[];
  goals: SavingGoal[];
  overrides: DailyLimitOverride[];
}

export function CoachScreen({ settings, cycles, spends, goals, overrides }: Props) {
  const [affordInput, setAffordInput] = useState('');
  const [affordError, setAffordError] = useState('');
  const [answer, setAnswer] = useState<string>('');

  const today = todayIso();
  const cycle = getActivePaydayCycle(cycles);
  const { wantsSpentMinor, wantsLeftMinor, needsLeftMinor } =
    getCycleRemainingNeedsAndWants(cycle, spends);
  const { effectiveMinor, spentTodayMinor } = getEffectiveTodayLimit(
    today,
    cycle,
    spends,
    settings,
    overrides,
  );

  const tips: { text: string; tone: 'badge-good' | 'badge-warn' | 'badge-bad' }[] = [];
  if (cycle && cycle.wantsAmountMinor > 0) {
    const wantsPctUsed = Math.round((wantsSpentMinor / cycle.wantsAmountMinor) * 100);
    const daysLeft = Math.max(0, daysBetweenIso(today, getCycleEndDate(cycle)) + 1);
    if (wantsPctUsed >= 75) {
      tips.push({
        text: `Wants are ${wantsPctUsed}% used with ${daysLeft} days left in this cycle.`,
        tone: 'badge-warn',
      });
    }
  }
  if (spentTodayMinor > effectiveMinor && effectiveMinor > 0) {
    const over = spentTodayMinor - effectiveMinor;
    tips.push({
      text: `You are over today's limit by ${formatMoney(over, settings.currencySymbol)}. Tomorrow's limit will adjust down.`,
      tone: 'badge-bad',
    });
  }
  if (tips.length === 0) {
    tips.push({
      text: 'You are on track today. Keep logging every spend or mark No Spend.',
      tone: 'badge-good',
    });
  }

  const askCanAfford = (e: React.FormEvent) => {
    e.preventDefault();
    const cost = parseMajorToMinor(affordInput);
    if (cost <= 0) {
      setAffordError('Enter an item price greater than 0.');
      return;
    }
    setAffordError('');
    const leftToday = effectiveMinor - spentTodayMinor;
    if (cost <= leftToday) {
      setAnswer(
        `Yes! ${formatMoney(cost, settings.currencySymbol)} fits inside today's remaining ${formatMoney(leftToday, settings.currencySymbol)}.`,
      );
    } else if (cost <= wantsLeftMinor + needsLeftMinor) {
      setAnswer(
        `You have enough in this month's budget, but it will go over today's limit by ${formatMoney(cost - Math.max(0, leftToday), settings.currencySymbol)} and lower tomorrow's limit.`,
      );
    } else {
      setAnswer(
        `Wait on this. ${formatMoney(cost, settings.currencySymbol)} is more than your remaining budget for this cycle.`,
      );
    }
  };

  const askWhereMoneyWent = () => {
    setAffordError('');
    const recent = spends.filter((s) => !s.isNoSpend);
    if (recent.length === 0) {
      setAnswer('No spends logged yet.');
      return;
    }
    const byCat = new Map<string, number>();
    for (const s of recent) {
      byCat.set(s.category, (byCat.get(s.category) ?? 0) + s.amountMinor);
    }
    const top = [...byCat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    setAnswer(
      `Top spending categories: ${top.map(([cat, amt]) => `${cat} (${formatMoney(amt, settings.currencySymbol)})`).join(', ')}.`,
    );
  };

  const askHitGoalFaster = () => {
    setAffordError('');
    if (goals.length === 0) {
      setAnswer('Add a saving goal first so I can calculate how to reach it faster.');
      return;
    }
    const g = goals[0];
    const monthlyReq = getMonthlyGoalRequired(g, today);
    const boost = Math.round(monthlyReq * 0.2);
    setAnswer(
      `For "${g.name}", you need ${formatMoney(monthlyReq, settings.currencySymbol)}/month. Adding ${formatMoney(boost, settings.currencySymbol)}/month from Wants will finish it sooner.`,
    );
  };

  return (
    <div className="page-grid-2">
      <Card
        title="Your Money Status"
        subtitle="Rule-based tips calculated locally on your device."
        action={<span className="badge badge-good">Works Offline</span>}
      >
        <div className="stack-sm">
          {tips.map((t, i) => (
            <div key={i} className={`banner ${t.tone}`}>
              <span>{t.text}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Ask Your Coach" subtitle="Check a purchase or get a quick spending summary.">
        <form className="stack-md" onSubmit={askCanAfford} noValidate>
          <div className="input-action-row">
            <FormField
              label={`Item price (${settings.currencySymbol})`}
              htmlFor="coach-afford-input"
              error={affordError}
            >
              <input
                id="coach-afford-input"
                className={`input ${affordError ? 'input-error' : ''}`}
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={affordInput}
                onChange={(e) => {
                  setAffordInput(e.target.value);
                  if (affordError) setAffordError('');
                }}
              />
            </FormField>
            <button type="submit" className="btn btn-primary btn-nowrap">
              Can I afford this?
            </button>
          </div>
        </form>

        <div className="stack-sm">
          <button type="button" className="btn btn-full" onClick={askWhereMoneyWent}>
            Where did my money go?
          </button>
          <button type="button" className="btn btn-full" onClick={askHitGoalFaster}>
            How to hit my goal faster?
          </button>
        </div>

        {answer && (
          <div className="card-subtle" role="status" aria-live="polite">
            <strong>Coach answer</strong>
            <span>{answer}</span>
          </div>
        )}
      </Card>
    </div>
  );
}
