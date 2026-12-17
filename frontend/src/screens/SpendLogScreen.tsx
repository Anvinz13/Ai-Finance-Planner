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
  const hasActiveFilters = bucketFilter !== 'All' || normalizedQuery.length > 0;

  return (
    <div className="workbench-split">
      {isPaydayBlocked ? (
        <section className="card">
          <h2 className="h3">Finish your 5-minute Payday Plan first</h2>
          <p className="muted" style={{ margin: 0 }}>
            Spend logging is paused on payday until you confirm or skip your plan.
          </p>
          <button type="button" className="btn btn-primary" onClick={onOpenPaydayWizard}>
            Open Payday Plan
          </button>
        </section>
      ) : (
        <form className="card" onSubmit={handleSave} noValidate>
          <div className="row">
            <h2 className="h3">Quick Spend Log</h2>
            {isPetrol && (
              <button type="button" className="btn" onClick={onOpenPetrolScreen}>
                Full Petrol Tracker
              </button>
            )}
          </div>

          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="field-label" style={{ marginBottom: 8 }}>
              Category (assigns to Needs or Wants)
            </legend>
            <div className="chip-grid" role="group" aria-label="Spend category">
              {QUICK_CATEGORIES.map((c) => (
                <button
                  type="button"
                  key={c.label}
                  className={`chip ${selectedCat.label === c.label ? 'selected' : ''}`}
                  aria-pressed={selectedCat.label === c.label}
                  onClick={() => setSelectedCat(c)}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="spend-amount" className="field-label">
              Amount (required)
            </label>
            <div className={`input-unit-group ${error ? 'is-invalid' : ''}`}>
              <span className="input-unit-slot" aria-hidden="true">
                {settings.currencySymbol}
              </span>
              <input
                id="spend-amount"
                className="input tabular-nums"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                required
                aria-invalid={error ? 'true' : undefined}
                aria-describedby={error ? 'spend-form-error' : undefined}
                placeholder="0.00"
                value={amountText}
                onChange={(e) => {
                  setAmountText(e.target.value);
                  if (error) setError('');
                }}
              />
            </div>
          </div>

          {isPetrol && (
            <div className="form-row-2">
              <div className="field">
                <label htmlFor="spend-petrol-liters" className="field-label">
                  Liters (optional)
                </label>
                <input
                  id="spend-petrol-liters"
                  className="input tabular-nums"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  placeholder="e.g. 5.0"
                  value={petrolLitersText}
                  onChange={(e) => setPetrolLitersText(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="spend-petrol-odo" className="field-label">
                  Odometer km (optional)
                </label>
                <input
                  id="spend-petrol-odo"
                  className="input tabular-nums"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  placeholder="e.g. 24510"
                  value={petrolOdoText}
                  onChange={(e) => setPetrolOdoText(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="field">
            <label htmlFor="spend-note" className="field-label">
              Note (optional)
            </label>
            <input
              id="spend-note"
              className="input"
              type="text"
              placeholder="e.g. Lunch with team"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {error && (
            <div id="spend-form-error" className="banner banner-bad" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-block-mobile">
            Save {selectedCat.label} Spend
          </button>
        </form>
      )}

      <section className="card" aria-labelledby="recent-spends-heading">
        <div className="row">
          <div>
            <h2 id="recent-spends-heading" className="h3">
              Recent Spends
            </h2>
            <div className="muted tabular-nums">
              {filteredSpends.length} {filteredSpends.length === 1 ? 'entry' : 'entries'}
              {todayIso() === recentSpends[0]?.spendDate ? ' · Today' : ''}
            </div>
          </div>
        </div>

        {spends.length > 0 && (
          <div className="filter-bar">
            <div className="field" style={{ flex: '1 1 220px' }}>
              <label htmlFor="spend-search" className="field-label">
                Search spends
              </label>
              <input
                id="spend-search"
                className="input"
                type="search"
                placeholder="Category, note, or YYYY-MM-DD"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(20);
                }}
              />
            </div>

            <div className="segmented" role="group" aria-label="Filter by budget bucket">
              {(['All', 'Needs', 'Wants'] as const).map((bucket) => (
                <button
                  key={bucket}
                  type="button"
                  className={`segmented-btn ${bucketFilter === bucket ? 'active' : ''}`}
                  aria-pressed={bucketFilter === bucket}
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

        {recentSpends.length === 0 ? (
          <div className="subcard">
            <p className="muted" style={{ margin: 0 }}>
              {spends.length === 0
                ? 'No spends logged yet. Add your first expense using the form.'
                : 'No spends match your current search or bucket filter.'}
            </p>
            {hasActiveFilters && (
              <div>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setSearchQuery('');
                    setBucketFilter('All');
                    setVisibleCount(20);
                  }}
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="stack-tight">
            {recentSpends.map((s) => (
              <div key={s.id} className="list-item list-item-row">
                <div className="list-item-main">
                  <div className="btn-group" style={{ gap: 8 }}>
                    <strong>{s.isNoSpend ? 'No Spend Day' : s.category}</strong>
                    {!s.isNoSpend && (
                      <span className="badge">{s.bucket}</span>
                    )}
                  </div>
                  <div className="muted tabular-nums">
                    {formatDate(s.spendDate, settings.dateFormat)}
                    {s.note ? ` · ${s.note}` : ''}
                  </div>
                </div>
                <div className="list-item-actions">
                  <strong className="tabular-nums">
                    {s.isNoSpend ? '₹0' : formatMoney(s.amountMinor, settings.currencySymbol)}
                  </strong>
                  {!s.isNoSpend && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() =>
                        onSplitSpend({
                          title: s.note ? `${s.category}: ${s.note}` : s.category,
                          totalAmountMinor: s.amountMinor,
                          sourceType: 'Spend',
                          sourceId: s.id,
                        })
                      }
                    >
                      Split
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-danger-outline"
                    aria-label={`Delete ${s.isNoSpend ? 'No Spend Day' : s.category}`}
                    onClick={() => onDeleteSpend(s.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}

            {hasMoreSpends && (
              <button
                type="button"
                className="btn"
                onClick={() => setVisibleCount((prev) => prev + 20)}
              >
                Show more ({filteredSpends.length - visibleCount} remaining)
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
