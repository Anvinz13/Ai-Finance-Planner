import { useState } from 'react';
import { Card, ConfirmDialog, EmptyState, FormField, Icon, PageHeader } from '../components/ui';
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
  const [nameError, setNameError] = useState('');
  const [targetError, setTargetError] = useState('');

  const [addingGoalId, setAddingGoalId] = useState<string | null>(null);
  const [addAmountText, setAddAmountText] = useState('500');
  const [addAmountError, setAddAmountError] = useState('');
  const [pendingDelete, setPendingDelete] = useState<SavingGoal | null>(null);

  const savingsPct = activeCycle?.savingsPercent ?? settings.savingsPercent;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let valid = true;
    if (!name.trim()) {
      setNameError('Enter a goal name.');
      valid = false;
    } else {
      setNameError('');
    }
    const targetAmountMinor = parseMajorToMinor(targetText);
    if (targetAmountMinor <= 0) {
      setTargetError('Enter a target amount greater than 0.');
      valid = false;
    } else {
      setTargetError('');
    }
    if (!valid) return;

    onAddGoal({
      name: name.trim(),
      targetAmountMinor,
      targetDate,
      linkedToSavingsShare: linked,
    });
    setName('');
    setTargetText('');
  };

  const handleConfirmDeposit = (goal: SavingGoal) => {
    const minor = parseMajorToMinor(addAmountText);
    if (minor <= 0) {
      setAddAmountError('Enter an amount greater than 0.');
      return;
    }
    setAddAmountError('');
    onAddProgress(goal, minor);
    setAddingGoalId(null);
    setAddAmountText('500');
  };

  return (
    <>
      <PageHeader
        title="Saving Goals"
        subtitle="Set targets, see how much to save each month, and log deposits."
      />

      <div className="page-grid-2">
        {activeCycle && (
          <div className="banner badge-good page-span-all" role="status">
            <span>
              This month&apos;s {activeCycle.savingsPercent}% savings share:{' '}
              <strong className="tabular-nums">
                {formatMoney(activeCycle.savingsAmountMinor, settings.currencySymbol)}
              </strong>
            </span>
          </div>
        )}

        <Card title="Add Saving Goal" subtitle="Create a target to save toward.">
          <form className="stack" onSubmit={handleSubmit} noValidate>
            <FormField label="Goal name" required htmlFor="goal-name" error={nameError}>
              <input
                id="goal-name"
                className={`input ${nameError ? 'input-error' : ''}`}
                placeholder="e.g. Emergency Fund"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError) setNameError('');
                }}
              />
            </FormField>

            <div className="form-grid-2">
              <FormField
                label={`Target amount (${settings.currencySymbol})`}
                required
                htmlFor="goal-target"
                error={targetError}
              >
                <input
                  id="goal-target"
                  className={`input ${targetError ? 'input-error' : ''}`}
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={targetText}
                  onChange={(e) => {
                    setTargetText(e.target.value);
                    if (targetError) setTargetError('');
                  }}
                />
              </FormField>

              <FormField label="Target date" htmlFor="goal-date">
                <input
                  id="goal-date"
                  className="input"
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                />
              </FormField>
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={linked}
                onChange={(e) => setLinked(e.target.checked)}
              />
              <span>Link to {savingsPct}% savings share</span>
            </label>

            <button type="submit" className="btn btn-primary btn-full">
              Save Goal
            </button>
          </form>
        </Card>

        <div className="stack">
          {goals.length === 0 ? (
            <Card title="Your Saving Goals">
              <EmptyState
                title="No saving goals yet"
                description="Add your first goal on the left to track progress and see how much to save per month."
              />
            </Card>
          ) : (
            goals.map((g) => {
              const pct = Math.min(
                100,
                Math.round((g.savedAmountMinor / g.targetAmountMinor) * 100),
              );
              const monthlyReq = getMonthlyGoalRequired(g);
              const isAdding = addingGoalId === g.id;

              return (
                <Card
                  key={g.id}
                  title={g.name}
                  subtitle={`Target ${formatDate(g.targetDate, settings.dateFormat)}`}
                  action={
                    <span className={`badge ${pct >= 100 ? 'badge-good' : 'badge-neutral'}`}>
                      {pct >= 100 ? 'Reached' : `${pct}%`}
                    </span>
                  }
                >
                  <div className="stack-sm">
                    <div className="progress-track" aria-hidden="true">
                      <div
                        className={`progress-fill ${pct >= 100 ? 'progress-fill--good' : ''}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="row-wrap">
                      <span className="tabular-nums">
                        <strong>
                          {formatMoney(g.savedAmountMinor, settings.currencySymbol)}
                        </strong>{' '}
                        <span className="muted">
                          of {formatMoney(g.targetAmountMinor, settings.currencySymbol)}
                        </span>
                      </span>
                      <span className="muted tabular-nums">
                        {pct >= 100
                          ? 'Goal complete'
                          : `Save ${formatMoney(monthlyReq, settings.currencySymbol)}/mo`}
                      </span>
                    </div>
                  </div>

                  {isAdding ? (
                    <div className="card-subtle">
                      <div className="input-action-row">
                        <FormField
                          label={`Add savings (${settings.currencySymbol})`}
                          htmlFor={`deposit-${g.id}`}
                          error={addAmountError}
                        >
                          <input
                            id={`deposit-${g.id}`}
                            className={`input ${addAmountError ? 'input-error' : ''}`}
                            type="number"
                            inputMode="decimal"
                            step="0.01"
                            min="0"
                            value={addAmountText}
                            onChange={(e) => {
                              setAddAmountText(e.target.value);
                              if (addAmountError) setAddAmountError('');
                            }}
                            autoFocus
                          />
                        </FormField>
                        <div className="btn-group" style={{ flexWrap: 'nowrap', flexShrink: 0 }}>
                          <button
                            type="button"
                            className="btn btn-sm btn-primary btn-nowrap"
                            onClick={() => handleConfirmDeposit(g)}
                          >
                            Add
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-nowrap"
                            onClick={() => {
                              setAddingGoalId(null);
                              setAddAmountError('');
                            }}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="row">
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          setAddingGoalId(g.id);
                          setAddAmountText('500');
                          setAddAmountError('');
                        }}
                      >
                        <Icon name="plus" size={16} />
                        <span>Add Savings</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger btn-icon"
                        onClick={() => setPendingDelete(g)}
                        aria-label={`Delete ${g.name}`}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                  )}
                </Card>
              );
            })
          )}
        </div>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete saving goal?"
        message={
          pendingDelete
            ? `This will permanently remove "${pendingDelete.name}" (${formatMoney(pendingDelete.savedAmountMinor, settings.currencySymbol)} saved).`
            : ''
        }
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) onDeleteGoal(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </>
  );
}
