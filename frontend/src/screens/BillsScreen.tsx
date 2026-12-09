import { useState } from 'react';
import { Card, ConfirmDialog, EmptyState, FormField, Icon, PageHeader } from '../components/ui';
import {
  daysBetweenIso,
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

type BillFilter = 'all' | 'unpaid' | 'paid';

export function BillsScreen({
  settings,
  bills,
  onAddBill,
  onMarkPaid,
  onDeleteBill,
}: Props) {
  const today = todayIso();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<BillCategory>('Rent');
  const [amountText, setAmountText] = useState('');
  const [dueDate, setDueDate] = useState(today);
  const [repeat, setRepeat] = useState<BillRepeat>('Monthly');
  const [nameError, setNameError] = useState('');
  const [amountError, setAmountError] = useState('');
  const [filter, setFilter] = useState<BillFilter>('all');
  const [pendingDelete, setPendingDelete] = useState<Bill | null>(null);

  const { dueToday, dueSoon } = getDueBillAlerts(bills, today);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let valid = true;
    if (!name.trim()) {
      setNameError('Enter a bill name.');
      valid = false;
    } else {
      setNameError('');
    }
    const amountMinor = parseMajorToMinor(amountText);
    if (amountMinor <= 0) {
      setAmountError('Enter an amount greater than 0.');
      valid = false;
    } else {
      setAmountError('');
    }
    if (!valid) return;

    onAddBill({ name: name.trim(), category, amountMinor, dueDate, repeat });
    setName('');
    setAmountText('');
  };

  const sorted = [...bills].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const filtered = sorted.filter((b) => {
    if (filter === 'unpaid') return !b.isPaid;
    if (filter === 'paid') return b.isPaid;
    return true;
  });

  const unpaidTotalMinor = bills
    .filter((b) => !b.isPaid)
    .reduce((sum, b) => sum + b.amountMinor, 0);

  const getBillStatusBadge = (b: Bill) => {
    if (b.isPaid) return { label: 'Paid', cls: 'badge-good' };
    const diff = daysBetweenIso(today, b.dueDate);
    if (diff < 0) return { label: 'Overdue', cls: 'badge-bad' };
    if (diff === 0) return { label: 'Due today', cls: 'badge-warn' };
    if (diff <= 3) return { label: `Due in ${diff}d`, cls: 'badge-warn' };
    return null;
  };

  return (
    <>
      <PageHeader
        title="Bills & Pending Splits"
        subtitle="Track recurring bills or one-time Google Pay splits. Marking paid logs the spend automatically."
      />

      <div className="page-grid-2">
        {(dueToday.length > 0 || dueSoon.length > 0) && (
          <div className="banner badge-warn page-span-all" role="status">
            <span>
              {dueToday.length > 0
                ? `Due today: ${dueToday.map((b) => b.name).join(', ')}`
                : `Due within 3 days: ${dueSoon.map((b) => b.name).join(', ')}`}
            </span>
          </div>
        )}

        <Card title="Add Bill" subtitle="Set up a one-time or recurring payment.">
          <form className="stack" onSubmit={handleSubmit} noValidate>
            <FormField label="Bill name" required htmlFor="bill-name" error={nameError}>
              <input
                id="bill-name"
                className={`input ${nameError ? 'input-error' : ''}`}
                placeholder="e.g. Home Rent"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError) setNameError('');
                }}
              />
            </FormField>

            <div className="form-grid-2">
              <FormField label="Category" htmlFor="bill-category">
                <select
                  id="bill-category"
                  className="input"
                  value={category}
                  onChange={(e) => {
                    const next = e.target.value as BillCategory;
                    setCategory(next);
                    if (next === 'Split') {
                      setRepeat('None');
                    }
                  }}
                >
                  <option value="Rent">Rent</option>
                  <option value="EMI">EMI</option>
                  <option value="Recharge">Recharge</option>
                  <option value="Split">Split / IOU (Google Pay)</option>
                  <option value="Other">Other</option>
                </select>
              </FormField>

              <FormField label="Repeat" htmlFor="bill-repeat">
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
              </FormField>
            </div>

            <div className="form-grid-2">
              <FormField
                label={`Amount (${settings.currencySymbol})`}
                required
                htmlFor="bill-amount"
                error={amountError}
              >
                <input
                  id="bill-amount"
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

              <FormField label="Due date" htmlFor="bill-due-date">
                <input
                  id="bill-due-date"
                  className="input"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </FormField>
            </div>

            <button type="submit" className="btn btn-primary btn-full">
              Add Bill
            </button>
          </form>
        </Card>

        <Card
          title="Your Bills"
          subtitle={`Unpaid total: ${formatMoney(unpaidTotalMinor, settings.currencySymbol)}`}
          action={
            <div className="segmented" role="tablist" aria-label="Filter bills">
              {(['all', 'unpaid', 'paid'] as BillFilter[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  role="tab"
                  aria-selected={filter === f}
                  className={`segmented-btn ${filter === f ? 'active' : ''}`}
                  onClick={() => setFilter(f)}
                >
                  {f === 'all' ? 'All' : f === 'unpaid' ? 'Unpaid' : 'Paid'}
                </button>
              ))}
            </div>
          }
        >
          {filtered.length === 0 ? (
            <EmptyState
              title={bills.length === 0 ? 'No bills added yet' : `No ${filter} bills`}
              description={
                bills.length === 0
                  ? 'Add your rent, EMIs, or recharges on the left to get due-date reminders.'
                  : 'Try switching the filter above to see other bills.'
              }
              action={
                bills.length > 0 && filter !== 'all' ? (
                  <button type="button" className="btn btn-sm" onClick={() => setFilter('all')}>
                    Show All Bills
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="list">
              {filtered.map((b) => {
                const status = getBillStatusBadge(b);
                return (
                  <div key={b.id} className="list-item list-item-stackable">
                    <div className="list-item-main">
                      <div className="row-wrap" style={{ justifyContent: 'flex-start' }}>
                        <strong>{b.name}</strong>
                        <span className="badge badge-neutral">{b.category}</span>
                        {status && <span className={`badge ${status.cls}`}>{status.label}</span>}
                      </div>
                      <span className="muted">
                        Due {formatDate(b.dueDate, settings.dateFormat)} ·{' '}
                        {b.repeat === 'None' ? 'One-time' : b.repeat}
                      </span>
                    </div>
                    <div className="list-item-actions">
                      <strong className="tabular-nums">
                        {formatMoney(b.amountMinor, settings.currencySymbol)}
                      </strong>
                      {!b.isPaid && (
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
                        className="btn btn-sm btn-danger btn-icon"
                        onClick={() => setPendingDelete(b)}
                        aria-label={`Delete ${b.name}`}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete bill?"
        message={
          pendingDelete
            ? `This will permanently remove "${pendingDelete.name}" (${formatMoney(pendingDelete.amountMinor, settings.currencySymbol)}) from your bills list.`
            : ''
        }
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) onDeleteBill(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </>
  );
}
