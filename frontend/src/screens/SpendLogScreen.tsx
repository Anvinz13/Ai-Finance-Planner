import { useState } from 'react';
import { CloseIcon } from '../components/Icons';
import {
  addDaysIso,
  formatDate,
  formatMoney,
  parseMajorToMinor,
  todayIso,
} from '../domain/finance';
import type {
  PaydayCycle,
  SpendBucket,
  SpendEntry,
  SpendTemplate,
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
  spendTemplates: SpendTemplate[];
  onAddSpend: (entry: {
    amountMinor: number;
    bucket: SpendBucket;
    category: string;
    note: string | null;
    spendDate?: string;
    petrolLiters?: number | null;
    petrolOdometerKm?: number | null;
  }) => void;
  onDeleteSpend: (id: string) => void;
  onUseTemplate: (template: SpendTemplate) => void;
  onSaveTemplate: (template: {
    name: string;
    amountMinor: number;
    bucket: SpendBucket;
    category: string;
    note: string | null;
  }) => void;
  onDeleteTemplate: (id: string) => void;
  onOpenPaydayWizard: () => void;
  onOpenPetrolScreen: () => void;
}

export function SpendLogScreen({
  settings,
  activeCycle,
  spends,
  spendTemplates,
  onAddSpend,
  onDeleteSpend,
  onUseTemplate,
  onSaveTemplate,
  onDeleteTemplate,
  onOpenPaydayWizard,
  onOpenPetrolScreen,
}: Props) {
  const [selectedCat, setSelectedCat] = useState(QUICK_CATEGORIES[0]);
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [petrolLitersText, setPetrolLitersText] = useState('');
  const [petrolOdoText, setPetrolOdoText] = useState('');
  const [error, setError] = useState('');
  const [showTemplateForm, setShowTemplateForm] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplError, setTplError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [bucketFilter, setBucketFilter] = useState<'All' | SpendBucket>('All');
  const [datePreset, setDatePreset] = useState<'today' | 'yesterday' | 'custom'>('today');
  const [customDate, setCustomDate] = useState(() => todayIso());
  const [logDatePreset, setLogDatePreset] = useState<'today' | 'yesterday' | 'custom'>('today');
  const [customLogDate, setCustomLogDate] = useState(() => todayIso());
  const [visibleCount, setVisibleCount] = useState(20);

  const today = todayIso();
  const yesterday = addDaysIso(today, -1);
  const resolvedLogDate =
    logDatePreset === 'today' ? today : logDatePreset === 'yesterday' ? yesterday : customLogDate;
  const activeDate =
    datePreset === 'today' ? today : datePreset === 'yesterday' ? yesterday : customDate;
  const activeDateLabel =
    datePreset === 'today'
      ? 'Today'
      : datePreset === 'yesterday'
        ? 'Yesterday'
        : formatDate(activeDate, settings.dateFormat);

  const isPaydayBlocked =
    activeCycle !== null && !activeCycle.wizardCompleted && !activeCycle.wizardSkipped;

  const isPetrol = selectedCat.label === 'Petrol';
  const sortedTemplates = [...spendTemplates].sort(
    (a, b) => b.usageCount - a.usageCount || a.name.localeCompare(b.name),
  );

  const handleSaveNewTemplate = () => {
    const amountMinor = parseMajorToMinor(amountText);
    const resolvedName = tplName.trim() || note.trim() || selectedCat.label;
    if (amountMinor <= 0) {
      setTplError('Enter an amount above 0 in the form first.');
      return;
    }
    setTplError('');
    onSaveTemplate({
      name: resolvedName,
      amountMinor,
      bucket: selectedCat.bucket,
      category: selectedCat.label,
      note: note.trim() || null,
    });
    setTplName('');
    setShowTemplateForm(false);
  };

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

    if (!resolvedLogDate || resolvedLogDate > today) {
      setError('Select a spend date on or before today.');
      return;
    }

    setError('');
    onAddSpend({
      amountMinor,
      bucket: selectedCat.bucket,
      category: selectedCat.label,
      note: note.trim() || null,
      spendDate: resolvedLogDate,
      petrolLiters: isPetrol && liters !== null ? Math.round(liters * 100) / 100 : null,
      petrolOdometerKm: isPetrol && odometerKm !== null ? Math.round(odometerKm * 10) / 10 : null,
    });
    setAmountText('');
    setNote('');
    setPetrolLitersText('');
    setPetrolOdoText('');
  };

  const sortedSpends = [...spends].sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc));
  const dateSpends = sortedSpends.filter((s) => s.spendDate === activeDate);
  const dayTotalMinor = dateSpends.reduce(
    (sum, s) => sum + (s.isNoSpend ? 0 : s.amountMinor),
    0,
  );
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredSpends = dateSpends.filter((s) => {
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

          <div className="field">
            <span className="field-label">Date</span>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <div className="segmented" role="group" aria-label="Spend log date">
                <button
                  type="button"
                  className={`segmented-btn ${logDatePreset === 'today' ? 'active' : ''}`}
                  aria-pressed={logDatePreset === 'today'}
                  onClick={() => setLogDatePreset('today')}
                >
                  Today
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${logDatePreset === 'yesterday' ? 'active' : ''}`}
                  aria-pressed={logDatePreset === 'yesterday'}
                  onClick={() => setLogDatePreset('yesterday')}
                >
                  Yesterday
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${logDatePreset === 'custom' ? 'active' : ''}`}
                  aria-pressed={logDatePreset === 'custom'}
                  onClick={() => setLogDatePreset('custom')}
                >
                  Select date
                </button>
              </div>
              {logDatePreset === 'custom' && (
                <div style={{ flex: '0 1 180px' }}>
                  <label htmlFor="spend-log-date" className="skip-link">
                    Select spend date
                  </label>
                  <input
                    id="spend-log-date"
                    className="input tabular-nums"
                    type="date"
                    max={today}
                    value={customLogDate}
                    onChange={(e) => {
                      if (e.target.value) {
                        setCustomLogDate(e.target.value);
                      }
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          {error && (
            <div id="spend-form-error" className="banner banner-bad" role="alert">
              {error}
            </div>
          )}

          <div className="btn-group">
            <button type="submit" className="btn btn-primary btn-block-mobile">
              Save {selectedCat.label} Spend
            </button>
            <button
              type="button"
              className="btn btn-block-mobile"
              onClick={() => {
                setTplError('');
                setShowTemplateForm((v) => !v);
              }}
            >
              {showTemplateForm ? 'Cancel Template' : 'Save as 1-Tap Template'}
            </button>
          </div>

          {showTemplateForm && (
            <div className="subcard stack-tight">
              <div className="field">
                <label htmlFor="tpl-name" className="field-label">
                  Template Name (uses current category &amp; amount)
                </label>
                <input
                  id="tpl-name"
                  className="input"
                  type="text"
                  placeholder={`e.g. Morning ${selectedCat.label}`}
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                />
              </div>
              {tplError && <div className="error-text">{tplError}</div>}
              <div>
                <button type="button" className="btn btn-sm btn-primary" onClick={handleSaveNewTemplate}>
                  Create Quick-Add Template
                </button>
              </div>
            </div>
          )}

          {sortedTemplates.length > 0 && (
            <div className="stack-tight" style={{ marginTop: '0.5rem' }}>
              <div className="field-label">1-Tap Quick-Add Templates</div>
              <div className="chip-grid">
                {sortedTemplates.map((tpl) => (
                  <div key={tpl.id} className="btn-group" style={{ gap: '0.25rem' }}>
                    <button
                      type="button"
                      className="chip"
                      onClick={() => onUseTemplate(tpl)}
                    >
                      + {tpl.name} · {formatMoney(tpl.amountMinor, settings.currencySymbol)}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost-danger"
                      aria-label={`Delete ${tpl.name} template`}
                      onClick={() => onDeleteTemplate(tpl.id)}
                    >
                      <CloseIcon width={12} height={12} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </form>
      )}

      <section className="card" aria-labelledby="recent-spends-heading">
        <div className="row">
          <div>
            <h2 id="recent-spends-heading" className="h3">
              {datePreset === 'today'
                ? "Today's Spends"
                : datePreset === 'yesterday'
                  ? "Yesterday's Spends"
                  : `Spends on ${activeDateLabel}`}
            </h2>
            <div className="muted tabular-nums">
              {filteredSpends.length} {filteredSpends.length === 1 ? 'entry' : 'entries'} ·{' '}
              {activeDateLabel} · {formatMoney(dayTotalMinor, settings.currencySymbol)} spent
            </div>
          </div>
        </div>

        <div className="row" style={{ gap: 12 }}>
          <div className="segmented" role="group" aria-label="Select spend log date">
            <button
              type="button"
              className={`segmented-btn ${datePreset === 'today' ? 'active' : ''}`}
              aria-pressed={datePreset === 'today'}
              onClick={() => {
                setDatePreset('today');
                setVisibleCount(20);
              }}
            >
              Today
            </button>
            <button
              type="button"
              className={`segmented-btn ${datePreset === 'yesterday' ? 'active' : ''}`}
              aria-pressed={datePreset === 'yesterday'}
              onClick={() => {
                setDatePreset('yesterday');
                setVisibleCount(20);
              }}
            >
              Yesterday
            </button>
            <button
              type="button"
              className={`segmented-btn ${datePreset === 'custom' ? 'active' : ''}`}
              aria-pressed={datePreset === 'custom'}
              onClick={() => {
                setDatePreset('custom');
                setVisibleCount(20);
              }}
            >
              Select date
            </button>
          </div>

          {datePreset === 'custom' && (
            <div className="field" style={{ flex: '0 1 190px' }}>
              <label htmlFor="spend-date-filter" className="skip-link">
                Select date
              </label>
              <input
                id="spend-date-filter"
                className="input tabular-nums"
                type="date"
                max={today}
                value={customDate}
                onChange={(e) => {
                  if (e.target.value) {
                    setCustomDate(e.target.value);
                    setVisibleCount(20);
                  }
                }}
              />
            </div>
          )}
        </div>

        {dateSpends.length > 0 && (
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

        {hasActiveFilters && (
          <div className="filter-chips" aria-label="Active filters">
            {bucketFilter !== 'All' && (
              <button
                type="button"
                className="filter-chip-btn"
                onClick={() => {
                  setBucketFilter('All');
                  setVisibleCount(20);
                }}
              >
                <span>Bucket: {bucketFilter}</span>
                <CloseIcon size={14} />
              </button>
            )}
            {normalizedQuery.length > 0 && (
              <button
                type="button"
                className="filter-chip-btn"
                onClick={() => {
                  setSearchQuery('');
                  setVisibleCount(20);
                }}
              >
                <span>Search: &ldquo;{searchQuery.trim()}&rdquo;</span>
                <CloseIcon size={14} />
              </button>
            )}
          </div>
        )}

        {recentSpends.length === 0 ? (
          <div className="empty-state">
            <p className="muted" style={{ margin: 0 }}>
              {dateSpends.length === 0
                ? `No spends logged for ${activeDateLabel}.`
                : 'No spends match your current search or bucket filter.'}
            </p>
            {hasActiveFilters && (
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
