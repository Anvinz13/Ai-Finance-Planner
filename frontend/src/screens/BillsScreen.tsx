import { useState } from 'react';
import {
  formatDate,
  formatMoney,
  getDueBillAlerts,
  parseMajorToMinor,
  todayIso,
} from '../domain/finance';
import type { Bill, BillCategory, BillRepeat, UserSettings } from '../types/models';

interface Props {
  settings: UserSettings;
  bills: Bill[];
  onAddBill: (bill: {
    name: string;
    category: BillCategory;
    amountMinor: number;
    dueDate: string;
    repeat: BillRepeat;
  }) => void;
  onMarkPaid: (bill: Bill) => void;
  onDeleteBill: (id: string) => void;
}

export function BillsScreen({
  settings,
  bills,
  onAddBill,
  onMarkPaid,
  onDeleteBill,
}: Props) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<BillCategory>('Rent');
  const [amountText, setAmountText] = useState('');
  const [dueDate, setDueDate] = useState(todayIso());
  const [repeat, setRepeat] = useState<BillRepeat>('Monthly');
  const [error, setError] = useState('');

  const { dueToday, dueSoon } = getDueBillAlerts(bills);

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
      {(dueToday.length > 0 || dueSoon.length > 0) && (
        <div className="banner badge-warn">
          {dueToday.length > 0
            ? `Due today: ${dueToday.map((b) => b.name).join(', ')}`
            : `Due in 3 days: ${dueSoon.map((b) => b.name).join(', ')}`}
        </div>
      )}

      <form className="card" onSubmit={handleSubmit}>
        <strong>Add Bill</strong>
        <input
          className="input"
          placeholder="Bill name (e.g. Home Rent)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="row">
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
          <select
            className="input"
            value={repeat}
            onChange={(e) => setRepeat(e.target.value as BillRepeat)}
          >
            <option value="Monthly">Monthly</option>
            <option value="Weekly">Weekly</option>
            <option value="None">One-time</option>
          </select>
        </div>
        <div className="row">
          <input
            className="input"
            type="number"
            inputMode="decimal"
            step="0.01"
            placeholder={`Amount (${settings.currencySymbol})`}
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
          />
          <input
            className="input"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>
        {error && <div className="banner badge-bad">{error}</div>}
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
                  className="btn btn-sm btn-nowrap"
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
