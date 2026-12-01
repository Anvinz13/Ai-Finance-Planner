import { useState } from 'react';
import { formatDate, formatMoney, parseMajorToMinor, todayIso } from '../domain/finance';
import type { PaydayCycle, SpendBucket, SpendEntry, UserSettings } from '../types/models';

const QUICK_CATEGORIES: { label: string; bucket: SpendBucket }[] = [
  { label: 'Food', bucket: 'Wants' },
  { label: 'Groceries', bucket: 'Needs' },
  { label: 'Transport', bucket: 'Needs' },
  { label: 'Shopping', bucket: 'Wants' },
  { label: 'Health', bucket: 'Needs' },
  { label: 'Fun', bucket: 'Wants' },
];

interface Props {
  settings: UserSettings;
  activeCycle: PaydayCycle | null;
  spends: SpendEntry[];
  onAddSpend: (entry: {
    amountMinor: number;
    bucket: SpendBucket;
    category: string;
    note: string | null;
  }) => void;
  onDeleteSpend: (id: string) => void;
  onOpenPaydayWizard: () => void;
}

export function SpendLogScreen({
  settings,
  activeCycle,
  spends,
  onAddSpend,
  onDeleteSpend,
  onOpenPaydayWizard,
}: Props) {
  const [selectedCat, setSelectedCat] = useState(QUICK_CATEGORIES[0]);
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const isPaydayBlocked =
    activeCycle !== null && !activeCycle.wizardCompleted && !activeCycle.wizardSkipped;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const amountMinor = parseMajorToMinor(amountText);
    if (amountMinor <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }
    setError('');
    onAddSpend({
      amountMinor,
      bucket: selectedCat.bucket,
      category: selectedCat.label,
      note: note.trim() || null,
    });
    setAmountText('');
    setNote('');
  };

  const recentSpends = [...spends]
    .sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc))
    .slice(0, 30);

  return (
    <>
      {isPaydayBlocked ? (
        <section className="card">
          <strong>Finish your 5-minute Payday Plan first</strong>
          <p className="muted" style={{ margin: 0 }}>
            Spend logging is paused on payday until you confirm or skip your plan.
          </p>
          <button className="btn btn-primary" onClick={onOpenPaydayWizard}>
            Open Payday Plan
          </button>
        </section>
      ) : (
        <form className="card" onSubmit={handleSave}>
          <strong>Quick Spend Log</strong>
          <div className="chip-grid" role="group" aria-label="Category">
            {QUICK_CATEGORIES.map((c) => (
              <button
                type="button"
                key={c.label}
                className={`chip ${selectedCat.label === c.label ? 'selected' : ''}`}
                onClick={() => setSelectedCat(c)}
              >
                {c.label}
              </button>
            ))}
          </div>

          <input
            className="input"
            type="number"
            inputMode="decimal"
            step="0.01"
            placeholder={`Amount (${settings.currencySymbol})`}
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            autoFocus
          />

          <input
            className="input"
            type="text"
            placeholder="Note (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />

          {error && <div className="banner badge-bad">{error}</div>}

          <button type="submit" className="btn btn-primary">
            Save {selectedCat.label} Spend
          </button>
        </form>
      )}

      <section className="card">
        <div className="row">
          <strong>Recent Spends</strong>
          <span className="muted">{todayIso() === recentSpends[0]?.spendDate ? 'Today' : ''}</span>
        </div>

        {recentSpends.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No spends logged yet.
          </p>
        ) : (
          recentSpends.map((s) => (
            <div key={s.id} className="list-item">
              <div>
                <div>
                  <strong>{s.isNoSpend ? 'No Spend Day' : s.category}</strong>{' '}
                  <span className="muted">({s.bucket})</span>
                </div>
                <div className="muted">
                  {formatDate(s.spendDate, settings.dateFormat)}
                  {s.note ? ` · ${s.note}` : ''}
                </div>
              </div>
              <div className="row">
                <strong>
                  {s.isNoSpend ? '0' : formatMoney(s.amountMinor, settings.currencySymbol)}
                </strong>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onDeleteSpend(s.id)}
                  aria-label="Delete spend"
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </section>
    </>
  );
}
