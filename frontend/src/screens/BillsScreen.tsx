import { useState } from 'react';
import {
  daysBetweenIso,
  formatDate,
  formatMoney,
  getDueBillAlerts,
  getPendingSplitItems,
  parseMajorToMinor,
  todayIso,
} from '../domain/finance';
import type {
  Bill,
  BillCategory,
  BillRepeat,
  ExpenseSplit,
  SplitSourceType,
  UserSettings,
} from '../types/models';

interface Props {
  settings: UserSettings;
  bills: Bill[];
  expenseSplits: ExpenseSplit[];
  paydayDraftStep: number | null;
  onResumePayday: () => void;
  onAddBill: (bill: {
    name: string;
    category: BillCategory;
    amountMinor: number;
    dueDate: string;
    repeat: BillRepeat;
  }) => void;
  onMarkPaid: (bill: Bill) => void;
  onDeleteBill: (id: string) => void;
  onSplitBill: (prefill: {
    title: string;
    totalAmountMinor: number;
    sourceType: SplitSourceType;
    sourceId: string;
  }) => void;
  onGoSplit: () => void;
}

export function BillsScreen({
  settings,
  bills,
  expenseSplits,
  paydayDraftStep,
  onResumePayday,
  onAddBill,
  onMarkPaid,
  onDeleteBill,
  onSplitBill,
  onGoSplit,
}: Props) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<BillCategory>('Rent');
  const [amountText, setAmountText] = useState('');
  const [dueDate, setDueDate] = useState(todayIso());
  const [repeat, setRepeat] = useState<BillRepeat>('Monthly');
  const [error, setError] = useState('');

  const today = todayIso();
  const { dueToday, dueSoon } = getDueBillAlerts(bills, today);
  const pendingSplits = getPendingSplitItems(expenseSplits);
  const pendingSplitsTotalMinor = pendingSplits.reduce((sum, item) => sum + item.remainingMinor, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amountMinor = parseMajorToMinor(amountText);
    if (!name.trim() || amountMinor <= 0) {
      setError('Enter a bill name and amount greater than 0.');
      return;
    }
    setError('');
    onAddBill({ name: name.trim(), category, amountMinor, dueDate, repeat });
    setName('');
    setAmountText('');
  };

  const sorted = [...bills].sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return (
    <div className="stack-lg">
      {paydayDraftStep !== null && (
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

      {(dueToday.length > 0 || dueSoon.length > 0) && (
        <div className="banner banner-warn" role="status">
          <span>
            {dueToday.length > 0
              ? `Due today: ${dueToday.map((b) => b.name).join(', ')}`
              : `Due in 3 days: ${dueSoon.map((b) => b.name).join(', ')}`}
          </span>
        </div>
      )}

      {pendingSplits.length > 0 && (
        <section className="card" aria-label="Pending Google Split Reminders">
          <div className="row">
            <div>
              <h2 className="h3">Pending Google Split Reminders</h2>
              <div className="muted tabular-nums">
                {pendingSplits.length} unpaid split{pendingSplits.length === 1 ? '' : 's'} totaling{' '}
                {formatMoney(pendingSplitsTotalMinor, settings.currencySymbol)}
              </div>
            </div>
            <button type="button" className="btn btn-primary btn-nowrap" onClick={onGoSplit}>
              Settle Splits
            </button>
          </div>
          <div className="stack-tight">
            {pendingSplits.map((item) => (
              <div
                key={`${item.split.id}:${item.participant.id}`}
                className="list-item list-item-row"
              >
                <div className="list-item-main">
                  <div className="btn-group" style={{ gap: 8 }}>
                    <strong>{item.participant.name}</strong>
                    <span className="muted">· {item.split.title}</span>
                    {item.isLastMonth && <span className="badge badge-warn">Last Month</span>}
                  </div>
                  <div className="muted tabular-nums">
                    {formatDate(item.split.splitDate, settings.dateFormat)}
                    {item.split.note ? ` · ${item.split.note}` : ''}
                  </div>
                </div>
                <div className="list-item-actions">
                  <strong className="tabular-nums">
                    {formatMoney(item.remainingMinor, settings.currencySymbol)}
                  </strong>
                  <button type="button" className="btn btn-nowrap" onClick={onGoSplit}>
                    Settle
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="workbench-split">
        <form className="card" onSubmit={handleSubmit} noValidate>
          <h2 className="h3">Add Bill</h2>

          <div className="field">
            <label htmlFor="bill-name" className="field-label">
              Bill name (required)
            </label>
            <input
              id="bill-name"
              className="input"
              required
              aria-invalid={error && !name.trim() ? 'true' : undefined}
              aria-describedby={error ? 'bill-form-error' : undefined}
              placeholder="e.g. Home Rent"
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
                <option value="Rent">Rent</option>
                <option value="EMI">EMI</option>
                <option value="Recharge">Recharge</option>
                <option value="Other">Other</option>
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
                onChange={(e) => setRepeat(e.target.value as BillRepeat)}
              >
                <option value="Monthly">Monthly</option>
                <option value="Weekly">Weekly</option>
                <option value="None">One-time</option>
              </select>
            </div>
          </div>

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
                Due date
              </label>
              <input
                id="bill-due-date"
                className="input tabular-nums"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          {error && (
            <div id="bill-form-error" className="banner banner-bad" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-block-mobile">
            Add Bill
          </button>
        </form>

        <section className="card">
          <div>
            <h2 className="h3">Your Bills</h2>
            <div className="muted">Paid from your Needs budget first</div>
          </div>

          {sorted.length === 0 ? (
            <div className="subcard">
              <p className="muted" style={{ margin: 0 }}>
                No bills added yet. Add recurring rent, EMI, or utility bills on the left.
              </p>
            </div>
          ) : (
            <div className="stack-tight">
              {sorted.map((b) => {
                const daysLeft = daysBetweenIso(today, b.dueDate);
                const statusBadge = b.isPaid ? (
                  <span className="badge badge-good">Paid</span>
                ) : daysLeft <= 0 ? (
                  <span className="badge badge-bad">Due today</span>
                ) : daysLeft <= 3 ? (
                  <span className="badge badge-warn">Due in {daysLeft}d</span>
                ) : (
                  <span className="badge">Upcoming</span>
                );

                return (
                  <div key={b.id} className="list-item list-item-row">
                    <div className="list-item-main">
                      <div className="btn-group" style={{ gap: 8 }}>
                        <strong>{b.name}</strong>
                        <span className="badge">{b.category}</span>
                        {statusBadge}
                      </div>
                      <div className="muted tabular-nums">
                        Due {formatDate(b.dueDate, settings.dateFormat)} · {b.repeat}
                      </div>
                    </div>
                    <div className="list-item-actions">
                      <strong className="tabular-nums">
                        {formatMoney(b.amountMinor, settings.currencySymbol)}
                      </strong>
                      <button
                        type="button"
                        className="btn btn-nowrap"
                        onClick={() =>
                          onSplitBill({
                            title: b.name,
                            totalAmountMinor: b.amountMinor,
                            sourceType: 'Bill',
                            sourceId: b.id,
                          })
                        }
                      >
                        Split
                      </button>
                      {!b.isPaid && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-nowrap"
                          onClick={() => onMarkPaid(b)}
                        >
                          Mark Paid
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-nowrap"
                        onClick={() => onDeleteBill(b.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
