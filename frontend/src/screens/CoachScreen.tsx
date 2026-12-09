import { useState } from 'react';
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

  // Rule-based tips (Version 1 — 100% offline)
  const tips: string[] = [];
  if (cycle && cycle.wantsAmountMinor > 0) {
    const wantsPctUsed = Math.round((wantsSpentMinor / cycle.wantsAmountMinor) * 100);
    const daysLeft = Math.max(0, daysBetweenIso(today, getCycleEndDate(cycle)) + 1);
    if (wantsPctUsed >= 75) {
      tips.push(`Wants are ${wantsPctUsed}% used with ${daysLeft} days left.`);
    }
  }
  if (spentTodayMinor > effectiveMinor && effectiveMinor > 0) {
    const over = spentTodayMinor - effectiveMinor;
    tips.push(
      `You are over today's limit by ${formatMoney(over, settings.currencySymbol)}. Tomorrow's limit will adjust down.`,
    );
  }
  if (tips.length === 0) {
    tips.push('You are on track today. Keep logging every spend or mark No Spend!');
  }

  const askCanAfford = () => {
    const cost = parseMajorToMinor(affordInput);
    if (cost <= 0) {
      setAnswer('Enter an item price above to check if you can afford it.');
      return;
    }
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
      `Top spending: ${top.map(([cat, amt]) => `${cat} (${formatMoney(amt, settings.currencySymbol)})`).join(', ')}.`,
    );
  };

  const askHitGoalFaster = () => {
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
    <>
      <section className="card">
        <div className="row">
          <strong>Offline Money Coach</strong>
          <span className="badge badge-good">Works Offline</span>
        </div>
        {tips.map((t, i) => (
          <div key={i} className="banner banner-warn">
            {t}
          </div>
        ))}
      </section>

      <section className="card">
        <strong>Ask your coach</strong>
        <form
          className="field"
          onSubmit={(e) => {
            e.preventDefault();
            askCanAfford();
          }}
        >
          <label className="field">
            <span className="field-label">Item price ({settings.currencySymbol})</span>
            <div className="input-action-row">
              <input
                className="input"
                type="number"
                inputMode="decimal"
                step="0.01"
                placeholder="e.g. 1200"
                value={affordInput}
                onChange={(e) => setAffordInput(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-nowrap">
                Can I afford this?
              </button>
            </div>
          </label>
        </form>

        <button type="button" className="btn" onClick={askWhereMoneyWent}>
          Where did my money go?
        </button>
        <button type="button" className="btn" onClick={askHitGoalFaster}>
          How to hit my goal faster?
        </button>

        {answer && (
          <div className="banner" style={{ background: 'var(--surface-alt)' }}>
            {answer}
          </div>
        )}
      </section>
    </>
  );
}
