import { useEffect, useMemo, useState } from 'react';
import {
  formatDate,
  formatMoney,
  getFoodBudgetStatus,
  parseFoodBillItems,
  parseMajorToMinor,
} from '../domain/finance';
import type {
  FoodBill,
  FoodBillLineItem,
  FoodMenuItem,
  PaydayCycle,
  SpendBucket,
  SpendEntry,
  SplitSourceType,
  UserSettings,
} from '../types/models';

interface Props {
  settings: UserSettings;
  activeCycle: PaydayCycle | null;
  spends: SpendEntry[];
  menuItems: FoodMenuItem[];
  foodBills: FoodBill[];
  onAllocateBudget: (foodBudgetMinor: number) => void;
  onAddMenuItem: (item: { name: string; category: string; priceMinor: number }) => void;
  onDeleteMenuItem: (id: string) => void;
  onGenerateBill: (input: {
    items: FoodBillLineItem[];
    totalAmountMinor: number;
    bucket: SpendBucket;
    note: string | null;
  }) => FoodBill;
  onDeleteBill: (bill: FoodBill) => void;
  onSplitBill: (prefill: {
    title: string;
    totalAmountMinor: number;
    sourceType: SplitSourceType;
    sourceId: string;
  }) => void;
}

const FOOD_CATEGORIES = ['All', 'Meals', 'Drinks', 'Snacks', 'Dining', 'Groceries'] as const;

export function FoodBudgetScreen({
  settings,
  activeCycle,
  spends,
  menuItems,
  foodBills,
  onAllocateBudget,
  onAddMenuItem,
  onDeleteMenuItem,
  onGenerateBill,
  onDeleteBill,
  onSplitBill,
}: Props) {
  const status = getFoodBudgetStatus(settings.foodBudgetMinor, activeCycle, spends);

  const [budgetText, setBudgetText] = useState(
    settings.foodBudgetMinor > 0 ? String(settings.foodBudgetMinor / 100) : '',
  );
  useEffect(() => {
    setBudgetText(settings.foodBudgetMinor > 0 ? String(settings.foodBudgetMinor / 100) : '');
  }, [settings.foodBudgetMinor]);
  const [budgetFeedback, setBudgetFeedback] = useState('');
  const [budgetError, setBudgetError] = useState('');

  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [billBucket, setBillBucket] = useState<SpendBucket>('Needs');
  const [billNote, setBillNote] = useState('');
  const [lastReceipt, setLastReceipt] = useState<{
    bill: FoodBill;
    remainingAfterMinor: number;
  } | null>(null);

  const [showAddItem, setShowAddItem] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] = useState('Meals');
  const [newItemPriceText, setNewItemPriceText] = useState('');
  const [newItemError, setNewItemError] = useState('');

  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<string | null>(null);
  const [confirmDeleteBillId, setConfirmDeleteBillId] = useState<string | null>(null);

  const handleSaveAllocation = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = budgetText.trim();
    if (!trimmed) {
      setBudgetError('Enter a food budget amount (0 or higher).');
      setBudgetFeedback('');
      return;
    }
    const minor = parseMajorToMinor(trimmed);
    if (minor < 0) {
      setBudgetError('Food budget cannot be negative.');
      setBudgetFeedback('');
      return;
    }
    setBudgetError('');
    onAllocateBudget(minor);
    setBudgetFeedback(`Food budget updated to ${formatMoney(minor, settings.currencySymbol)}.`);
  };

  const filteredMenuItems = useMemo(() => {
    const sorted = [...menuItems].sort((a, b) => a.name.localeCompare(b.name));
    if (activeCategory === 'All') return sorted;
    return sorted.filter((i) => i.category === activeCategory);
  }, [menuItems, activeCategory]);

  const selectedLineItems: FoodBillLineItem[] = useMemo(() => {
    return menuItems
      .filter((item) => (quantities[item.id] ?? 0) > 0)
      .map((item) => {
        const quantity = quantities[item.id] ?? 0;
        return {
          itemId: item.id,
          name: item.name,
          unitPriceMinor: item.priceMinor,
          quantity,
          lineTotalMinor: item.priceMinor * quantity,
        };
      });
  }, [menuItems, quantities]);

  const billTotalMinor = selectedLineItems.reduce((sum, item) => sum + item.lineTotalMinor, 0);
  const remainingAfterBillMinor = status.remainingMinor - billTotalMinor;

  const updateQty = (itemId: string, delta: number) => {
    setQuantities((prev) => {
      const next = Math.max(0, (prev[itemId] ?? 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: next };
    });
  };

  const handleAddFoodItem = (e: React.FormEvent) => {
    e.preventDefault();
    const priceMinor = parseMajorToMinor(newItemPriceText);
    if (!newItemName.trim() || priceMinor <= 0) {
      setNewItemError('Enter a food item name and price greater than 0.');
      return;
    }
    setNewItemError('');
    onAddMenuItem({
      name: newItemName.trim(),
      category: newItemCategory,
      priceMinor,
    });
    setNewItemName('');
    setNewItemPriceText('');
    setShowAddItem(false);
  };

  const handleGenerateBill = () => {
    if (selectedLineItems.length === 0 || billTotalMinor <= 0) return;
    const bill = onGenerateBill({
      items: selectedLineItems,
      totalAmountMinor: billTotalMinor,
      bucket: billBucket,
      note: billNote.trim() || null,
    });
    setLastReceipt({
      bill,
      remainingAfterMinor: status.remainingMinor - billTotalMinor,
    });
    setQuantities({});
    setBillNote('');
  };

  const sortedBills = useMemo(
    () => [...foodBills].sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc)),
    [foodBills],
  );

  const badgeClass =
    status.allocatedMinor === 0
      ? 'badge-warn'
      : status.remainingMinor < 0
        ? 'badge-bad'
        : status.percentUsed >= 80
          ? 'badge-warn'
          : 'badge-good';

  const badgeLabel =
    status.allocatedMinor === 0
      ? 'Not allocated'
      : status.remainingMinor < 0
        ? 'Over budget'
        : status.percentUsed >= 80
          ? 'Low budget'
          : 'On track';

  const progressWidth =
    status.allocatedMinor > 0 ? Math.min(100, Math.round((status.spentMinor / status.allocatedMinor) * 100)) : 0;

  return (
    <>
      <section className="card card-span-full">
        <div className="row">
          <div>
            <strong>Food Budget Allocation</strong>
            <div className="muted">{status.periodLabel}</div>
          </div>
          <span className={`badge ${badgeClass}`}>{badgeLabel}</span>
        </div>

        <div className="metric-grid-3">
          <div className="metric-tile">
            <span className="muted">Allocated</span>
            <strong className="metric-value">
              {formatMoney(status.allocatedMinor, settings.currencySymbol)}
            </strong>
          </div>
          <div className="metric-tile">
            <span className="muted">Spent on Food</span>
            <strong className="metric-value">
              {formatMoney(status.spentMinor, settings.currencySymbol)}
            </strong>
          </div>
          <div className="metric-tile">
            <span className="muted">Remaining</span>
            <strong
              className="metric-value"
              style={{
                color:
                  status.remainingMinor < 0
                    ? 'var(--bad)'
                    : status.allocatedMinor > 0
                      ? 'var(--good)'
                      : 'var(--text)',
              }}
            >
              {formatMoney(status.remainingMinor, settings.currencySymbol)}
            </strong>
          </div>
        </div>

        <div
          className="progress-track"
          role="progressbar"
          aria-valuenow={progressWidth}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Food budget used"
        >
          <div
            className="progress-fill"
            style={{
              width: `${progressWidth}%`,
              background:
                status.remainingMinor < 0
                  ? 'var(--bad)'
                  : status.percentUsed >= 80
                    ? 'var(--warn)'
                    : 'var(--good)',
            }}
          />
        </div>

        <form className="input-action-row" onSubmit={handleSaveAllocation}>
          <label className="field-inline" htmlFor="food-budget-input">
            <span className="muted">Set Food Budget ({settings.currencySymbol})</span>
            <input
              id="food-budget-input"
              className="input"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              placeholder={`e.g. 8000 (${settings.currencySymbol})`}
              value={budgetText}
              onChange={(e) => setBudgetText(e.target.value)}
            />
          </label>
          <button type="submit" className="btn btn-primary btn-nowrap">
            Save Food Budget
          </button>
        </form>

        {budgetError && (
          <div className="banner badge-bad" role="alert">
            {budgetError}
          </div>
        )}
        {budgetFeedback && (
          <div className="banner badge-good" role="status">
            {budgetFeedback}
          </div>
        )}
      </section>

      {lastReceipt && (
        <div className="banner badge-good row card-span-full" role="status">
          <div>
            <strong>Bill {lastReceipt.bill.billNumber} generated!</strong>{' '}
            Deducted {formatMoney(lastReceipt.bill.totalAmountMinor, settings.currencySymbol)} from
            your food budget. Remaining:{' '}
            <strong>{formatMoney(lastReceipt.remainingAfterMinor, settings.currencySymbol)}</strong>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-nowrap"
            onClick={() =>
              onSplitBill({
                title: `Food Bill ${lastReceipt.bill.billNumber}`,
                totalAmountMinor: lastReceipt.bill.totalAmountMinor,
                sourceType: 'FoodBill',
                sourceId: lastReceipt.bill.id,
              })
            }
          >
            Split with Google Split
          </button>
        </div>
      )}

      <section className="card">
        <div className="row">
          <div>
            <strong>Select Food Items</strong>
            <div className="muted">Tap + to add items to your bill</div>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-nowrap"
            onClick={() => setShowAddItem((v) => !v)}
          >
            {showAddItem ? 'Close' : '+ New Item'}
          </button>
        </div>

        {showAddItem && (
          <form className="subcard" onSubmit={handleAddFoodItem}>
            <strong>Add Food Item</strong>
            <label className="field">
              <span className="muted">Item Name</span>
              <input
                className="input"
                type="text"
                placeholder="e.g. Masala Dosa"
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
              />
            </label>
            <div className="row">
              <label className="field" style={{ flex: 1 }}>
                <span className="muted">Category</span>
                <select
                  className="input"
                  value={newItemCategory}
                  onChange={(e) => setNewItemCategory(e.target.value)}
                >
                  {FOOD_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field" style={{ flex: 1 }}>
                <span className="muted">Price ({settings.currencySymbol})</span>
                <input
                  className="input"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  placeholder="120"
                  value={newItemPriceText}
                  onChange={(e) => setNewItemPriceText(e.target.value)}
                />
              </label>
            </div>
            {newItemError && (
              <div className="banner badge-bad" role="alert">
                {newItemError}
              </div>
            )}
            <button type="submit" className="btn btn-primary btn-sm">
              Add Food Item
            </button>
          </form>
        )}

        <div className="pill-row" role="tablist" aria-label="Food categories">
          {FOOD_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={activeCategory === cat}
              className={`pill ${activeCategory === cat ? 'selected' : ''}`}
              onClick={() => setActiveCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        {filteredMenuItems.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No food items in this category yet. Click &ldquo;+ New Item&rdquo; to add one.
          </p>
        ) : (
          <div className="stack-tight">
            {filteredMenuItems.map((item) => {
              const qty = quantities[item.id] ?? 0;
              return (
                <div
                  key={item.id}
                  className={`food-item-row ${qty > 0 ? 'selected' : ''}`}
                >
                  <div className="list-item-main">
                    <div>
                      <strong>{item.name}</strong>{' '}
                      <span className="muted">({item.category})</span>
                    </div>
                    <div className="muted">
                      {formatMoney(item.priceMinor, settings.currencySymbol)}
                    </div>
                  </div>
                  <div className="list-item-actions">
                    {qty === 0 ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary btn-nowrap"
                        onClick={() => updateQty(item.id, 1)}
                        aria-label={`Add ${item.name} to bill`}
                      >
                        + Add
                      </button>
                    ) : (
                      <div className="qty-stepper" role="group" aria-label={`${item.name} quantity`}>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => updateQty(item.id, -1)}
                          aria-label={`Decrease ${item.name} quantity`}
                        >
                          −
                        </button>
                        <span className="qty-value">{qty}</span>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => updateQty(item.id, 1)}
                          aria-label={`Increase ${item.name} quantity`}
                        >
                          +
                        </button>
                      </div>
                    )}
                    {confirmDeleteItemId === item.id ? (
                      <div className="row" style={{ gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => {
                            onDeleteMenuItem(item.id);
                            setConfirmDeleteItemId(null);
                          }}
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setConfirmDeleteItemId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setConfirmDeleteItemId(item.id)}
                        aria-label={`Delete ${item.name}`}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="card">
        <div className="row">
          <strong>Generate Food Bill</strong>
          {selectedLineItems.length > 0 && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setQuantities({})}
            >
              Clear Selection
            </button>
          )}
        </div>

        {selectedLineItems.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            Select one or more food items to preview your bill and automatically deduct the amount
            from your allocated food budget.
          </p>
        ) : (
          <>
            <div className="stack-tight">
              {selectedLineItems.map((line) => (
                <div key={line.itemId} className="list-item">
                  <span>
                    {line.name} × {line.quantity}
                  </span>
                  <strong>{formatMoney(line.lineTotalMinor, settings.currencySymbol)}</strong>
                </div>
              ))}
            </div>

            <div className="subcard">
              <div className="row">
                <span>Bill Total</span>
                <strong>{formatMoney(billTotalMinor, settings.currencySymbol)}</strong>
              </div>
              <div className="row">
                <span className="muted">Current Food Budget Left</span>
                <span>{formatMoney(status.remainingMinor, settings.currencySymbol)}</span>
              </div>
              <div className="row">
                <span className="muted">After Generating Bill</span>
                <strong
                  style={{
                    color: remainingAfterBillMinor < 0 ? 'var(--bad)' : 'var(--good)',
                  }}
                >
                  {formatMoney(remainingAfterBillMinor, settings.currencySymbol)}
                </strong>
              </div>
            </div>

            {status.allocatedMinor === 0 && (
              <div className="banner badge-warn">
                No food budget allocated yet. You can still generate this bill, or allocate a food
                budget above first.
              </div>
            )}

            {status.allocatedMinor > 0 && remainingAfterBillMinor < 0 && (
              <div className="banner badge-warn">
                This bill exceeds your remaining food budget by{' '}
                {formatMoney(Math.abs(remainingAfterBillMinor), settings.currencySymbol)}.
              </div>
            )}

            <div>
              <span className="muted">Payday Bucket</span>
              <div className="pill-row" style={{ marginTop: 6 }}>
                {(['Needs', 'Wants'] as SpendBucket[]).map((bucket) => (
                  <button
                    key={bucket}
                    type="button"
                    className={`pill ${billBucket === bucket ? 'selected' : ''}`}
                    onClick={() => setBillBucket(bucket)}
                  >
                    {bucket}
                  </button>
                ))}
              </div>
            </div>

            <label className="field">
              <span className="muted">Bill Note (optional)</span>
              <input
                className="input"
                type="text"
                placeholder="e.g. Office lunch"
                value={billNote}
                onChange={(e) => setBillNote(e.target.value)}
              />
            </label>

            <button
              type="button"
              className="btn btn-primary"
              onClick={handleGenerateBill}
            >
              Generate Bill &amp; Deduct {formatMoney(billTotalMinor, settings.currencySymbol)}
            </button>
          </>
        )}
      </section>

      <section className="card card-span-full">
        <strong>Generated Food Bills</strong>
        {sortedBills.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No food bills generated yet.
          </p>
        ) : (
          sortedBills.map((bill) => {
            const lines = parseFoodBillItems(bill.itemsJson);
            return (
              <div key={bill.id} className="list-item list-item-stackable">
                <div className="list-item-main">
                  <div>
                    <strong>{bill.billNumber}</strong>{' '}
                    <span className="muted">
                      ({bill.bucket} · {formatDate(bill.billDate, settings.dateFormat)})
                    </span>
                  </div>
                  <div className="muted">
                    {lines.map((l) => `${l.name} ×${l.quantity}`).join(', ')}
                    {bill.note ? ` · ${bill.note}` : ''}
                  </div>
                </div>
                <div className="list-item-actions">
                  <strong>{formatMoney(bill.totalAmountMinor, settings.currencySymbol)}</strong>
                  <button
                    type="button"
                    className="btn btn-sm btn-nowrap"
                    onClick={() =>
                      onSplitBill({
                        title: `Food Bill ${bill.billNumber}`,
                        totalAmountMinor: bill.totalAmountMinor,
                        sourceType: 'FoodBill',
                        sourceId: bill.id,
                      })
                    }
                  >
                    Google Split
                  </button>
                  {confirmDeleteBillId === bill.id ? (
                    <div className="row" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger btn-nowrap"
                        onClick={() => {
                          onDeleteBill(bill);
                          setConfirmDeleteBillId(null);
                        }}
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-nowrap"
                        onClick={() => setConfirmDeleteBillId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-sm btn-nowrap"
                      onClick={() => setConfirmDeleteBillId(bill.id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </section>
    </>
  );
}
