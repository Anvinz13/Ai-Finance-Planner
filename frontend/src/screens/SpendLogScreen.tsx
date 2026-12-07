import { useState } from 'react';
import { formatDate, formatMoney, parseMajorToMinor, todayIso } from '../domain/finance';
import type {
  PaydayCycle,
  SpendBucket,
  SpendEntry,
  SplitSourceType,
  UserSettings,
} from '../types/models';

const QUICK_CATEGORIES: { label: string; bucket: SpendBucket }[] = [
  { label: 'Food', bucket: 'Wants' },
  { label: 'Groceries', bucket: 'Needs' },
  { label: 'Petrol', bucket: 'Needs' },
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
    petrolLiters?: number | null;
    petrolOdometerKm?: number | null;
  }) => void;
  onDeleteSpend: (id: string) => void;
  onOpenPaydayWizard: () => void;
  onOpenPetrolScreen: () => void;
  onSplitSpend: (prefill: {
    title: string;
    totalAmountMinor: number;
    sourceType: SplitSourceType;
    sourceId: string;
  }) => void;
}

export function SpendLogScreen({
  settings,
  activeCycle,
  spends,
  onAddSpend,
  onDeleteSpend,
  onOpenPaydayWizard,
  onOpenPetrolScreen,
  onSplitSpend,
}: Props) {
  const [selectedCat, setSelectedCat] = useState(QUICK_CATEGORIES[0]);
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [petrolLitersText, setPetrolLitersText] = useState('');
  const [petrolOdoText, setPetrolOdoText] = useState('');
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [bucketFilter, setBucketFilter] = useState<'All' | SpendBucket>('All');
  const [visibleCount, setVisibleCount] = useState(20);

  const isPaydayBlocked =
    activeCycle !== null && !activeCycle.wizardCompleted && !activeCycle.wizardSkipped;

  const isPetrol = selectedCat.label === 'Petrol';

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const amountMinor = parseMajorToMinor(amountText);
    if (amountMinor <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }

    const liters = petrolLitersText.trim() ? parseFloat(petrolLitersText) : null;
    if (isPetrol && liters !== null && (Number.isNaN(liters) || liters <= 0)) {
      setError('Fuel liters must be greater than 0.');
      return;
    }

    const odometerKm = petrolOdoText.trim() ? parseFloat(petrolOdoText) : null;
    if (isPetrol && odometerKm !== null && (Number.isNaN(odometerKm) || odometerKm < 0)) {
      setError('Odometer reading must be 0 or higher.');
      return;
    }

    setError('');
    onAddSpend({
      amountMinor,
      bucket: selectedCat.bucket,
      category: selectedCat.label,
      note: note.trim() || null,
      petrolLiters: isPetrol && liters !== null ? Math.round(liters * 100) / 100 : null,
      petrolOdometerKm: isPetrol && odometerKm !== null ? Math.round(odometerKm * 10) / 10 : null,
    });
    setAmountText('');
    setNote('');
    setPetrolLitersText('');
    setPetrolOdoText('');
  };

  const sortedSpends = [...spends].sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc));
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredSpends = sortedSpends.filter((s) => {
    if (bucketFilter !== 'All' && s.bucket !== bucketFilter) return false;
    if (!normalizedQuery) return true;
    return (
      s.category.toLowerCase().includes(normalizedQuery) ||
      (s.note ?? '').toLowerCase().includes(normalizedQuery) ||
      s.spendDate.includes(normalizedQuery)
    );
  });
  const recentSpends = filteredSpends.slice(0, visibleCount);
  const hasMoreSpends = filteredSpends.length > visibleCount;

  return (
    <>
      {isPaydayBlocked ? (
        <section className="card">
          <strong>Finish your 5-minute Payday Plan first</strong>
          <p className="muted" style={{ margin: 0 }}>
            Spend logging is paused on payday until you confirm or skip your plan.
          </p>
          <button type="button" className="btn btn-primary" onClick={onOpenPaydayWizard}>
            Open Payday Plan
          </button>
        </section>
      ) : (
        <form className="card" onSubmit={handleSave}>
          <div className="row">
            <strong>Quick Spend Log</strong>
            {isPetrol && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={onOpenPetrolScreen}
              >
                Full Petrol Tracker
              </button>
            )}
          </div>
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

          <label className="field">
            <span className="field-label">Amount ({settings.currencySymbol}) *</span>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              step="0.01"
              placeholder={`Amount (${settings.currencySymbol})`}
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
            />
          </label>

          {isPetrol && (
            <div className="row">
              <label className="field" style={{ flex: 1 }}>
                <span className="muted">Liters (optional)</span>
                <input
                  className="input"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  placeholder="e.g. 5.0"
                  value={petrolLitersText}
                  onChange={(e) => setPetrolLitersText(e.target.value)}
                />
              </label>
              <label className="field" style={{ flex: 1 }}>
                <span className="muted">Odometer km (optional)</span>
                <input
                  className="input"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  placeholder="e.g. 24510"
                  value={petrolOdoText}
                  onChange={(e) => setPetrolOdoText(e.target.value)}
                />
              </label>
            </div>
          )}

          <label className="field">
            <span className="muted">Note (optional)</span>
            <input
              className="input"
              type="text"
              placeholder="Note (optional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>

          {error && (
            <div className="banner banner-bad" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary">
            Save {selectedCat.label} Spend
          </button>
        </form>
      )}

      <section className="card">
        <div className="row">
          <strong>Recent Spends</strong>
          <span className="muted">
            {filteredSpends.length} {filteredSpends.length === 1 ? 'entry' : 'entries'}
            {todayIso() === recentSpends[0]?.spendDate ? ' · Today' : ''}
          </span>
        </div>

        {spends.length > 0 && (
          <div className="filter-bar">
            <label className="field">
              <span className="field-label">Search spends</span>
              <input
                className="input"
                type="search"
                placeholder="Search category, note, or YYYY-MM-DD"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(20);
                }}
              />
            </label>
            <div className="pill-row" role="group" aria-label="Filter by budget bucket">
              {(['All', 'Needs', 'Wants'] as const).map((bucket) => (
                <button
                  key={bucket}
                  type="button"
                  className={`pill ${bucketFilter === bucket ? 'selected' : ''}`}
                  onClick={() => {
                    setBucketFilter(bucket);
                    setVisibleCount(20);
                  }}
                >
                  {bucket}
                </button>
              ))}
            </div>
          </div>
        )}

        {spends.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No spends logged yet.
          </p>
        ) : recentSpends.length === 0 ? (
          <div className="subcard">
            <p className="muted" style={{ margin: 0 }}>
              No spends match your current filter.
            </p>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setSearchQuery('');
                setBucketFilter('All');
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            {recentSpends.map((s) => (
              <div key={s.id} className="list-item list-item-stackable">
                <div className="list-item-main">
                  <div>
                    <strong>{s.isNoSpend ? 'No Spend Day' : s.category}</strong>{' '}
                    <span className="muted">({s.bucket})</span>
                  </div>
                  <div className="muted">
                    {formatDate(s.spendDate, settings.dateFormat)}
                    {s.note ? ` · ${s.note}` : ''}
                  </div>
                </div>
                <div className="list-item-actions">
                  <strong className="tabular-nums">
                    {s.isNoSpend ? '0' : formatMoney(s.amountMinor, settings.currencySymbol)}
                  </strong>
                  {!s.isNoSpend && (
                    <button
                      type="button"
                      className="btn btn-sm btn-nowrap"
                      onClick={() =>
                        onSplitSpend({
                          title: s.note ? `${s.category}: ${s.note}` : s.category,
                          totalAmountMinor: s.amountMinor,
                          sourceType: s.category === 'Petrol' ? 'Petrol' : 'Spend',
                          sourceId: s.id,
                        })
                      }
                    >
                      Google Split
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm btn-danger-outline btn-nowrap"
                    onClick={() => onDeleteSpend(s.id)}
                    aria-label="Delete spend"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
            {hasMoreSpends && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setVisibleCount((c) => c + 20)}
              >
                Show more ({filteredSpends.length - visibleCount} remaining)
              </button>
            )}
          </>
        )}
      </section>
    </>
  );
}
