import { useState } from 'react';
import { Card, ConfirmDialog, EmptyState, FormField, Icon, PageHeader } from '../components/ui';
import {
  addDaysIso,
  formatDate,
  formatMoney,
  parseMajorToMinor,
  todayIso,
} from '../domain/finance';
import type {
  DateFormatOption,
  PaydayCycle,
  SpendBucket,
  SpendEntry,
  UserSettings,
} from '../types/models';

const QUICK_CATEGORIES: { label: string; bucket: SpendBucket }[] = [
  { label: 'Food', bucket: 'Wants' },
  { label: 'Groceries', bucket: 'Needs' },
  { label: 'Transport', bucket: 'Needs' },
  { label: 'Shopping', bucket: 'Wants' },
  { label: 'Health', bucket: 'Needs' },
  { label: 'Fun', bucket: 'Wants' },
  { label: 'Split', bucket: 'Wants' },
  { label: 'Other', bucket: 'Wants' },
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
    spendDate: string;
  }) => void;
  onLogNoSpend: (spendDate: string) => void;
  onDeleteSpend: (id: string) => void;
  onOpenPaydayWizard: () => void;
}

function formatDayHeading(
  isoDate: string,
  today: string,
  yesterday: string,
  dateFormat: DateFormatOption,
): { label: string; formatted: string } {
  const formatted = formatDate(isoDate, dateFormat);
  if (isoDate === today) return { label: 'Today', formatted };
  if (isoDate === yesterday) return { label: 'Yesterday', formatted };
  const [y, m, d] = isoDate.split('-').map(Number);
  const weekday = new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short' });
  return { label: weekday, formatted };
}

export function SpendLogScreen({
  settings,
  activeCycle,
  spends,
  onAddSpend,
  onLogNoSpend,
  onDeleteSpend,
  onOpenPaydayWizard,
}: Props) {
  const today = todayIso();
  const yesterday = addDaysIso(today, -1);

  const [selectedCat, setSelectedCat] = useState(QUICK_CATEGORIES[0]);
  const [spendDate, setSpendDate] = useState(today);
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [amountError, setAmountError] = useState('');
  const [dateError, setDateError] = useState('');
  const [pendingDelete, setPendingDelete] = useState<SpendEntry | null>(null);

  const isPaydayBlocked =
    activeCycle !== null && !activeCycle.wizardCompleted && !activeCycle.wizardSkipped;

  const selectDate = (nextDate: string) => {
    if (!nextDate) return;
    if (nextDate > today) {
      setDateError('Please select today or a past date.');
      return;
    }
    setSpendDate(nextDate);
    setDateError('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!spendDate || spendDate > today) {
      setDateError('Please select today or a past date.');
      return;
    }
    const amountMinor = parseMajorToMinor(amountText);
    if (amountMinor <= 0) {
      setAmountError('Enter an amount greater than 0.');
      return;
    }
    setAmountError('');
    setDateError('');
    onAddSpend({
      amountMinor,
      bucket: selectedCat.bucket,
      category: selectedCat.label,
      note: note.trim() || null,
      spendDate,
    });
    setAmountText('');
    setNote('');
  };

  const handleNoSpend = () => {
    if (!spendDate || spendDate > today) {
      setDateError('Please select today or a past date.');
      return;
    }
    setAmountError('');
    setDateError('');
    onLogNoSpend(spendDate);
  };

  const daySpends = spends
    .filter((s) => s.spendDate === spendDate)
    .sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc));

  const dayTotalMinor = daySpends.reduce(
    (sum, s) => sum + (s.isNoSpend ? 0 : s.amountMinor),
    0,
  );
  const onlyNoSpend = daySpends.length > 0 && daySpends.every((s) => s.isNoSpend);
  const { label: dayLabel, formatted: dayFormatted } = formatDayHeading(
    spendDate,
    today,
    yesterday,
    settings.dateFormat,
  );

  return (
    <>
      <PageHeader
        title="Log Spend"
        subtitle="Record daily expenses or mark a no-spend day."
      />

      <div className="page-grid-2">
        {isPaydayBlocked ? (
          <Card title="Finish your 5-minute Payday Plan first">
            <p className="muted" style={{ margin: 0 }}>
              Spend logging is paused on payday until you confirm or skip your plan.
            </p>
            <button type="button" className="btn btn-primary" onClick={onOpenPaydayWizard}>
              Open Payday Plan
            </button>
          </Card>
        ) : (
          <Card title="New Entry" subtitle="Choose a category and enter the amount.">
            <form className="stack" onSubmit={handleSave} noValidate>
              <div className="form-field">
                <span className="form-label">Category</span>
                <div className="chip-grid" role="group" aria-label="Category">
                  {QUICK_CATEGORIES.map((c) => (
                    <button
                      type="button"
                      key={c.label}
                      className={`chip ${selectedCat.label === c.label ? 'selected' : ''}`}
                      onClick={() => setSelectedCat(c)}
                    >
                      <span>{c.label}</span>
                      <span className="chip-sub">{c.bucket}</span>
                    </button>
                  ))}
                </div>
              </div>

              <FormField label="Date" htmlFor="spend-date-input" error={dateError}>
                <div className="spend-date-row" role="group" aria-label="Quick date">
                  <button
                    type="button"
                    className={`chip chip-sm ${spendDate === today ? 'selected' : ''}`}
                    onClick={() => selectDate(today)}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    className={`chip chip-sm ${spendDate === yesterday ? 'selected' : ''}`}
                    onClick={() => selectDate(yesterday)}
                  >
                    Yesterday
                  </button>
                  <input
                    id="spend-date-input"
                    className="input spend-date-input"
                    type="date"
                    max={today}
                    value={spendDate}
                    onChange={(e) => selectDate(e.target.value)}
                  />
                </div>
              </FormField>

              <FormField
                label={`Amount (${settings.currencySymbol})`}
                required
                htmlFor="spend-amount"
                error={amountError}
              >
                <input
                  id="spend-amount"
                  className={`input ${amountError ? 'input-error' : ''}`}
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={amountText}
                  onChange={(e) => {
                    setAmountText(e.target.value);
                    if (amountError) setAmountError('');
                  }}
                />
              </FormField>

              <FormField label="Note (optional)" htmlFor="spend-note">
                <input
                  id="spend-note"
                  className="input"
                  type="text"
                  placeholder="e.g. Lunch with team"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </FormField>

              <div className="stack-sm">
                <button type="submit" className="btn btn-primary btn-full">
                  Save {selectedCat.label} Spend
                  {spendDate !== today ? ` (${dayFormatted})` : ''}
                </button>
                <button type="button" className="btn btn-full" onClick={handleNoSpend}>
                  Mark No Spend Day
                  {spendDate !== today ? ` (${dayFormatted})` : ''}
                </button>
              </div>
            </form>
          </Card>
        )}

        <Card
          title="Daily Spend History"
          action={
            <strong className="tabular-nums" style={{ fontSize: 17 }}>
              {onlyNoSpend ? 'No spend' : formatMoney(dayTotalMinor, settings.currencySymbol)}
            </strong>
          }
        >
          <div className="day-nav-row" role="group" aria-label="Select day to view">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => selectDate(addDaysIso(spendDate, -1))}
              aria-label="Previous day"
            >
              &lsaquo; Prev
            </button>
            <input
              className="input spend-date-input"
              type="date"
              max={today}
              value={spendDate}
              onChange={(e) => selectDate(e.target.value)}
              aria-label="Selected day"
            />
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => selectDate(addDaysIso(spendDate, 1))}
              disabled={spendDate >= today}
              aria-label="Next day"
            >
              Next &rsaquo;
            </button>
          </div>

          <div className="day-group-header">
            <div className="day-group-title">
              <strong>{dayLabel}</strong>
              <span className="muted">{dayFormatted}</span>
            </div>
            <span className="muted">
              {daySpends.length} {daySpends.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          {daySpends.length === 0 ? (
            <EmptyState
              title="No spends logged"
              description={`Nothing recorded for ${
                dayLabel === 'Today' || dayLabel === 'Yesterday'
                  ? dayLabel.toLowerCase()
                  : dayFormatted
              }.`}
            />
          ) : (
            <div className="list">
              {daySpends.map((s) => (
                <div key={s.id} className="list-item">
                  <div className="list-item-main">
                    <div className="row-wrap" style={{ justifyContent: 'flex-start' }}>
                      <strong>{s.isNoSpend ? 'No Spend Day' : s.category}</strong>
                      <span className="badge badge-neutral">{s.bucket}</span>
                    </div>
                    {s.note && <span className="muted">{s.note}</span>}
                  </div>
                  <div className="btn-group">
                    <strong className="tabular-nums">
                      {s.isNoSpend
                        ? formatMoney(0, settings.currencySymbol)
                        : formatMoney(s.amountMinor, settings.currencySymbol)}
                    </strong>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger btn-icon"
                      onClick={() => setPendingDelete(s)}
                      aria-label={`Delete ${s.isNoSpend ? 'No Spend Day' : s.category} entry`}
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete spend entry?"
        message={
          pendingDelete
            ? `This will remove the ${pendingDelete.isNoSpend ? 'No Spend Day' : pendingDelete.category} entry (${formatMoney(pendingDelete.amountMinor, settings.currencySymbol)}) from your history.`
            : ''
        }
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) onDeleteSpend(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </>
  );
}
