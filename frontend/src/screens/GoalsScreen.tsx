import { useState } from 'react';
import {
  formatDate,
  formatMoney,
  getMonthlyGoalRequired,
  parseMajorToMinor,
  todayIso,
} from '../domain/finance';
import type { PaydayCycle, SavingGoal, UserSettings } from '../types/models';

interface Props {
  settings: UserSettings;
  activeCycle: PaydayCycle | null;
  goals: SavingGoal[];
  onAddGoal: (goal: {
    name: string;
    targetAmountMinor: number;
    targetDate: string;
    linkedToSavingsShare: boolean;
  }) => void;
  onAddProgress: (goal: SavingGoal, addMinor: number) => void;
  onDeleteGoal: (id: string) => void;
}

export function GoalsScreen({
  settings,
  activeCycle,
  goals,
  onAddGoal,
  onAddProgress,
  onDeleteGoal,
}: Props) {
  const [name, setName] = useState('');
  const [targetText, setTargetText] = useState('');
  const [targetDate, setTargetDate] = useState(todayIso());
  const [linked, setLinked] = useState(true);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetAmountMinor = parseMajorToMinor(targetText);
    if (!name.trim() || targetAmountMinor <= 0) {
      setError('Enter a goal name and target amount greater than 0.');
      return;
    }
    setError('');
    onAddGoal({
      name: name.trim(),
      targetAmountMinor,
      targetDate,
      linkedToSavingsShare: linked,
    });
    setName('');
    setTargetText('');
  };

  return (
    <>
      {activeCycle && (
        <div className="card">
          <div className="row">
            <span>This month&apos;s {activeCycle.savingsPercent}% Savings share</span>
            <strong>{formatMoney(activeCycle.savingsAmountMinor, settings.currencySymbol)}</strong>
          </div>
        </div>
      )}

      <form className="card" onSubmit={handleSubmit}>
        <strong>Add Saving Goal</strong>
        <input
          className="input"
          placeholder="Goal name (e.g. Emergency Fund)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="row">
          <input
            className="input"
            type="number"
            inputMode="decimal"
            step="0.01"
            placeholder={`Target (${settings.currencySymbol})`}
            value={targetText}
            onChange={(e) => setTargetText(e.target.value)}
          />
          <input
            className="input"
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
          />
        </div>
        <label className="row" style={{ justifyContent: 'flex-start' }}>
          <input
            type="checkbox"
            checked={linked}
            onChange={(e) => setLinked(e.target.checked)}
          />
          <span>Link to 20% savings share</span>
        </label>
        {error && <div className="banner badge-bad">{error}</div>}
        <button type="submit" className="btn btn-primary">
          Save Goal
        </button>
      </form>

      <div className="stack">
        {goals.length === 0 ? (
          <section className="card">
            <strong>Your Saving Goals</strong>
            <p className="muted" style={{ margin: 0 }}>
              No saving goals yet. Add your first goal to track progress and monthly targets.
            </p>
          </section>
        ) : (
          goals.map((g) => {
            const pct = Math.min(100, Math.round((g.savedAmountMinor / g.targetAmountMinor) * 100));
            const monthlyReq = getMonthlyGoalRequired(g);
            return (
              <section key={g.id} className="card">
                <div className="row">
                  <strong>{g.name}</strong>
                  <span className="muted">Target {formatDate(g.targetDate, settings.dateFormat)}</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                </div>
                <div className="row">
                  <span>
                    {formatMoney(g.savedAmountMinor, settings.currencySymbol)} /{' '}
                    {formatMoney(g.targetAmountMinor, settings.currencySymbol)} ({pct}%)
                  </span>
                  <span className="muted">
                    Save {formatMoney(monthlyReq, settings.currencySymbol)}/mo
                  </span>
                </div>
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => {
                      const val = window.prompt(`Add amount (${settings.currencySymbol}):`, '500');
                      if (!val) return;
                      const minor = parseMajorToMinor(val);
                      if (minor > 0) onAddProgress(g, minor);
                    }}
                  >
                    + Add Savings
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => onDeleteGoal(g.id)}>
                    Delete
                  </button>
                </div>
              </section>
            );
          })
        )}
      </div>
    </>
  );
}
