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
  onUpdateGoal: (
    goal: SavingGoal,
    updates: {
      name: string;
      targetAmountMinor: number;
      savedAmountMinor: number;
      targetDate: string;
      linkedToSavingsShare: boolean;
    },
  ) => void;
  onAddProgress: (goal: SavingGoal, addMinor: number) => void;
  onDeleteGoal: (id: string) => void;
}

export function GoalsScreen({
  settings,
  activeCycle,
  goals,
  onAddGoal,
  onUpdateGoal,
  onAddProgress,
  onDeleteGoal,
}: Props) {
  const [name, setName] = useState('');
  const [targetText, setTargetText] = useState('');
  const [targetDate, setTargetDate] = useState(todayIso());
  const [linked, setLinked] = useState(true);
  const [error, setError] = useState('');
  const [addingGoalId, setAddingGoalId] = useState<string | null>(null);
  const [addAmountText, setAddAmountText] = useState('');
  const [addError, setAddError] = useState('');
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editTargetText, setEditTargetText] = useState('');
  const [editSavedText, setEditSavedText] = useState('');
  const [editDate, setEditDate] = useState(todayIso());
  const [editLinked, setEditLinked] = useState(true);
  const [editError, setEditError] = useState('');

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
    <div className="stack-lg">
      {activeCycle && (
        <section className="card">
          <div className="row">
            <div>
              <span className="kpi-label">This month&apos;s {activeCycle.savingsPercent}% Savings share</span>
              <div className="muted">Allocated from your active payday cycle</div>
            </div>
            <strong className="kpi-value">
              {formatMoney(activeCycle.savingsAmountMinor, settings.currencySymbol)}
            </strong>
          </div>
        </section>
      )}

      <div className="mobile-list-first">
        <form className="card" onSubmit={handleSubmit} noValidate>
          <h2 className="h3">Add Saving Goal</h2>

          <div className="field">
            <label htmlFor="goal-name" className="field-label">
              Goal name (required)
            </label>
            <input
              id="goal-name"
              className="input"
              required
              aria-invalid={error && !name.trim() ? 'true' : undefined}
              aria-describedby={error ? 'goal-form-error' : undefined}
              placeholder="e.g. Emergency Fund"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
            />
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="goal-target" className="field-label">
                Target amount (required)
              </label>
              <div className={`input-unit-group ${error && parseMajorToMinor(targetText) <= 0 ? 'is-invalid' : ''}`}>
                <span className="input-unit-slot" aria-hidden="true">
                  {settings.currencySymbol}
                </span>
                <input
                  id="goal-target"
                  className="input tabular-nums"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  required
                  aria-invalid={error && parseMajorToMinor(targetText) <= 0 ? 'true' : undefined}
                  aria-describedby={error ? 'goal-form-error' : undefined}
                  placeholder="50000"
                  value={targetText}
                  onChange={(e) => {
                    setTargetText(e.target.value);
                    if (error) setError('');
                  }}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="goal-date" className="field-label">
                Target date
              </label>
              <input
                id="goal-date"
                className="input tabular-nums"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={linked}
              onChange={(e) => setLinked(e.target.checked)}
            />
            <span>Link to {savingsPct}% monthly savings share</span>
          </label>

          {error && (
            <div id="goal-form-error" className="banner banner-bad" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-block-mobile">
            Save Goal
          </button>
        </form>

        <div className="stack">
          {goals.length === 0 ? (
            <section className="card">
              <h2 className="h3">Your Saving Goals</h2>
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
                    <div>
                      <h2 className="h3">{g.name}</h2>
                      <div className="muted tabular-nums">
                        Target {formatDate(g.targetDate, settings.dateFormat)}
                      </div>
                    </div>
                    <span className={`badge tabular-nums ${pct >= 100 ? 'badge-good' : 'badge-secondary'}`}>
                      {pct}% saved
                    </span>
                  </div>

                  <div
                    className="progress-track"
                    role="progressbar"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${g.name} savings progress`}
                  >
                    <div
                      className={`progress-fill ${pct >= 100 ? 'progress-fill--good' : ''}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="row tabular-nums">
                    <strong>
                      {formatMoney(g.savedAmountMinor, settings.currencySymbol)} /{' '}
                      {formatMoney(g.targetAmountMinor, settings.currencySymbol)}
                    </strong>
                    <span className="muted">
                      Need {formatMoney(monthlyReq, settings.currencySymbol)}/mo
                    </span>
                  </div>

                  {editingGoalId === g.id ? (
                    <form
                      className="subcard"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const nextTarget = parseMajorToMinor(editTargetText);
                        const nextSaved = parseMajorToMinor(editSavedText);
                        if (!editName.trim() || nextTarget <= 0) {
                          setEditError('Enter a goal name and total budget greater than 0.');
                          return;
                        }
                        if (editSavedText.trim() !== '' && nextSaved < 0) {
                          setEditError('Saved amount cannot be negative.');
                          return;
                        }
                        setEditError('');
                        onUpdateGoal(g, {
                          name: editName.trim(),
                          targetAmountMinor: nextTarget,
                          savedAmountMinor: editSavedText.trim() === '' ? 0 : nextSaved,
                          targetDate: editDate,
                          linkedToSavingsShare: editLinked,
                        });
                        setEditingGoalId(null);
                      }}
                    >
                      <div className="field">
                        <label htmlFor={`goal-edit-name-${g.id}`} className="field-label">
                          Goal name
                        </label>
                        <input
                          id={`goal-edit-name-${g.id}`}
                          className="input"
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                        />
                      </div>

                      <div className="form-row-2">
                        <div className="field">
                          <label htmlFor={`goal-edit-target-${g.id}`} className="field-label">
                            Total budget ({settings.currencySymbol})
                          </label>
                          <input
                            id={`goal-edit-target-${g.id}`}
                            className="input tabular-nums"
                            type="number"
                            inputMode="decimal"
                            step="0.01"
                            min="0.01"
                            value={editTargetText}
                            onChange={(e) => setEditTargetText(e.target.value)}
                          />
                        </div>

                        <div className="field">
                          <label htmlFor={`goal-edit-saved-${g.id}`} className="field-label">
                            Saved so far ({settings.currencySymbol})
                          </label>
                          <input
                            id={`goal-edit-saved-${g.id}`}
                            className="input tabular-nums"
                            type="number"
                            inputMode="decimal"
                            step="0.01"
                            min="0"
                            value={editSavedText}
                            onChange={(e) => setEditSavedText(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="field">
                        <label htmlFor={`goal-edit-date-${g.id}`} className="field-label">
                          Target date
                        </label>
                        <input
                          id={`goal-edit-date-${g.id}`}
                          className="input tabular-nums"
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                        />
                      </div>

                      <label className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={editLinked}
                          onChange={(e) => setEditLinked(e.target.checked)}
                        />
                        <span>Link to {savingsPct}% monthly savings share</span>
                      </label>

                      {editError && (
                        <div className="banner banner-bad" role="alert">
                          {editError}
                        </div>
                      )}

                      <div className="btn-group">
                        <button type="submit" className="btn btn-primary">
                          Save Changes
                        </button>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            setEditingGoalId(null);
                            setEditError('');
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : addingGoalId === g.id ? (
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
                        setAddAmountText('');
                      }}
                    >
                      <div className="field">
                        <label htmlFor={`goal-add-${g.id}`} className="field-label">
                          Add savings to {g.name} ({settings.currencySymbol})
                        </label>
                        <input
                          id={`goal-add-${g.id}`}
                          className="input tabular-nums"
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          placeholder="e.g. 500"
                          aria-invalid={addError ? 'true' : undefined}
                          value={addAmountText}
                          onChange={(e) => setAddAmountText(e.target.value)}
                        />
                      </div>
                      {addError && (
                        <div className="banner banner-bad" role="alert">
                          {addError}
                        </div>
                      )}
                      <div className="btn-group">
                        <button type="submit" className="btn btn-primary">
                          Save Contribution
                        </button>
                        <button
                          type="button"
                          className="btn"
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
                    <div className="btn-group">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          setEditingGoalId(null);
                          setAddingGoalId(g.id);
                          setAddAmountText('');
                          setAddError('');
                        }}
                      >
                        + Add Savings
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setAddingGoalId(null);
                          setEditingGoalId(g.id);
                          setEditName(g.name);
                          setEditTargetText((g.targetAmountMinor / 100).toString());
                          setEditSavedText((g.savedAmountMinor / 100).toString());
                          setEditDate(g.targetDate);
                          setEditLinked(g.linkedToSavingsShare);
                          setEditError('');
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline"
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
      </div>
    </div>
  );
}
