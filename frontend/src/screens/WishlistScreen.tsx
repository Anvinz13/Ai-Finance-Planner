import { useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  formatDate,
  formatMoney,
  getCycleRemainingNeedsAndWants,
  parseMajorToMinor,
} from '../domain/finance';
import type {
  PaydayCycle,
  SpendBucket,
  SpendEntry,
  UserSettings,
  WishlistItem,
  WishlistPriority,
} from '../types/models';

interface Props {
  settings: UserSettings;
  activeCycle: PaydayCycle | null;
  spends: SpendEntry[];
  wishlistItems: WishlistItem[];
  onAddWishlistItem: (input: {
    name: string;
    category: string;
    estimatedPriceMinor: number;
    bucket: SpendBucket;
    priority: WishlistPriority;
    storeOrLink: string | null;
    note: string | null;
  }) => void;
  onUpdateWishlistItem: (
    item: WishlistItem,
    updates: {
      name: string;
      category: string;
      estimatedPriceMinor: number;
      bucket: SpendBucket;
      priority: WishlistPriority;
      storeOrLink: string | null;
      note: string | null;
    },
  ) => void;
  onMarkPurchased: (item: WishlistItem) => void;
  onDeleteWishlistItem: (item: WishlistItem) => void;
}

const WISHLIST_CATEGORIES = [
  'Shopping',
  'Gadgets',
  'Clothing',
  'Home',
  'Gifts',
  'Fitness',
  'Other',
];

const PRIORITIES: WishlistPriority[] = ['High', 'Medium', 'Low'];

const PRIORITY_ORDER: Record<WishlistPriority, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

export function WishlistScreen({
  settings,
  activeCycle,
  spends,
  wishlistItems,
  onAddWishlistItem,
  onUpdateWishlistItem,
  onMarkPurchased,
  onDeleteWishlistItem,
}: Props) {
  const [name, setName] = useState('');
  const [priceText, setPriceText] = useState('');
  const [category, setCategory] = useState('Shopping');
  const [bucket, setBucket] = useState<SpendBucket>('Wants');
  const [priority, setPriority] = useState<WishlistPriority>('Medium');
  const [storeOrLink, setStoreOrLink] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [statusFilter, setStatusFilter] = useState<'pending' | 'purchased' | 'all'>('pending');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | WishlistPriority>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPriceText, setEditPriceText] = useState('');
  const [editCategory, setEditCategory] = useState('Shopping');
  const [editBucket, setEditBucket] = useState<SpendBucket>('Wants');
  const [editPriority, setEditPriority] = useState<WishlistPriority>('Medium');
  const [editStoreOrLink, setEditStoreOrLink] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editError, setEditError] = useState('');

  const [pendingDeleteItem, setPendingDeleteItem] = useState<WishlistItem | null>(null);

  const pendingItems = useMemo(
    () => wishlistItems.filter((w) => !w.isPurchased),
    [wishlistItems],
  );
  const purchasedItems = useMemo(
    () => wishlistItems.filter((w) => w.isPurchased),
    [wishlistItems],
  );

  const totalPendingMinor = useMemo(
    () => pendingItems.reduce((sum, w) => sum + w.estimatedPriceMinor, 0),
    [pendingItems],
  );

  const { wantsLeftMinor, needsLeftMinor } = useMemo(
    () => getCycleRemainingNeedsAndWants(activeCycle, spends),
    [activeCycle, spends],
  );

  const affordablePendingCount = useMemo(() => {
    if (!activeCycle) return 0;
    return pendingItems.filter((item) => {
      const remaining = item.bucket === 'Wants' ? wantsLeftMinor : needsLeftMinor;
      return item.estimatedPriceMinor <= remaining;
    }).length;
  }, [activeCycle, needsLeftMinor, pendingItems, wantsLeftMinor]);

  const hasActiveFilters = priorityFilter !== 'ALL' || searchQuery.trim().length > 0;

  const visibleItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const base =
      statusFilter === 'pending'
        ? pendingItems
        : statusFilter === 'purchased'
          ? purchasedItems
          : wishlistItems;

    return base
      .filter((item) => {
        if (priorityFilter !== 'ALL' && item.priority !== priorityFilter) return false;
        if (!query) return true;
        return (
          item.name.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query) ||
          (item.storeOrLink?.toLowerCase().includes(query) ?? false) ||
          (item.note?.toLowerCase().includes(query) ?? false)
        );
      })
      .sort((a, b) => {
        if (a.isPurchased !== b.isPurchased) return a.isPurchased ? 1 : -1;
        const pDiff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
        if (pDiff !== 0) return pDiff;
        return b.updatedAtUtc.localeCompare(a.updatedAtUtc);
      });
  }, [priorityFilter, purchasedItems, pendingItems, searchQuery, statusFilter, wishlistItems]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Enter an item name.');
      setSuccessMsg('');
      return;
    }

    const estimatedPriceMinor = parseMajorToMinor(priceText);
    if (estimatedPriceMinor <= 0) {
      setError('Enter an estimated price greater than 0.');
      setSuccessMsg('');
      return;
    }

    setError('');
    onAddWishlistItem({
      name: trimmedName,
      category,
      estimatedPriceMinor,
      bucket,
      priority,
      storeOrLink: storeOrLink.trim() || null,
      note: note.trim() || null,
    });

    setSuccessMsg(`Added "${trimmedName}" to your shopping wishlist.`);
    setName('');
    setPriceText('');
    setStoreOrLink('');
    setNote('');
  };

  const startEdit = (item: WishlistItem) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditPriceText((item.estimatedPriceMinor / 100).toFixed(2));
    setEditCategory(item.category);
    setEditBucket(item.bucket);
    setEditPriority(item.priority);
    setEditStoreOrLink(item.storeOrLink ?? '');
    setEditNote(item.note ?? '');
    setEditError('');
  };

  const handleSaveEdit = (e: React.FormEvent, item: WishlistItem) => {
    e.preventDefault();
    const trimmedName = editName.trim();
    if (!trimmedName) {
      setEditError('Enter an item name.');
      return;
    }
    const estimatedPriceMinor = parseMajorToMinor(editPriceText);
    if (estimatedPriceMinor <= 0) {
      setEditError('Enter an estimated price greater than 0.');
      return;
    }
    setEditError('');
    onUpdateWishlistItem(item, {
      name: trimmedName,
      category: editCategory,
      estimatedPriceMinor,
      bucket: editBucket,
      priority: editPriority,
      storeOrLink: editStoreOrLink.trim() || null,
      note: editNote.trim() || null,
    });
    setEditingId(null);
  };

  const isUrl = (val: string) => /^https?:\/\//i.test(val);

  return (
    <div className="stack-lg">
      <section className="card">
        <div className="row">
          <div>
            <h2 className="h3">Shopping Wishlist</h2>
            <div className="muted tabular-nums">
              {pendingItems.length} pending · {purchasedItems.length} purchased
              {activeCycle && pendingItems.length > 0
                ? ` · ${affordablePendingCount} fit in current cycle budget`
                : ''}
            </div>
          </div>
          <span className="badge badge-secondary">Planned Buys</span>
        </div>

        <div className="kpi-grid">
          <div className="subcard">
            <span className="kpi-label">Pending Total</span>
            <strong className="kpi-value tabular-nums">
              {formatMoney(totalPendingMinor, settings.currencySymbol)}
            </strong>
          </div>
          <div className="subcard">
            <span className="kpi-label">Cycle Wants Left</span>
            <strong className="kpi-value tabular-nums">
              {activeCycle
                ? formatMoney(wantsLeftMinor, settings.currencySymbol)
                : 'No cycle'}
            </strong>
          </div>
          <div className="subcard">
            <span className="kpi-label">Cycle Needs Left</span>
            <strong className="kpi-value tabular-nums">
              {activeCycle
                ? formatMoney(needsLeftMinor, settings.currencySymbol)
                : 'No cycle'}
            </strong>
          </div>
        </div>
      </section>

      <div className="workbench-split">
        <form className="card" onSubmit={handleSubmit} noValidate>
          <h2 className="h3">Add Wishlist Item</h2>

          <div className="field">
            <label htmlFor="wl-name" className="field-label">
              Item name (required)
            </label>
            <input
              id="wl-name"
              className="input"
              type="text"
              required
              aria-invalid={error && !name.trim() ? 'true' : undefined}
              aria-describedby={error ? 'wl-form-error' : undefined}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. Running Shoes, Mechanical Keyboard"
            />
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="wl-price" className="field-label">
                Estimated price (required)
              </label>
              <div
                className={`input-unit-group ${
                  error && parseMajorToMinor(priceText) <= 0 ? 'is-invalid' : ''
                }`}
              >
                <span className="input-unit-slot" aria-hidden="true">
                  {settings.currencySymbol}
                </span>
                <input
                  id="wl-price"
                  className="input tabular-nums"
                  type="number"
                  step="0.01"
                  min="0.01"
                  inputMode="decimal"
                  required
                  aria-invalid={error && parseMajorToMinor(priceText) <= 0 ? 'true' : undefined}
                  aria-describedby={error ? 'wl-form-error' : undefined}
                  value={priceText}
                  onChange={(e) => {
                    setPriceText(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="0.00"
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="wl-bucket" className="field-label">
                Budget bucket
              </label>
              <select
                id="wl-bucket"
                className="input"
                value={bucket}
                onChange={(e) => setBucket(e.target.value as SpendBucket)}
              >
                <option value="Wants">Wants</option>
                <option value="Needs">Needs</option>
              </select>
            </div>
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="wl-priority" className="field-label">
                Priority
              </label>
              <select
                id="wl-priority"
                className="input"
                value={priority}
                onChange={(e) => setPriority(e.target.value as WishlistPriority)}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="wl-category" className="field-label">
                Category
              </label>
              <select
                id="wl-category"
                className="input"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {WISHLIST_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="wl-store" className="field-label">
              Store or link (optional)
            </label>
            <input
              id="wl-store"
              className="input"
              type="text"
              value={storeOrLink}
              onChange={(e) => setStoreOrLink(e.target.value)}
              placeholder="e.g. Amazon, Decathlon, or https://..."
            />
          </div>

          <div className="field">
            <label htmlFor="wl-note" className="field-label">
              Note (optional)
            </label>
            <input
              id="wl-note"
              className="input"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Wait for sale, size, gift idea, etc."
            />
          </div>

          {error && (
            <div id="wl-form-error" className="banner banner-bad" role="alert">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="banner banner-good" role="status">
              {successMsg}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-block-mobile">
            Add to Wishlist
          </button>
        </form>

        <section className="card">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2 className="h3">Wishlist Items</h2>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-sm ${statusFilter === 'pending' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setStatusFilter('pending')}
              >
                Pending ({pendingItems.length})
              </button>
              <button
                type="button"
                className={`btn btn-sm ${statusFilter === 'purchased' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setStatusFilter('purchased')}
              >
                Purchased ({purchasedItems.length})
              </button>
              <button
                type="button"
                className={`btn btn-sm ${statusFilter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setStatusFilter('all')}
              >
                All ({wishlistItems.length})
              </button>
            </div>
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="wl-search" className="field-label">
                Search items
              </label>
              <input
                id="wl-search"
                className="input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Name, store, category..."
              />
            </div>
            <div className="field">
              <label htmlFor="wl-priority-filter" className="field-label">
                Filter by priority
              </label>
              <select
                id="wl-priority-filter"
                className="input"
                value={priorityFilter}
                onChange={(e) =>
                  setPriorityFilter(e.target.value as 'ALL' | WishlistPriority)
                }
              >
                <option value="ALL">All priorities</option>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p} priority
                  </option>
                ))}
              </select>
            </div>
          </div>

          {visibleItems.length === 0 ? (
            <div className="subcard">
              <p className="muted" style={{ margin: 0 }}>
                {hasActiveFilters
                  ? 'No wishlist items match your search or priority filter.'
                  : statusFilter === 'pending'
                    ? 'No pending items yet. Add something you plan to buy.'
                    : statusFilter === 'purchased'
                      ? 'No purchased wishlist items yet.'
                      : 'Your shopping wishlist is empty.'}
              </p>
              {hasActiveFilters && (
                <div style={{ marginTop: 12 }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => {
                      setSearchQuery('');
                      setPriorityFilter('ALL');
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="stack">
              {visibleItems.map((item) => {
                if (editingId === item.id) {
                  return (
                    <form
                      key={item.id}
                      className="subcard stack"
                      onSubmit={(e) => handleSaveEdit(e, item)}
                      noValidate
                    >
                      <div className="field">
                        <label htmlFor={`wl-edit-name-${item.id}`} className="field-label">
                          Item name (required)
                        </label>
                        <input
                          id={`wl-edit-name-${item.id}`}
                          className="input"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          required
                        />
                      </div>

                      <div className="form-row-2">
                        <div className="field">
                          <label htmlFor={`wl-edit-price-${item.id}`} className="field-label">
                            Estimated price
                          </label>
                          <div className="input-unit-group">
                            <span className="input-unit-slot" aria-hidden="true">
                              {settings.currencySymbol}
                            </span>
                            <input
                              id={`wl-edit-price-${item.id}`}
                              className="input tabular-nums"
                              type="number"
                              step="0.01"
                              min="0.01"
                              inputMode="decimal"
                              value={editPriceText}
                              onChange={(e) => setEditPriceText(e.target.value)}
                              required
                            />
                          </div>
                        </div>
                        <div className="field">
                          <label htmlFor={`wl-edit-bucket-${item.id}`} className="field-label">
                            Bucket
                          </label>
                          <select
                            id={`wl-edit-bucket-${item.id}`}
                            className="input"
                            value={editBucket}
                            onChange={(e) => setEditBucket(e.target.value as SpendBucket)}
                          >
                            <option value="Wants">Wants</option>
                            <option value="Needs">Needs</option>
                          </select>
                        </div>
                      </div>

                      <div className="form-row-2">
                        <div className="field">
                          <label htmlFor={`wl-edit-priority-${item.id}`} className="field-label">
                            Priority
                          </label>
                          <select
                            id={`wl-edit-priority-${item.id}`}
                            className="input"
                            value={editPriority}
                            onChange={(e) =>
                              setEditPriority(e.target.value as WishlistPriority)
                            }
                          >
                            {PRIORITIES.map((p) => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="field">
                          <label htmlFor={`wl-edit-cat-${item.id}`} className="field-label">
                            Category
                          </label>
                          <select
                            id={`wl-edit-cat-${item.id}`}
                            className="input"
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value)}
                          >
                            {WISHLIST_CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="form-row-2">
                        <div className="field">
                          <label htmlFor={`wl-edit-store-${item.id}`} className="field-label">
                            Store / link
                          </label>
                          <input
                            id={`wl-edit-store-${item.id}`}
                            className="input"
                            value={editStoreOrLink}
                            onChange={(e) => setEditStoreOrLink(e.target.value)}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor={`wl-edit-note-${item.id}`} className="field-label">
                            Note
                          </label>
                          <input
                            id={`wl-edit-note-${item.id}`}
                            className="input"
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                          />
                        </div>
                      </div>

                      {editError && (
                        <div className="banner banner-bad" role="alert">
                          {editError}
                        </div>
                      )}

                      <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => setEditingId(null)}
                        >
                          Cancel
                        </button>
                        <button type="submit" className="btn btn-sm btn-primary">
                          Save Changes
                        </button>
                      </div>
                    </form>
                  );
                }

                const bucketLeftMinor =
                  item.bucket === 'Wants' ? wantsLeftMinor : needsLeftMinor;
                const overByMinor = item.estimatedPriceMinor - bucketLeftMinor;
                const fitsInBudget = overByMinor <= 0;

                return (
                  <div key={item.id} className="subcard">
                    <div className="row" style={{ alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                      <div style={{ flex: 1, minWidth: 200 }}>
                        <div className="row" style={{ justifyContent: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                          <strong
                            style={{
                              textDecoration: item.isPurchased ? 'line-through' : 'none',
                            }}
                          >
                            {item.name}
                          </strong>
                          <span
                            className={`badge ${
                              item.priority === 'High' ? 'badge-accent' : 'badge-secondary'
                            }`}
                          >
                            {item.priority}
                          </span>
                          <span className="badge badge-secondary">{item.bucket}</span>
                          {item.isPurchased && (
                            <span className="badge badge-good">Purchased</span>
                          )}
                        </div>

                        <div className="muted" style={{ marginTop: 6 }}>
                          <span>{item.category}</span>
                          {item.storeOrLink && (
                            <>
                              {' · '}
                              {isUrl(item.storeOrLink) ? (
                                <a
                                  href={item.storeOrLink}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  Open link
                                </a>
                              ) : (
                                <span>{item.storeOrLink}</span>
                              )}
                            </>
                          )}
                          {' · '}
                          {item.isPurchased && item.purchasedDate
                            ? `Bought ${formatDate(item.purchasedDate, settings.dateFormat)}`
                            : 'Waiting to buy'}
                          {item.note ? ` · ${item.note}` : ''}
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div className="row" style={{ justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
                          {!item.isPurchased && activeCycle && (
                            <span
                              className={`badge tabular-nums ${
                                fitsInBudget ? 'badge-good' : 'badge-warn'
                              }`}
                            >
                              {fitsInBudget
                                ? `Fits in ${item.bucket}`
                                : `Over ${item.bucket} by ${formatMoney(overByMinor, settings.currencySymbol)}`}
                            </span>
                          )}
                          <strong className="tabular-nums">
                            {formatMoney(item.estimatedPriceMinor, settings.currencySymbol)}
                          </strong>
                        </div>

                        <div className="row" style={{ gap: 8, marginTop: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                          {!item.isPurchased && (
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={() => onMarkPurchased(item)}
                            >
                              Buy &amp; Log Spend
                            </button>
                          )}
                          {!item.isPurchased && (
                            <button
                              type="button"
                              className="btn btn-sm btn-secondary"
                              onClick={() => startEdit(item)}
                            >
                              Edit
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-sm btn-secondary"
                            onClick={() => setPendingDeleteItem(item)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={pendingDeleteItem !== null}
        title="Delete wishlist item?"
        message={
          pendingDeleteItem
            ? `Remove "${pendingDeleteItem.name}" from your shopping wishlist? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete Item"
        destructive
        onConfirm={() => {
          if (pendingDeleteItem) {
            onDeleteWishlistItem(pendingDeleteItem);
          }
          setPendingDeleteItem(null);
        }}
        onCancel={() => setPendingDeleteItem(null)}
      />
    </div>
  );
}
