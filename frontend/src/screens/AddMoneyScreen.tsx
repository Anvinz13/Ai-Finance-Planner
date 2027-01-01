import { useMemo, useState } from 'react';
import { formatDate, formatMoney, parseMajorToMinor, todayIso } from '../domain/finance';
import type {
  MoneyAddition,
  MoneyAdditionBucket,
  MoneyAdditionSource,
  PaydayCycle,
  UserSettings,
} from '../types/models';

interface Props {
  settings: UserSettings;
  activeCycle: PaydayCycle | null;
  moneyAdditions: MoneyAddition[];
  onAddMoney: (input: {
    amountMinor: number;
    source: string;
    fromPerson: string | null;
    bucket: MoneyAdditionBucket;
    receivedDate: string;
    note: string | null;
  }) => void;
  onDeleteMoney: (id: string) => void;
}

const SOURCE_OPTIONS: MoneyAdditionSource[] = [
  'Lent Returned',
  'Family / Friend',
  'Gift',
  'Refund',
  'Other',
];

const BUCKET_OPTIONS: { value: MoneyAdditionBucket; label: string }[] = [
  { value: 'Wants', label: 'Wants' },
  { value: 'Needs', label: 'Needs' },
  { value: 'Savings', label: 'Savings' },
];

export function AddMoneyScreen({
  settings,
  activeCycle,
  moneyAdditions,
  onAddMoney,
  onDeleteMoney,
}: Props) {
  const [amountText, setAmountText] = useState('');
  const [source, setSource] = useState<string>('Lent Returned');
  const [fromPerson, setFromPerson] = useState('');
  const [bucket, setBucket] = useState<MoneyAdditionBucket>('Wants');
  const [receivedDate, setReceivedDate] = useState(todayIso());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const today = todayIso();
  const currentMonthKey = today.slice(0, 7);

  const activeAdditions = useMemo(
    () =>
      moneyAdditions
        .filter((a) => !a.isDeleted)
        .sort((a, b) => b.receivedDate.localeCompare(a.receivedDate) || b.createdAtUtc.localeCompare(a.createdAtUtc)),
    [moneyAdditions],
  );

  const thisMonthTotalMinor = useMemo(
    () =>
      activeAdditions
        .filter((a) => a.receivedDate.startsWith(currentMonthKey))
        .reduce((sum, a) => sum + a.amountMinor, 0),
    [activeAdditions, currentMonthKey],
  );

  const cycleTotalMinor = useMemo(() => {
    if (!activeCycle) return 0;
    return activeAdditions
      .filter((a) => a.receivedDate >= activeCycle.paydayDate)
      .reduce((sum, a) => sum + a.amountMinor, 0);
  }, [activeAdditions, activeCycle]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amountMinor = parseMajorToMinor(amountText);
    if (amountMinor <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }
    setError('');
    onAddMoney({
      amountMinor,
      source: source.trim() || 'Lent Returned',
      fromPerson: fromPerson.trim() || null,
      bucket,
      receivedDate: receivedDate || todayIso(),
      note: note.trim() || null,
    });
    setAmountText('');
    setFromPerson('');
    setNote('');
  };

  return (
    <div className="stack-lg">
      <section className="kpi-grid" aria-label="Additional money summary">
        <article className="kpi-card">
          <span className="kpi-label">Received This Month</span>
          <div className="kpi-value" style={{ color: 'var(--success)' }}>
            +{formatMoney(thisMonthTotalMinor, settings.currencySymbol)}
          </div>
          <div className="kpi-meta">Included in Monthly Report</div>
        </article>
        {activeCycle && (
          <article className="kpi-card">
            <span className="kpi-label">Added This Payday Cycle</span>
            <div className="kpi-value" style={{ color: 'var(--primary)' }}>
              +{formatMoney(cycleTotalMinor, settings.currencySymbol)}
            </div>
            <div className="kpi-meta">
              Since {formatDate(activeCycle.paydayDate, settings.dateFormat)}
            </div>
          </article>
        )}
      </section>

      <div className="mobile-list-first">
        <form className="card" onSubmit={handleSubmit} noValidate>
          <h2 className="h3">Add Money Received</h2>
          <p className="muted" style={{ marginTop: 4 }}>
            Record extra money you received (like lent money returned, a gift, or a refund). This
            is tracked separately from salary and included in your Monthly Report.
          </p>

          <div className="field">
            <label htmlFor="add-money-amount" className="field-label">
              Amount ({settings.currencySymbol})
            </label>
            <input
              id="add-money-amount"
              type="text"
              inputMode="decimal"
              className="input"
              placeholder="e.g. 500"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
            />
          </div>

          <div className="field">
            <span className="field-label">Reason / Type</span>
            <div className="btn-group" style={{ flexWrap: 'wrap' }}>
              {SOURCE_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`btn btn-sm ${source === opt ? 'btn-primary' : ''}`}
                  onClick={() => setSource(opt)}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="add-money-from" className="field-label">
              From (optional)
            </label>
            <input
              id="add-money-from"
              type="text"
              className="input"
              placeholder="e.g. Rahul, Mom, Amazon"
              value={fromPerson}
              onChange={(e) => setFromPerson(e.target.value)}
            />
          </div>

          <div className="field">
            <span className="field-label">Add to budget bucket</span>
            <div className="segmented" role="group" aria-label="Budget bucket">
              {BUCKET_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`segmented-btn ${bucket === opt.value ? 'active' : ''}`}
                  aria-pressed={bucket === opt.value}
                  onClick={() => setBucket(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="caption">
              Needs or Wants increases that bucket&apos;s remaining balance for this cycle.
            </div>
          </div>

          <div className="field">
            <label htmlFor="add-money-date" className="field-label">
              Date received
            </label>
            <input
              id="add-money-date"
              type="date"
              className="input"
              value={receivedDate}
              onChange={(e) => setReceivedDate(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="add-money-note" className="field-label">
              Note (optional)
            </label>
            <input
              id="add-money-note"
              type="text"
              className="input"
              placeholder="e.g. Returned lunch money"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary">
            + Add Money
          </button>
        </form>

        <section className="card" aria-label="Money received history">
          <div className="row" style={{ marginBottom: 12 }}>
            <h2 className="h3">Money Received History</h2>
            <span className="badge">{activeAdditions.length} entries</span>
          </div>

          {activeAdditions.length === 0 ? (
            <p className="muted">
              No additional money recorded yet. Use the form to add money when someone gives or
              returns money to you.
            </p>
          ) : (
            <div className="stack-sm">
              {activeAdditions.map((item) => (
                <div
                  key={item.id}
                  className="row"
                  style={{
                    padding: '10px 0',
                    borderBottom: '1px solid var(--border)',
                    alignItems: 'flex-start',
                    gap: 12,
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="row" style={{ gap: 8, justifyContent: 'flex-start', flexWrap: 'wrap' }}>
                      <strong style={{ color: 'var(--success)' }}>
                        +{formatMoney(item.amountMinor, settings.currencySymbol)}
                      </strong>
                      <span className="badge">{item.source}</span>
                      <span className="badge badge-good">{item.bucket}</span>
                    </div>
                    <div className="caption" style={{ marginTop: 4 }}>
                      {formatDate(item.receivedDate, settings.dateFormat)}
                      {item.fromPerson ? ` · From ${item.fromPerson}` : ''}
                      {item.note ? ` · ${item.note}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onDeleteMoney(item.id)}
                    aria-label={`Delete ${formatMoney(item.amountMinor, settings.currencySymbol)} from ${item.source}`}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
