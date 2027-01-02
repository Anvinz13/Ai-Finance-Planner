import { useState } from 'react';
import { CheckIcon, TrashIcon } from '../components/Icons';
import { SegmentedPills } from '../components/ui';
import {
  daysBetweenIso,
  formatBillRepeat,
  formatDate,
  formatMoney,
  getDueBillAlerts,
  getNextMonthKey,
  getPreviousMonthKey,
  parseMajorToMinor,
  todayIso,
} from '../domain/finance';
import type {
  Bill,
  BillCategory,
  BillRepeat,
  SpendEntry,
  UserSettings,
} from '../types/models';

interface Props {
  mode?: 'bills' | 'needs';
  settings: UserSettings;
  bills: Bill[];
  spends: SpendEntry[];
  paydayDraftStep: number | null;
  onResumePayday: () => void;
  onAddBill: (bill: {
    kind: 'Bill' | 'Need';
    name: string;
    category: BillCategory;
    amountMinor: number;
    dueDate: string;
    repeat: BillRepeat;
  }) => void;
  onUpdateBill: (
    id: string,
    updates: {
      name: string;
      category: BillCategory;
      amountMinor: number;
      dueDate: string;
      repeat: BillRepeat;
    },
  ) => void;
  onMarkPaid: (bill: Bill) => void;
  onDeleteBill: (id: string) => void;
}

const BILL_CATEGORIES: { value: BillCategory; label: string }[] = [
  { value: 'Rent', label: 'Rent' },
  { value: 'EMI', label: 'EMI' },
  { value: 'Recharge', label: 'Recharge' },
  { value: 'Money Borrowed', label: 'Money Borrowed (I owe)' },
  { value: 'Google Split', label: 'Google Split (I owe)' },
  { value: 'Other', label: 'Other' },
];

const NEED_CATEGORIES: { value: BillCategory; label: string }[] = [
  { value: 'Groceries', label: 'Groceries' },
  { value: 'Household', label: 'Household' },
  { value: 'Health', label: 'Health' },
  { value: 'Transport', label: 'Transport' },
  { value: 'Personal Care', label: 'Personal Care' },
  { value: 'Utilities', label: 'Utilities' },
  { value: 'Other', label: 'Other' },
];

function formatMonthLabel(isoDate: string): string {
  const [y, m] = isoDate.split('-').map(Number);
  if (!y || !m) return isoDate;
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, {
    month: 'short',
    year: 'numeric',
  });
}

export function BillsScreen({
  mode = 'bills',
  settings,
  bills,
  spends,
  paydayDraftStep,
  onResumePayday,
  onAddBill,
  onUpdateBill,
  onMarkPaid,
  onDeleteBill,
}: Props) {
  const isNeeds = mode === 'needs';
  const categoryOptions = isNeeds ? NEED_CATEGORIES : BILL_CATEGORIES;
  const [name, setName] = useState('');
  const [category, setCategory] = useState<BillCategory>(isNeeds ? 'Groceries' : 'Rent');
  const [amountText, setAmountText] = useState('');
  const [dueDate, setDueDate] = useState(todayIso());
  const [needMonth, setNeedMonth] = useState(() => todayIso().slice(0, 7));
  const [repeat, setRepeat] = useState<string>('Monthly');
  const [customEvery, setCustomEvery] = useState('28');
  const [customUnit, setCustomUnit] = useState<'days' | 'weeks' | 'months' | 'years'>('days');
  const [showScheduled, setShowScheduled] = useState(false);
  const [layoutMode, setLayoutMode] = useState<'cards' | 'category' | 'table'>('cards');
  const [billView, setBillView] = useState<
    'active' | 'nextMonth' | 'thisMonth' | 'lastMonth' | 'customMonth'
  >('active');
  const [selectedMonth, setSelectedMonth] = useState(() => todayIso().slice(0, 7));
  const [editingBillId, setEditingBillId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const today = todayIso();
  const thisMonthKey = today.slice(0, 7);
  const lastMonthKey = getPreviousMonthKey(today);
  const nextMonthKey = getNextMonthKey(today);
  const activePaidMonthKey =
    billView === 'thisMonth'
      ? thisMonthKey
      : billView === 'lastMonth'
        ? lastMonthKey
        : selectedMonth;
  const isFutureView =
    billView === 'nextMonth' || (billView === 'customMonth' && selectedMonth > thisMonthKey);
  const targetFutureMonthKey = billView === 'nextMonth' ? nextMonthKey : selectedMonth;
  const { dueToday, dueSoon } = getDueBillAlerts(bills, today);

  const resetForm = () => {
    setEditingBillId(null);
    setName('');
    setCategory(isNeeds ? 'Groceries' : 'Rent');
    setAmountText('');
    setDueDate(todayIso());
    setNeedMonth(todayIso().slice(0, 7));
    setRepeat('Monthly');
    setCustomEvery('28');
    setCustomUnit('days');
    setError('');
  };

  const handleStartEdit = (b: Bill) => {
    setEditingBillId(b.id);
    setName(b.name);
    setCategory(b.category);
    setAmountText(String(b.amountMinor / 100));
    if (isNeeds) {
      setNeedMonth(b.dueDate.slice(0, 7));
    } else {
      setDueDate(b.dueDate);
    }
    const customMatch = /^Every (\d+) (day|days|week|weeks|month|months|year|years)$/i.exec(
      b.repeat,
    );
    if (customMatch) {
      setRepeat('__custom__');
      setCustomEvery(customMatch[1]);
      const unitRaw = customMatch[2].toLowerCase();
      const pluralUnit = (unitRaw.endsWith('s') ? unitRaw : `${unitRaw}s`) as
        | 'days'
        | 'weeks'
        | 'months'
        | 'years';
      setCustomUnit(pluralUnit);
    } else {
      setRepeat(b.repeat);
    }
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amountMinor = parseMajorToMinor(amountText);
    if (!name.trim() || amountMinor <= 0) {
      setError(`Enter a ${isNeeds ? 'need' : 'bill'} name and amount greater than 0.`);
      return;
    }

    let resolvedRepeat: BillRepeat = repeat;
    if (repeat === '__custom__') {
      const n = Number.parseInt(customEvery, 10);
      if (Number.isNaN(n) || n < 1) {
        setError('Custom repeat interval must be 1 or greater.');
        return;
      }
      const unitLabel = n === 1 ? customUnit.replace(/s$/, '') : customUnit;
      resolvedRepeat = `Every ${n} ${unitLabel}`;
    }

    const nextDueDate = isNeeds ? `${needMonth}-01` : dueDate;
    setError('');
    if (editingBillId) {
      onUpdateBill(editingBillId, {
        name: name.trim(),
        category,
        amountMinor,
        dueDate: nextDueDate,
        repeat: resolvedRepeat,
      });
      resetForm();
      return;
    }

    onAddBill({
      kind: isNeeds ? 'Need' : 'Bill',
      name: name.trim(),
      category,
      amountMinor,
      dueDate: nextDueDate,
      repeat: resolvedRepeat,
    });
    setName('');
    setAmountText('');
  };

  const sorted = [...bills]
    .filter((b) => !b.isPaid)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  // Paid recurring bills stay hidden until 3 days before their next due date;
  // recurring needs stay hidden until their next scheduled month arrives.
  const isWaitingNextCycle = (b: Bill) =>
    b.repeat !== 'None' &&
    b.paidDate !== null &&
    (isNeeds ? b.dueDate.slice(0, 7) > thisMonthKey : daysBetweenIso(today, b.dueDate) > 3);

  const activeBills = sorted.filter((b) => !isWaitingNextCycle(b));
  const activeTotalMinor = activeBills.reduce((sum, b) => sum + b.amountMinor, 0);
  const scheduledRecurring = sorted.filter(isWaitingNextCycle);
  const futurePlannedItems = isFutureView
    ? sorted.filter((b) => b.dueDate.slice(0, 7) === targetFutureMonthKey)
    : [];
  const futurePlannedTotalMinor = futurePlannedItems.reduce((sum, b) => sum + b.amountMinor, 0);

  // Build paid bills list for the chosen month from both Bill records and logged "Bill: ..." spends
  const paidBillsForMonth = (() => {
    if (billView === 'active' || isFutureView) return [];
    const items: {
      id: string;
      name: string;
      category: string;
      amountMinor: number;
      paidDate: string;
    }[] = [];
    const seenKeys = new Set<string>();

    const notePrefix = isNeeds ? 'Need: ' : 'Bill: ';
    for (const s of spends) {
      if (s.isNoSpend || !s.spendDate.startsWith(activePaidMonthKey)) continue;
      if (!s.note || !s.note.startsWith(notePrefix)) continue;
      const billName = s.note.slice(notePrefix.length).trim();
      const key = `${billName.toLowerCase()}|${s.spendDate}|${s.amountMinor}`;
      seenKeys.add(key);
      items.push({
        id: `spend-${s.id}`,
        name: billName,
        category: s.category,
        amountMinor: s.amountMinor,
        paidDate: s.spendDate,
      });
    }

    for (const b of bills) {
      if (!b.paidDate || !b.paidDate.startsWith(activePaidMonthKey)) continue;
      const key = `${b.name.toLowerCase()}|${b.paidDate}|${b.amountMinor}`;
      if (seenKeys.has(key)) continue;
      items.push({
        id: `bill-${b.id}`,
        name: b.name,
        category: b.category,
        amountMinor: b.amountMinor,
        paidDate: b.paidDate,
      });
    }

    return items.sort((a, b) => b.paidDate.localeCompare(a.paidDate));
  })();

  const paidMonthTotalMinor = paidBillsForMonth.reduce((sum, item) => sum + item.amountMinor, 0);

  return (
    <div className="stack-lg">
      {!isNeeds && paydayDraftStep !== null && (
        <div className="banner banner-info" role="region" aria-label="Payday Plan progress">
          <span>
            Payday Plan in progress (Step {paydayDraftStep} of 5). Add or edit bills, then continue.
          </span>
          <button
            type="button"
            className="btn btn-primary btn-nowrap"
            onClick={onResumePayday}
          >
            Resume Payday Plan
          </button>
        </div>
      )}

      {!isNeeds && (dueToday.length > 0 || dueSoon.length > 0) && (
        <div className="banner banner-warn" role="status">
          <span>
            {[
              dueToday.length > 0 ? `Due today: ${dueToday.map((b) => b.name).join(', ')}` : '',
              dueSoon.length > 0 ? `Due in 3 days: ${dueSoon.map((b) => b.name).join(', ')}` : '',
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </div>
      )}

      <div className="mobile-list-first">
        <form className="card" onSubmit={handleSubmit} noValidate>
          <h2 className="h3">
            {editingBillId
              ? isNeeds
                ? 'Edit Need'
                : 'Edit Bill'
              : isNeeds
                ? 'Add Need'
                : 'Add Bill'}
          </h2>

          <div className="field">
            <label htmlFor="bill-name" className="field-label">
              {isNeeds ? 'Need name (required)' : 'Bill name (required)'}
            </label>
            <input
              id="bill-name"
              className="input"
              required
              aria-invalid={error && !name.trim() ? 'true' : undefined}
              aria-describedby={error ? 'bill-form-error' : undefined}
              placeholder={isNeeds ? 'e.g. Monthly Groceries' : 'e.g. Home Rent'}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
            />
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="bill-category" className="field-label">
                Category
              </label>
              <select
                id="bill-category"
                className="input"
                value={category}
                onChange={(e) => setCategory(e.target.value as BillCategory)}
              >
                {categoryOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                {!categoryOptions.some((opt) => opt.value === category) && (
                  <option value={category}>{category}</option>
                )}
              </select>
            </div>
            <div className="field">
              <label htmlFor="bill-repeat" className="field-label">
                Repeat
              </label>
              <select
                id="bill-repeat"
                className="input"
                value={repeat}
                onChange={(e) => setRepeat(e.target.value)}
              >
                <option value="Monthly">Monthly</option>
                <option value="Weekly">Weekly</option>
                <option value="None">One-time</option>
                <option value="__custom__">Custom...</option>
              </select>
            </div>
          </div>

          {repeat === '__custom__' && (
            <div className="form-row-2">
              <div className="field">
                <label htmlFor="bill-custom-every" className="field-label">
                  Repeat every
                </label>
                <input
                  id="bill-custom-every"
                  className="input tabular-nums"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  value={customEvery}
                  onChange={(e) => {
                    setCustomEvery(e.target.value);
                    if (error) setError('');
                  }}
                />
              </div>
              <div className="field">
                <label htmlFor="bill-custom-unit" className="field-label">
                  Unit
                </label>
                <select
                  id="bill-custom-unit"
                  className="input"
                  value={customUnit}
                  onChange={(e) =>
                    setCustomUnit(e.target.value as 'days' | 'weeks' | 'months' | 'years')
                  }
                >
                  <option value="days">Days</option>
                  <option value="weeks">Weeks</option>
                  <option value="months">Months</option>
                  <option value="years">Years</option>
                </select>
              </div>
            </div>
          )}

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="bill-amount" className="field-label">
                Amount (required)
              </label>
              <div className={`input-unit-group ${error && parseMajorToMinor(amountText) <= 0 ? 'is-invalid' : ''}`}>
                <span className="input-unit-slot" aria-hidden="true">
                  {settings.currencySymbol}
                </span>
                <input
                  id="bill-amount"
                  className="input tabular-nums"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  required
                  aria-invalid={error && parseMajorToMinor(amountText) <= 0 ? 'true' : undefined}
                  aria-describedby={error ? 'bill-form-error' : undefined}
                  placeholder="12000"
                  value={amountText}
                  onChange={(e) => {
                    setAmountText(e.target.value);
                    if (error) setError('');
                  }}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="bill-due-date" className="field-label">
                {isNeeds ? 'Month' : 'Due date'}
              </label>
              {isNeeds ? (
                <input
                  id="bill-due-date"
                  className="input tabular-nums"
                  type="month"
                  value={needMonth}
                  onChange={(e) => {
                    if (e.target.value) setNeedMonth(e.target.value);
                  }}
                />
              ) : (
                <input
                  id="bill-due-date"
                  className="input tabular-nums"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              )}
            </div>
          </div>

          {error && (
            <div id="bill-form-error" className="banner banner-bad" role="alert">
              {error}
            </div>
          )}

          <div className="btn-group">
            <button type="submit" className="btn btn-primary btn-block-mobile">
              {editingBillId ? 'Save Changes' : isNeeds ? 'Add Need' : 'Add Bill'}
            </button>
            {editingBillId && (
              <button
                type="button"
                className="btn btn-block-mobile"
                onClick={resetForm}
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        <section className="card">
          <div className="row">
            <div>
              <h2 className="h3">
                {billView === 'active'
                  ? isNeeds
                    ? 'Your Needs'
                    : 'Your Bills'
                  : billView === 'nextMonth'
                    ? isNeeds
                      ? 'Needs · Next Month'
                      : 'Bills · Next Month'
                    : billView === 'thisMonth'
                      ? isNeeds
                        ? 'Done Needs · This Month'
                        : 'Paid Bills · This Month'
                      : billView === 'lastMonth'
                        ? isNeeds
                          ? 'Done Needs · Last Month'
                          : 'Paid Bills · Last Month'
                        : isFutureView
                          ? isNeeds
                            ? `Needs · ${formatMonthLabel(`${selectedMonth}-01`)}`
                            : `Bills · ${formatMonthLabel(`${selectedMonth}-01`)}`
                          : isNeeds
                            ? `Done Needs · ${activePaidMonthKey}`
                            : `Paid Bills · ${activePaidMonthKey}`}
              </h2>
              <div className="muted tabular-nums">
                {billView === 'active'
                  ? `${activeBills.length} ${isNeeds ? 'active' : 'due'} · ${formatMoney(activeTotalMinor, settings.currencySymbol)} total · ${
                      isNeeds
                        ? 'Deducted from your Needs budget when marked done'
                        : 'Paid from your Needs budget first'
                    }`
                  : isFutureView
                    ? `${futurePlannedItems.length} planned · ${formatMoney(futurePlannedTotalMinor, settings.currencySymbol)} total`
                    : `${paidBillsForMonth.length} ${isNeeds ? 'done' : 'paid'} · ${formatMoney(paidMonthTotalMinor, settings.currencySymbol)} total`}
              </div>
            </div>
          </div>

          <div className="row" style={{ gap: 12 }}>
            <div className="chip-scroll-row" role="group" aria-label={isNeeds ? 'Filter needs view' : 'Filter bills view'}>
              <button
                type="button"
                className={`chip ${billView === 'active' ? 'selected' : ''}`}
                aria-pressed={billView === 'active'}
                onClick={() => setBillView('active')}
              >
                Active
              </button>
              <button
                type="button"
                className={`chip ${billView === 'nextMonth' ? 'selected' : ''}`}
                aria-pressed={billView === 'nextMonth'}
                onClick={() => setBillView('nextMonth')}
              >
                Next Month
              </button>
              <button
                type="button"
                className={`chip ${billView === 'thisMonth' ? 'selected' : ''}`}
                aria-pressed={billView === 'thisMonth'}
                onClick={() => setBillView('thisMonth')}
              >
                {isNeeds ? 'This Month Done' : 'This Month Paid'}
              </button>
              <button
                type="button"
                className={`chip ${billView === 'lastMonth' ? 'selected' : ''}`}
                aria-pressed={billView === 'lastMonth'}
                onClick={() => setBillView('lastMonth')}
              >
                {isNeeds ? 'Last Month Done' : 'Last Month Paid'}
              </button>
              <button
                type="button"
                className={`chip ${billView === 'customMonth' ? 'selected' : ''}`}
                aria-pressed={billView === 'customMonth'}
                onClick={() => setBillView('customMonth')}
              >
                Select Month
              </button>
            </div>

            {billView === 'active' && activeBills.length > 0 && (
              <SegmentedPills
                ariaLabel="Layout view"
                value={layoutMode}
                onChange={setLayoutMode}
                options={[
                  { value: 'cards', label: 'Cards' },
                  { value: 'category', label: 'By Category' },
                  { value: 'table', label: 'Table' },
                ]}
              />
            )}

            {billView === 'customMonth' && (
              <div className="field" style={{ flex: '0 1 180px' }}>
                <label htmlFor="bills-paid-month" className="skip-link">
                  Select paid month
                </label>
                <input
                  id="bills-paid-month"
                  className="input tabular-nums"
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => {
                    if (e.target.value) setSelectedMonth(e.target.value);
                  }}
                />
              </div>
            )}
          </div>

          {isFutureView ? (
            futurePlannedItems.length === 0 ? (
              <div className="empty-state">
                <p className="muted" style={{ margin: 0 }}>
                  No {isNeeds ? 'needs' : 'bills'} planned for{' '}
                  {formatMonthLabel(`${targetFutureMonthKey}-01`)}.
                </p>
              </div>
            ) : (
              <div className="stack-tight">
                {futurePlannedItems.map((b) => (
                  <div key={b.id} className="list-item list-item-row">
                    <div className="list-item-main">
                      <div className="btn-group" style={{ gap: 8 }}>
                        <strong>{b.name}</strong>
                        <span className="badge">{b.category}</span>
                        <span className="badge">Upcoming</span>
                      </div>
                      <div className="muted tabular-nums">
                        {isNeeds
                          ? `For ${formatMonthLabel(b.dueDate)}`
                          : `Due ${formatDate(b.dueDate, settings.dateFormat)}`}{' '}
                        · {formatBillRepeat(b.repeat)}
                      </div>
                    </div>
                    <div className="list-item-actions">
                      <strong className="tabular-nums">
                        {formatMoney(b.amountMinor, settings.currencySymbol)}
                      </strong>
                      <button
                        type="button"
                        className="btn btn-secondary btn-nowrap"
                        onClick={() => onMarkPaid(b)}
                      >
                        {isNeeds ? 'Mark Done' : 'Mark Paid'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-nowrap"
                        onClick={() => handleStartEdit(b)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-nowrap"
                        onClick={() => {
                          if (editingBillId === b.id) resetForm();
                          onDeleteBill(b.id);
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : billView !== 'active' ? (
            paidBillsForMonth.length === 0 ? (
              <div className="empty-state">
                <p className="muted" style={{ margin: 0 }}>
                  No {isNeeds ? 'completed needs' : 'paid bills'} recorded for {activePaidMonthKey}.
                </p>
              </div>
            ) : (
              <div className="stack-tight">
                {paidBillsForMonth.map((item) => (
                  <div key={item.id} className="list-item list-item-row">
                    <div className="list-item-main">
                      <div className="btn-group" style={{ gap: 8 }}>
                        <strong>{item.name}</strong>
                        <span className="badge">{item.category}</span>
                        <span className="badge badge-good">{isNeeds ? 'Done' : 'Paid'}</span>
                      </div>
                      <div className="muted tabular-nums">
                        {isNeeds ? 'Done' : 'Paid'} on {formatDate(item.paidDate, settings.dateFormat)}
                      </div>
                    </div>
                    <div className="list-item-actions">
                      <strong className="tabular-nums">
                        {formatMoney(item.amountMinor, settings.currencySymbol)}
                      </strong>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            <>
              {activeBills.length === 0 ? (
            <div className="empty-state">
              <p className="muted" style={{ margin: 0 }}>
                {scheduledRecurring.length > 0
                  ? isNeeds
                    ? 'All active needs are done. Recurring needs will reappear here when their next month starts.'
                    : 'All active bills are paid. Recurring bills will reappear here 3 days before their next due date.'
                  : isNeeds
                    ? 'No active needs. Add groceries, household items, or planned needs using the Add form.'
                    : 'No active bills. Add recurring rent, EMI, or utility bills using the Add form.'}
              </p>
            </div>
          ) : layoutMode === 'table' ? (
            <div className="table-frame">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{isNeeds ? 'Need' : 'Bill'}</th>
                    <th>Category</th>
                    <th>{isNeeds ? 'Month' : 'Due'}</th>
                    <th>Status</th>
                    <th className="num-col">Amount</th>
                    <th className="num-col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {activeBills.map((b) => {
                    const daysLeft = daysBetweenIso(today, b.dueDate);
                    const itemMonth = b.dueDate.slice(0, 7);
                    const statusBadge = isNeeds ? (
                      itemMonth < thisMonthKey ? (
                        <span className="badge badge-bad">Pending</span>
                      ) : itemMonth === thisMonthKey ? (
                        <span className="badge badge-warn">This Month</span>
                      ) : (
                        <span className="badge">Upcoming</span>
                      )
                    ) : daysLeft < 0 ? (
                      <span className="badge badge-bad">Overdue {Math.abs(daysLeft)}d</span>
                    ) : daysLeft === 0 ? (
                      <span className="badge badge-bad">Today</span>
                    ) : daysLeft <= 3 ? (
                      <span className="badge badge-warn">In {daysLeft}d</span>
                    ) : (
                      <span className="badge">Upcoming</span>
                    );
                    return (
                      <tr key={b.id}>
                        <td>
                          <strong>{b.name}</strong>
                          <div className="caption">{formatBillRepeat(b.repeat)}</div>
                        </td>
                        <td><span className="badge">{b.category}</span></td>
                        <td className="tabular-nums">
                          {isNeeds ? formatMonthLabel(b.dueDate) : formatDate(b.dueDate, settings.dateFormat)}
                        </td>
                        <td>{statusBadge}</td>
                        <td className="num-col">
                          <strong>{formatMoney(b.amountMinor, settings.currencySymbol)}</strong>
                        </td>
                        <td className="num-col">
                          <div className="btn-group" style={{ justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => onMarkPaid(b)}
                            >
                              {isNeeds ? 'Done' : 'Paid'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => handleStartEdit(b)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-icon-danger"
                              aria-label={`Delete ${b.name}`}
                              onClick={() => {
                                if (editingBillId === b.id) resetForm();
                                onDeleteBill(b.id);
                              }}
                            >
                              <TrashIcon size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (() => {
            const renderBillCard = (b: Bill) => {
              const daysLeft = daysBetweenIso(today, b.dueDate);
              const itemMonth = b.dueDate.slice(0, 7);
              const toneClass = isNeeds
                ? itemMonth < thisMonthKey
                  ? 'bill-card--bad'
                  : itemMonth === thisMonthKey
                    ? 'bill-card--warn'
                    : ''
                : daysLeft <= 0
                  ? 'bill-card--bad'
                  : daysLeft <= 3
                    ? 'bill-card--warn'
                    : '';

              const statusBadge = isNeeds ? (
                itemMonth < thisMonthKey ? (
                  <span className="badge badge-bad">Pending</span>
                ) : itemMonth === thisMonthKey ? (
                  <span className="badge badge-warn">This Month</span>
                ) : (
                  <span className="badge">Upcoming</span>
                )
              ) : daysLeft < 0 ? (
                <span className="badge badge-bad">Overdue by {Math.abs(daysLeft)}d</span>
              ) : daysLeft === 0 ? (
                <span className="badge badge-bad">Due today</span>
              ) : daysLeft <= 3 ? (
                <span className="badge badge-warn">Due in {daysLeft}d</span>
              ) : (
                <span className="badge">Upcoming</span>
              );

              return (
                <article key={b.id} className={`bill-card ${toneClass}`}>
                  <div className="bill-card-meta">
                    <div className="bill-card-top">
                      <span className="bill-card-name">{b.name}</span>
                      <span className="bill-card-amount">
                        {formatMoney(b.amountMinor, settings.currencySymbol)}
                      </span>
                    </div>
                    <div className="btn-group" style={{ gap: 6 }}>
                      <span className="badge">{b.category}</span>
                      {statusBadge}
                    </div>
                    <div className="caption tabular-nums">
                      {isNeeds
                        ? `For ${formatMonthLabel(b.dueDate)}`
                        : `Due ${formatDate(b.dueDate, settings.dateFormat)}`}{' '}
                      · {formatBillRepeat(b.repeat)}
                    </div>
                  </div>

                  <div className="bill-card-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onMarkPaid(b)}
                    >
                      <CheckIcon size={15} />
                      <span>{isNeeds ? 'Mark Done' : 'Mark Paid'}</span>
                    </button>
                    <div className="btn-group" style={{ gap: 4 }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleStartEdit(b)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon-danger"
                        aria-label={`Delete ${b.name}`}
                        onClick={() => {
                          if (editingBillId === b.id) resetForm();
                          onDeleteBill(b.id);
                        }}
                      >
                        <TrashIcon size={16} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            };

            const groups: { title: string; items: Bill[] }[] =
              layoutMode === 'category'
                ? Array.from(
                    activeBills.reduce((map, b) => {
                      const list = map.get(b.category) ?? [];
                      list.push(b);
                      map.set(b.category, list);
                      return map;
                    }, new Map<string, Bill[]>()),
                  ).map(([cat, items]) => ({ title: cat, items }))
                : isNeeds
                  ? [
                      {
                        title: 'Pending / Overdue',
                        items: activeBills.filter((b) => b.dueDate.slice(0, 7) < thisMonthKey),
                      },
                      {
                        title: 'This Month',
                        items: activeBills.filter((b) => b.dueDate.slice(0, 7) === thisMonthKey),
                      },
                      {
                        title: 'Upcoming',
                        items: activeBills.filter((b) => b.dueDate.slice(0, 7) > thisMonthKey),
                      },
                    ].filter((g) => g.items.length > 0)
                  : [
                      {
                        title: 'Action Needed (Overdue & Today)',
                        items: activeBills.filter((b) => daysBetweenIso(today, b.dueDate) <= 0),
                      },
                      {
                        title: 'Due Soon (Next 3 Days)',
                        items: activeBills.filter((b) => {
                          const d = daysBetweenIso(today, b.dueDate);
                          return d > 0 && d <= 3;
                        }),
                      },
                      {
                        title: 'Upcoming',
                        items: activeBills.filter((b) => daysBetweenIso(today, b.dueDate) > 3),
                      },
                    ].filter((g) => g.items.length > 0);

            return (
              <div className="stack-lg">
                {groups.map((group) => {
                  const groupTotal = group.items.reduce((sum, b) => sum + b.amountMinor, 0);
                  return (
                    <div key={group.title} className="bills-group">
                      <div className="bills-group-header">
                        <span className="bills-group-title">
                          {group.title} · {group.items.length}
                        </span>
                        <span className="muted tabular-nums" style={{ fontWeight: 600 }}>
                          {formatMoney(groupTotal, settings.currencySymbol)}
                        </span>
                      </div>
                      <div className="bills-card-grid">{group.items.map(renderBillCard)}</div>
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {scheduledRecurring.length > 0 && (
            <div className="stack-tight">
              <button
                type="button"
                className="btn"
                aria-expanded={showScheduled}
                onClick={() => setShowScheduled((s) => !s)}
              >
                {showScheduled
                  ? `Hide scheduled recurring (${scheduledRecurring.length})`
                  : `Show scheduled recurring (${scheduledRecurring.length})`}
              </button>

              {showScheduled &&
                scheduledRecurring.map((b) => (
                  <div key={b.id} className="list-item list-item-row">
                    <div className="list-item-main">
                      <div className="btn-group" style={{ gap: 8 }}>
                        <strong>{b.name}</strong>
                        <span className="badge">{b.category}</span>
                        <span className="badge badge-good">{isNeeds ? 'Done' : 'Paid'} · Next reminder</span>
                      </div>
                      <div className="muted tabular-nums">
                        {isNeeds
                          ? `Next: ${formatMonthLabel(b.dueDate)}`
                          : `Next due ${formatDate(b.dueDate, settings.dateFormat)}`}{' '}
                        · {formatBillRepeat(b.repeat)}
                      </div>
                    </div>
                    <div className="list-item-actions">
                      <strong className="tabular-nums">
                        {formatMoney(b.amountMinor, settings.currencySymbol)}
                      </strong>
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-nowrap"
                        onClick={() => onDeleteBill(b.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
