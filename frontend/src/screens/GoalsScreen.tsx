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
  const [addingGoalId, setAddingGoalId] = useState<string | null>(null);
  const [addAmountText, setAddAmountText] = useState('500');
  const [addError, setAddError] = useState('');

  const savingsPct = activeCycle?.savingsPercent ?? settings.savingsPercent;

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
        <label className="field">
          <span className="field-label">Goal name *</span>
          <input
            className="input"
            placeholder="e.g. Emergency Fund"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="row">
          <label className="field-inline">
            <span className="field-label">Target ({settings.currencySymbol}) *</span>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              step="0.01"
              placeholder="e.g. 50000"
              value={targetText}
              onChange={(e) => setTargetText(e.target.value)}
            />
          </label>
          <label className="field-inline">
            <span className="field-label">Target date</span>
            <input
              className="input"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
            />
          </label>
        </div>
        <label className="row" style={{ justifyContent: 'flex-start' }}>
          <input
            type="checkbox"
            checked={linked}
            onChange={(e) => setLinked(e.target.checked)}
          />
          <span>Link to {savingsPct}% savings share</span>
        </label>
        {error && (
          <div className="banner banner-bad" role="alert">
            {error}
          </div>
        )}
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
                {addingGoalId === g.id ? (
                  <form
                    className="subcard"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const minor = parseMajorToMinor(addAmountText);
                      if (minor <= 0) {
                        setAddError('Enter an amount greater than 0.');
                        return;
                      }
                      setAddError('');
                      onAddProgress(g, minor);
                      setAddingGoalId(null);
                      setAddAmountText('500');
                    }}
                  >
                    <label className="field">
                      <span className="field-label">
                        Add savings to {g.name} ({settings.currencySymbol}) *
                      </span>
                      <input
                        className="input"
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        value={addAmountText}
                        onChange={(e) => setAddAmountText(e.target.value)}
                      />
                    </label>
                    {addError && (
                      <div className="banner banner-bad" role="alert">
                        {addError}
                      </div>
                    )}
                    <div className="row">
                      <button type="submit" className="btn btn-sm btn-primary" style={{ flex: 1 }}>
                        Save Contribution
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          setAddingGoalId(null);
                          setAddError('');
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="row">
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => {
                        setAddingGoalId(g.id);
                        setAddAmountText('500');
                        setAddError('');
                      }}
                    >
                      + Add Savings
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger-outline"
                      onClick={() => onDeleteGoal(g.id)}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </section>
            );
          })
        )}
      </div>
    </>
  );
}
