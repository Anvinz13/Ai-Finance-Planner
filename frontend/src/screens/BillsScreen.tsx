import { useState } from 'react';
import {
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

  const { dueToday, dueSoon } = getDueBillAlerts(bills);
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
    <>
      {paydayDraftStep !== null && (
        <div className="banner banner-info banner-row" role="region" aria-label="Payday Plan progress">
          <span>
            Payday Plan in progress (Step {paydayDraftStep} of 5). Add or edit bills, then continue.
          </span>
          <button
            type="button"
            className="btn btn-sm btn-primary btn-nowrap"
            onClick={onResumePayday}
          >
            Resume Payday Plan
          </button>
        </div>
      )}

      {(dueToday.length > 0 || dueSoon.length > 0) && (
        <div className="banner banner-warn" role="status">
          {dueToday.length > 0
            ? `Due today: ${dueToday.map((b) => b.name).join(', ')}`
            : `Due in 3 days: ${dueSoon.map((b) => b.name).join(', ')}`}
        </div>
      )}

      {pendingSplits.length > 0 && (
        <section className="card" aria-label="Pending Google Split Reminders">
          <div className="row">
            <div>
              <strong>Pending Google Split Reminders</strong>
              <div className="muted">
                {pendingSplits.length} unpaid split{pendingSplits.length === 1 ? '' : 's'} totaling{' '}
                {formatMoney(pendingSplitsTotalMinor, settings.currencySymbol)}
              </div>
            </div>
            <button type="button" className="btn btn-sm btn-primary btn-nowrap" onClick={onGoSplit}>
              Settle Splits
            </button>
          </div>
          <div className="stack-tight">
            {pendingSplits.map((item) => (
              <div
                key={`${item.split.id}:${item.participant.id}`}
                className="list-item list-item-stackable"
              >
                <div className="list-item-main">
                  <div>
                    <strong>{item.participant.name}</strong>{' '}
                    <span className="muted">· {item.split.title}</span>
                    {item.isLastMonth && (
                      <span className="badge badge-warn" style={{ marginLeft: 8 }}>
                        Last Month
                      </span>
                    )}
                  </div>
                  <div className="muted">
                    {formatDate(item.split.splitDate, settings.dateFormat)}
                    {item.split.note ? ` · ${item.split.note}` : ''}
                  </div>
                </div>
                <div className="list-item-actions">
                  <strong>{formatMoney(item.remainingMinor, settings.currencySymbol)}</strong>
                  <button type="button" className="btn btn-sm btn-nowrap" onClick={onGoSplit}>
                    Settle
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <form className="card" onSubmit={handleSubmit}>
        <strong>Add Bill</strong>
        <label className="field">
          <span className="field-label">Bill name *</span>
          <input
            className="input"
            placeholder="e.g. Home Rent"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="row">
          <label className="field-inline">
            <span className="field-label">Category</span>
            <select
              className="input"
              value={category}
              onChange={(e) => setCategory(e.target.value as BillCategory)}
            >
              <option value="Rent">Rent</option>
              <option value="EMI">EMI</option>
              <option value="Recharge">Recharge</option>
              <option value="Other">Other</option>
            </select>
          </label>
          <label className="field-inline">
            <span className="field-label">Repeat</span>
            <select
              className="input"
              value={repeat}
              onChange={(e) => setRepeat(e.target.value as BillRepeat)}
            >
              <option value="Monthly">Monthly</option>
              <option value="Weekly">Weekly</option>
              <option value="None">One-time</option>
            </select>
          </label>
        </div>
        <div className="row">
          <label className="field-inline">
            <span className="field-label">Amount ({settings.currencySymbol}) *</span>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              step="0.01"
              placeholder={`e.g. 12000`}
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
            />
          </label>
          <label className="field-inline">
            <span className="field-label">Due date</span>
            <input
              className="input"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </label>
        </div>
        {error && (
          <div className="banner banner-bad" role="alert">
            {error}
          </div>
        )}
        <button type="submit" className="btn btn-primary">
          Add Bill
        </button>
      </form>

      <section className="card">
        <strong>Your Bills (paid from Needs first)</strong>
        {sorted.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No bills added yet.
          </p>
        ) : (
          sorted.map((b) => (
            <div key={b.id} className="list-item list-item-stackable">
              <div className="list-item-main">
                <div>
                  <strong>{b.name}</strong> <span className="muted">({b.category})</span>
                </div>
                <div className="muted">
                  Due {formatDate(b.dueDate, settings.dateFormat)} · {b.repeat}
                </div>
              </div>
              <div className="list-item-actions">
                <strong>{formatMoney(b.amountMinor, settings.currencySymbol)}</strong>
                <button
                  type="button"
                  className="btn btn-sm btn-nowrap"
                  onClick={() =>
                    onSplitBill({
                      title: b.name,
                      totalAmountMinor: b.amountMinor,
                      sourceType: 'Bill',
                      sourceId: b.id,
                    })
                  }
                >
                  Google Split
                </button>
                {b.isPaid ? (
                  <span className="badge badge-good">Paid</span>
                ) : (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary btn-nowrap"
                    onClick={() => onMarkPaid(b)}
                  >
                    Mark Paid
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm btn-danger-outline btn-nowrap"
                  onClick={() => onDeleteBill(b.id)}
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
