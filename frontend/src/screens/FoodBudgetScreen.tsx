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
  const [mobileTab, setMobileTab] = useState<'order' | 'budget'>('order');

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
    status.allocatedMinor > 0
      ? Math.min(100, Math.round((status.spentMinor / status.allocatedMinor) * 100))
      : 0;

  return (
    <div className="stack-lg">
      <div className="mobile-only">
        <div className="segmented" role="group" aria-label="Food budget view" style={{ width: '100%' }}>
          <button
            type="button"
            className={`segmented-btn ${mobileTab === 'order' ? 'active' : ''}`}
            style={{ flex: 1 }}
            aria-pressed={mobileTab === 'order'}
            onClick={() => setMobileTab('order')}
          >
            Order &amp; Bill ({selectedLineItems.length})
          </button>
          <button
            type="button"
            className={`segmented-btn ${mobileTab === 'budget' ? 'active' : ''}`}
            style={{ flex: 1 }}
            aria-pressed={mobileTab === 'budget'}
            onClick={() => setMobileTab('budget')}
          >
            Budget &amp; History
          </button>
        </div>
      </div>

      <section className={`card ${mobileTab === 'budget' ? '' : 'desktop-only'}`}>
        <div className="row">
          <div>
            <h2 className="h3">Food Budget Allocation</h2>
            <div className="muted">{status.periodLabel}</div>
          </div>
          <span className={`badge ${badgeClass}`}>{badgeLabel}</span>
        </div>

        <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
          <div className="subcard">
            <span className="kpi-label">Allocated</span>
            <strong className="kpi-value">
              {formatMoney(status.allocatedMinor, settings.currencySymbol)}
            </strong>
          </div>
          <div className="subcard">
            <span className="kpi-label">Spent on Food</span>
            <strong className="kpi-value">
              {formatMoney(status.spentMinor, settings.currencySymbol)}
            </strong>
          </div>
          <div className="subcard">
            <span className="kpi-label">Remaining</span>
            <strong
              className="kpi-value"
              style={{
                color:
                  status.remainingMinor < 0
                    ? 'var(--error)'
                    : status.allocatedMinor > 0
                      ? 'var(--success)'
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
            className={`progress-fill ${
              status.remainingMinor < 0
                ? 'progress-fill--bad'
                : status.percentUsed >= 80
                  ? 'progress-fill--warn'
                  : 'progress-fill--good'
            }`}
            style={{ width: `${progressWidth}%` }}
          />
        </div>

        <form className="row" style={{ alignItems: 'flex-end' }} onSubmit={handleSaveAllocation}>
          <div className="field" style={{ flex: '1 1 220px' }}>
            <label htmlFor="food-budget-input" className="field-label">
              Set Food Budget ({settings.currencySymbol})
            </label>
            <input
              id="food-budget-input"
              className="input tabular-nums"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              aria-invalid={budgetError ? 'true' : undefined}
              placeholder={`e.g. 8000 (${settings.currencySymbol})`}
              value={budgetText}
              onChange={(e) => setBudgetText(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-nowrap">
            Save Food Budget
          </button>
        </form>

        {budgetError && (
          <div className="banner banner-bad" role="alert">
            {budgetError}
          </div>
        )}
        {budgetFeedback && (
          <div className="banner banner-good" role="status">
            {budgetFeedback}
          </div>
        )}
      </section>

      {lastReceipt && (
        <div className="banner banner-good" role="status">
          <span>
            <strong>Bill {lastReceipt.bill.billNumber} generated.</strong> Deducted{' '}
            {formatMoney(lastReceipt.bill.totalAmountMinor, settings.currencySymbol)} from your food
            budget. Remaining:{' '}
            <strong className="tabular-nums">
              {formatMoney(lastReceipt.remainingAfterMinor, settings.currencySymbol)}
            </strong>
          </span>
          <button
            type="button"
            className="btn btn-nowrap"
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

      <div className={`two-col-grid ${mobileTab === 'order' ? '' : 'desktop-only'}`}>
        <section className="card">
          <div className="row">
            <div>
              <h2 className="h3">Select Food Items</h2>
              <div className="muted">Add items to build your food bill</div>
            </div>
            <button
              type="button"
              className="btn btn-nowrap"
              onClick={() => setShowAddItem((v) => !v)}
            >
              {showAddItem ? 'Close' : '+ New Item'}
            </button>
          </div>

          {showAddItem && (
            <form className="subcard" onSubmit={handleAddFoodItem} noValidate>
              <h3 className="h3">Add Food Item</h3>
              <div className="field">
                <label htmlFor="food-item-name" className="field-label">
                  Item name (required)
                </label>
                <input
                  id="food-item-name"
                  className="input"
                  type="text"
                  placeholder="e.g. Masala Dosa"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                />
              </div>
              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="food-item-cat" className="field-label">
                    Category
                  </label>
                  <select
                    id="food-item-cat"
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
                </div>
                <div className="field">
                  <label htmlFor="food-item-price" className="field-label">
                    Price ({settings.currencySymbol})
                  </label>
                  <input
                    id="food-item-price"
                    className="input tabular-nums"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    placeholder="120"
                    value={newItemPriceText}
                    onChange={(e) => setNewItemPriceText(e.target.value)}
                  />
                </div>
              </div>
              {newItemError && (
                <div className="banner banner-bad" role="alert">
                  {newItemError}
                </div>
              )}
              <button type="submit" className="btn btn-primary">
                Add Food Item
              </button>
            </form>
          )}

          <div className="chip-scroll-row" role="group" aria-label="Food categories">
            {FOOD_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={activeCategory === cat}
                className={`chip ${activeCategory === cat ? 'selected' : ''}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredMenuItems.length === 0 ? (
            <div className="subcard">
              <p className="muted" style={{ margin: 0 }}>
                No food items in this category yet. Click &ldquo;+ New Item&rdquo; to add one.
              </p>
            </div>
          ) : (
            <div className="stack-tight">
              {filteredMenuItems.map((item) => {
                const qty = quantities[item.id] ?? 0;
                return (
                  <div
                    key={item.id}
                    className="list-item list-item-row"
                    style={qty > 0 ? { background: 'var(--selected-bg)', borderColor: 'var(--primary)' } : undefined}
                  >
                    <div className="list-item-main">
                      <div>
                        <strong>{item.name}</strong>{' '}
                        <span className="muted">({item.category})</span>
                      </div>
                      <div className="muted tabular-nums">
                        {formatMoney(item.priceMinor, settings.currencySymbol)}
                      </div>
                    </div>
                    <div className="list-item-actions">
                      {qty === 0 ? (
                        <button
                          type="button"
                          className="btn btn-primary btn-nowrap"
                          onClick={() => updateQty(item.id, 1)}
                          aria-label={`Add ${item.name} to bill`}
                        >
                          + Add
                        </button>
                      ) : (
                        <div className="btn-group" role="group" aria-label={`${item.name} quantity`} style={{ gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-icon"
                            onClick={() => updateQty(item.id, -1)}
                            aria-label={`Decrease ${item.name} quantity`}
                          >
                            −
                          </button>
                          <strong className="tabular-nums" style={{ minWidth: 24, textAlign: 'center' }}>
                            {qty}
                          </strong>
                          <button
                            type="button"
                            className="btn btn-icon"
                            onClick={() => updateQty(item.id, 1)}
                            aria-label={`Increase ${item.name} quantity`}
                          >
                            +
                          </button>
                        </div>
                      )}
                      {confirmDeleteItemId === item.id ? (
                        <div className="btn-group" style={{ gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-danger"
                            onClick={() => {
                              onDeleteMenuItem(item.id);
                              setConfirmDeleteItemId(null);
                            }}
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            className="btn"
                            onClick={() => setConfirmDeleteItemId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-danger-outline"
                          onClick={() => setConfirmDeleteItemId(item.id)}
                          aria-label={`Remove ${item.name}`}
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

        <section id="food-bill-builder" className="card">
          <div className="row">
            <h2 className="h3">Generate Food Bill</h2>
            {selectedLineItems.length > 0 && (
              <button
                type="button"
                className="btn"
                onClick={() => setQuantities({})}
              >
                Clear Selection
              </button>
            )}
          </div>

          {selectedLineItems.length === 0 ? (
            <div className="subcard">
              <p className="muted" style={{ margin: 0 }}>
                Select one or more food items to preview your bill and automatically deduct the
                amount from your allocated food budget.
              </p>
            </div>
          ) : (
            <>
              <div className="stack-tight">
                {selectedLineItems.map((line) => (
                  <div key={line.itemId} className="list-item list-item-row">
                    <span>
                      {line.name} × {line.quantity}
                    </span>
                    <strong className="tabular-nums">
                      {formatMoney(line.lineTotalMinor, settings.currencySymbol)}
                    </strong>
                  </div>
                ))}
              </div>

              <div className="subcard">
                <div className="row">
                  <span>Bill Total</span>
                  <strong className="tabular-nums">
                    {formatMoney(billTotalMinor, settings.currencySymbol)}
                  </strong>
                </div>
                <div className="row">
                  <span className="muted">Current Food Budget Left</span>
                  <span className="tabular-nums">
                    {formatMoney(status.remainingMinor, settings.currencySymbol)}
                  </span>
                </div>
                <div className="row">
                  <span className="muted">After Generating Bill</span>
                  <strong
                    className="tabular-nums"
                    style={{
                      color: remainingAfterBillMinor < 0 ? 'var(--error)' : 'var(--success)',
                    }}
                  >
                    {formatMoney(remainingAfterBillMinor, settings.currencySymbol)}
                  </strong>
                </div>
              </div>

              {status.allocatedMinor === 0 && (
                <div className="banner banner-warn">
                  No food budget allocated yet. You can still generate this bill, or allocate a
                  food budget above first.
                </div>
              )}

              {status.allocatedMinor > 0 && remainingAfterBillMinor < 0 && (
                <div className="banner banner-warn">
                  This bill exceeds your remaining food budget by{' '}
                  {formatMoney(Math.abs(remainingAfterBillMinor), settings.currencySymbol)}.
                </div>
              )}

              <div className="field">
                <span className="field-label">Payday Bucket</span>
                <div className="segmented" role="group" aria-label="Payday Bucket">
                  {(['Needs', 'Wants'] as SpendBucket[]).map((bucket) => (
                    <button
                      key={bucket}
                      type="button"
                      className={`segmented-btn ${billBucket === bucket ? 'active' : ''}`}
                      aria-pressed={billBucket === bucket}
                      onClick={() => setBillBucket(bucket)}
                    >
                      {bucket}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label htmlFor="food-bill-note" className="field-label">
                  Bill Note (optional)
                </label>
                <input
                  id="food-bill-note"
                  className="input"
                  type="text"
                  placeholder="e.g. Office lunch"
                  value={billNote}
                  onChange={(e) => setBillNote(e.target.value)}
                />
              </div>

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
      </div>

      {mobileTab === 'order' && selectedLineItems.length > 0 && (
        <div className="sticky-bill-bar" role="region" aria-label="Current food bill summary">
          <div>
            <div className="caption">{selectedLineItems.length} item(s) selected</div>
            <strong className="tabular-nums">
              {formatMoney(billTotalMinor, settings.currencySymbol)}
            </strong>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm btn-nowrap"
            onClick={() =>
              document.getElementById('food-bill-builder')?.scrollIntoView({ behavior: 'smooth' })
            }
          >
            Review &amp; Bill
          </button>
        </div>
      )}

      <section className={`card ${mobileTab === 'budget' ? '' : 'desktop-only'}`}>
        <h2 className="h3">Generated Food Bills</h2>
        {sortedBills.length === 0 ? (
          <div className="subcard">
            <p className="muted" style={{ margin: 0 }}>
              No food bills generated yet.
            </p>
          </div>
        ) : (
          <div className="stack-tight">
            {sortedBills.map((bill) => {
              const lines = parseFoodBillItems(bill.itemsJson);
              return (
                <div key={bill.id} className="list-item list-item-row">
                  <div className="list-item-main">
                    <div className="btn-group" style={{ gap: 8 }}>
                      <strong>{bill.billNumber}</strong>
                      <span className="badge">{bill.bucket}</span>
                      <span className="muted tabular-nums">
                        {formatDate(bill.billDate, settings.dateFormat)}
                      </span>
                    </div>
                    <div className="muted">
                      {lines.map((l) => `${l.name} ×${l.quantity}`).join(', ')}
                      {bill.note ? ` · ${bill.note}` : ''}
                    </div>
                  </div>
                  <div className="list-item-actions">
                    <strong className="tabular-nums">
                      {formatMoney(bill.totalAmountMinor, settings.currencySymbol)}
                    </strong>
                    <button
                      type="button"
                      className="btn btn-nowrap"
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
                      <div className="btn-group" style={{ gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-danger btn-nowrap"
                          onClick={() => {
                            onDeleteBill(bill);
                            setConfirmDeleteBillId(null);
                          }}
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          className="btn btn-nowrap"
                          onClick={() => setConfirmDeleteBillId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-nowrap"
                        onClick={() => setConfirmDeleteBillId(bill.id)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
