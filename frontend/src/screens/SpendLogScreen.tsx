import { useState, type ReactNode } from 'react';
import {
  BagIcon,
  BillsIcon,
  BoltIcon,
  BookIcon,
  BusIcon,
  CartIcon,
  CloseIcon,
  CoffeeIcon,
  DumbbellIcon,
  FilmIcon,
  FoodIcon,
  GameIcon,
  GiftIcon,
  HeartIcon,
  HomeIcon,
  MusicIcon,
  PawIcon,
  PetrolIcon,
  PhoneIcon,
  PillIcon,
  PlaneIcon,
  PlusIcon,
  ScissorsIcon,
  SearchIcon,
  ShirtIcon,
  SparkleIcon,
  TagIcon,
  TaxiIcon,
  TrashIcon,
  WaterIcon,
  WifiIcon,
  WrenchIcon,
} from '../components/Icons';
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

type SpendIconKey =
  | 'food'
  | 'coffee'
  | 'cart'
  | 'petrol'
  | 'bus'
  | 'taxi'
  | 'bag'
  | 'heart'
  | 'pill'
  | 'game'
  | 'bills'
  | 'home'
  | 'bolt'
  | 'water'
  | 'wifi'
  | 'phone'
  | 'film'
  | 'music'
  | 'shirt'
  | 'scissors'
  | 'dumbbell'
  | 'wrench'
  | 'paw'
  | 'book'
  | 'gift'
  | 'plane'
  | 'sparkle'
  | 'tag';

interface SpendPresetTile {
  id: string;
  label: string;
  bucket: SpendBucket;
  icon: SpendIconKey;
  defaultAmountMinor?: number | null;
  isCustom?: boolean;
}

const ICON_OPTIONS: { key: SpendIconKey; label: string; render: (size?: number) => ReactNode }[] = [
  { key: 'food', label: 'Food', render: (size = 20) => <FoodIcon size={size} /> },
  { key: 'coffee', label: 'Coffee', render: (size = 20) => <CoffeeIcon size={size} /> },
  { key: 'cart', label: 'Groceries', render: (size = 20) => <CartIcon size={size} /> },
  { key: 'petrol', label: 'Petrol', render: (size = 20) => <PetrolIcon size={size} /> },
  { key: 'bus', label: 'Transport', render: (size = 20) => <BusIcon size={size} /> },
  { key: 'taxi', label: 'Cab / Auto', render: (size = 20) => <TaxiIcon size={size} /> },
  { key: 'bag', label: 'Shopping', render: (size = 20) => <BagIcon size={size} /> },
  { key: 'heart', label: 'Health', render: (size = 20) => <HeartIcon size={size} /> },
  { key: 'pill', label: 'Medicine', render: (size = 20) => <PillIcon size={size} /> },
  { key: 'game', label: 'Fun', render: (size = 20) => <GameIcon size={size} /> },
  { key: 'bills', label: 'Bills', render: (size = 20) => <BillsIcon size={size} /> },
  { key: 'home', label: 'Home', render: (size = 20) => <HomeIcon size={size} /> },
  { key: 'bolt', label: 'Electricity', render: (size = 20) => <BoltIcon size={size} /> },
  { key: 'water', label: 'Water', render: (size = 20) => <WaterIcon size={size} /> },
  { key: 'wifi', label: 'Internet', render: (size = 20) => <WifiIcon size={size} /> },
  { key: 'phone', label: 'Recharge', render: (size = 20) => <PhoneIcon size={size} /> },
  { key: 'film', label: 'Movies', render: (size = 20) => <FilmIcon size={size} /> },
  { key: 'music', label: 'Music', render: (size = 20) => <MusicIcon size={size} /> },
  { key: 'shirt', label: 'Clothes', render: (size = 20) => <ShirtIcon size={size} /> },
  { key: 'scissors', label: 'Salon', render: (size = 20) => <ScissorsIcon size={size} /> },
  { key: 'dumbbell', label: 'Gym', render: (size = 20) => <DumbbellIcon size={size} /> },
  { key: 'wrench', label: 'Repair', render: (size = 20) => <WrenchIcon size={size} /> },
  { key: 'paw', label: 'Pets', render: (size = 20) => <PawIcon size={size} /> },
  { key: 'book', label: 'Study', render: (size = 20) => <BookIcon size={size} /> },
  { key: 'gift', label: 'Gifts', render: (size = 20) => <GiftIcon size={size} /> },
  { key: 'plane', label: 'Travel', render: (size = 20) => <PlaneIcon size={size} /> },
  { key: 'sparkle', label: 'Personal', render: (size = 20) => <SparkleIcon size={size} /> },
  { key: 'tag', label: 'Other', render: (size = 20) => <TagIcon size={size} /> },
];

function renderSpendIcon(key: SpendIconKey, size = 20): ReactNode {
  const found = ICON_OPTIONS.find((opt) => opt.key === key);
  return found ? found.render(size) : <TagIcon size={size} />;
}

function resolveCategoryIconKey(category: string, customTiles: SpendPresetTile[]): SpendIconKey {
  const custom = customTiles.find((t) => t.label.toLowerCase() === category.toLowerCase());
  if (custom) return custom.icon;
  const preset = [...PRIMARY_TILES, ...MORE_TILES].find(
    (t) => t.label.toLowerCase() === category.toLowerCase(),
  );
  return preset?.icon ?? 'tag';
}

const PRIMARY_TILES: SpendPresetTile[] = [
  { id: 'preset-food', label: 'Food', bucket: 'Wants', icon: 'food' },
  { id: 'preset-coffee', label: 'Coffee / Tea', bucket: 'Wants', icon: 'coffee' },
  { id: 'preset-groceries', label: 'Groceries', bucket: 'Needs', icon: 'cart' },
  { id: 'preset-petrol', label: 'Petrol', bucket: 'Needs', icon: 'petrol' },
  { id: 'preset-transport', label: 'Transport', bucket: 'Needs', icon: 'bus' },
  { id: 'preset-taxi', label: 'Cab / Auto', bucket: 'Needs', icon: 'taxi' },
  { id: 'preset-shopping', label: 'Shopping', bucket: 'Wants', icon: 'bag' },
  { id: 'preset-health', label: 'Health', bucket: 'Needs', icon: 'heart' },
  { id: 'preset-medicine', label: 'Medicine', bucket: 'Needs', icon: 'pill' },
  { id: 'preset-snacks', label: 'Snacks', bucket: 'Wants', icon: 'coffee' },
  { id: 'preset-recharge', label: 'Recharge', bucket: 'Needs', icon: 'phone' },
  { id: 'preset-fun', label: 'Fun', bucket: 'Wants', icon: 'game' },
];

const MORE_TILES: SpendPresetTile[] = [
  { id: 'more-bills', label: 'Bills', bucket: 'Needs', icon: 'bills' },
  { id: 'more-home', label: 'Rent / Home', bucket: 'Needs', icon: 'home' },
  { id: 'more-electricity', label: 'Electricity', bucket: 'Needs', icon: 'bolt' },
  { id: 'more-water', label: 'Water', bucket: 'Needs', icon: 'water' },
  { id: 'more-wifi', label: 'Internet / WiFi', bucket: 'Needs', icon: 'wifi' },
  { id: 'more-movies', label: 'Movies / OTT', bucket: 'Wants', icon: 'film' },
  { id: 'more-music', label: 'Music', bucket: 'Wants', icon: 'music' },
  { id: 'more-clothes', label: 'Clothes', bucket: 'Wants', icon: 'shirt' },
  { id: 'more-salon', label: 'Salon', bucket: 'Wants', icon: 'scissors' },
  { id: 'more-gym', label: 'Gym / Fitness', bucket: 'Needs', icon: 'dumbbell' },
  { id: 'more-repair', label: 'Repair', bucket: 'Needs', icon: 'wrench' },
  { id: 'more-pets', label: 'Pets', bucket: 'Needs', icon: 'paw' },
  { id: 'more-books', label: 'Books / Study', bucket: 'Needs', icon: 'book' },
  { id: 'more-gifts', label: 'Gifts', bucket: 'Wants', icon: 'gift' },
  { id: 'more-travel', label: 'Travel', bucket: 'Wants', icon: 'plane' },
  { id: 'more-other', label: 'Other', bucket: 'Wants', icon: 'tag' },
];

const FOOD_MEAL_OPTIONS = ['Breakfast', 'Lunch', 'Dinner'] as const;
type FoodMealOption = (typeof FOOD_MEAL_OPTIONS)[number];

const CUSTOM_TILES_STORAGE_KEY = 'afp-custom-spend-tiles';

function loadCustomTiles(): SpendPresetTile[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TILES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SpendPresetTile =>
        typeof item?.id === 'string' &&
        typeof item?.label === 'string' &&
        (item?.bucket === 'Needs' || item?.bucket === 'Wants') &&
        typeof item?.icon === 'string',
    );
  } catch {
    return [];
  }
}

function saveCustomTiles(tiles: SpendPresetTile[]): void {
  try {
    localStorage.setItem(CUSTOM_TILES_STORAGE_KEY, JSON.stringify(tiles));
  } catch {
    // Ignore storage errors
  }
}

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
  const [customTiles, setCustomTiles] = useState<SpendPresetTile[]>(() => loadCustomTiles());
  const [selectedTile, setSelectedTile] = useState<SpendPresetTile>(PRIMARY_TILES[0]);
  const [showMoreTiles, setShowMoreTiles] = useState(false);
  const [showCreateTile, setShowCreateTile] = useState(false);
  const [newTileCaption, setNewTileCaption] = useState('');
  const [newTileIcon, setNewTileIcon] = useState<SpendIconKey>('tag');
  const [newTileBucket, setNewTileBucket] = useState<SpendBucket>('Wants');
  const [newTileAmountText, setNewTileAmountText] = useState('');
  const [newTileError, setNewTileError] = useState('');

  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [foodMeal, setFoodMeal] = useState<FoodMealOption | null>(null);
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

  const isFood = selectedTile.label === 'Food';
  const isPetrol = selectedTile.label === 'Petrol';
  const sortedTemplates = [...spendTemplates].sort(
    (a, b) => b.usageCount - a.usageCount || a.name.localeCompare(b.name),
  );

  const visibleTiles = [
    ...PRIMARY_TILES,
    ...customTiles,
    ...(showMoreTiles ? MORE_TILES : []),
  ];

  const handleSelectTile = (tile: SpendPresetTile) => {
    setSelectedTile(tile);
    if (tile.label !== 'Food') {
      setFoodMeal(null);
    }
    if (tile.defaultAmountMinor && tile.defaultAmountMinor > 0) {
      setAmountText((tile.defaultAmountMinor / 100).toFixed(2).replace(/\.00$/, ''));
    }
    if (error) setError('');
  };

  const handleCreateCustomTile = () => {
    const caption = newTileCaption.trim();
    if (!caption) {
      setNewTileError('Enter a caption for this spend icon.');
      return;
    }
    const defaultAmountMinor = newTileAmountText.trim()
      ? parseMajorToMinor(newTileAmountText)
      : null;
    if (newTileAmountText.trim() && (defaultAmountMinor === null || defaultAmountMinor <= 0)) {
      setNewTileError('Default amount must be greater than 0 or left blank.');
      return;
    }

    const created: SpendPresetTile = {
      id: `custom-${Date.now()}`,
      label: caption,
      bucket: newTileBucket,
      icon: newTileIcon,
      defaultAmountMinor,
      isCustom: true,
    };

    const next = [...customTiles, created];
    setCustomTiles(next);
    saveCustomTiles(next);
    handleSelectTile(created);
    setNewTileCaption('');
    setNewTileAmountText('');
    setNewTileError('');
    setShowCreateTile(false);
  };

  const handleDeleteCustomTile = (id: string) => {
    const next = customTiles.filter((t) => t.id !== id);
    setCustomTiles(next);
    saveCustomTiles(next);
    if (selectedTile.id === id) {
      setSelectedTile(PRIMARY_TILES[0]);
    }
  };

  const buildSpendNote = (): string | null => {
    const trimmedNote = note.trim();
    if (isFood && foodMeal) {
      return trimmedNote ? `${foodMeal} · ${trimmedNote}` : foodMeal;
    }
    return trimmedNote || null;
  };

  const handleSaveNewTemplate = () => {
    const amountMinor = parseMajorToMinor(amountText);
    const resolvedNote = buildSpendNote();
    const resolvedName = tplName.trim() || resolvedNote || selectedTile.label;
    if (amountMinor <= 0) {
      setTplError('Enter an amount above 0 in the form first.');
      return;
    }
    setTplError('');
    onSaveTemplate({
      name: resolvedName,
      amountMinor,
      bucket: selectedTile.bucket,
      category: selectedTile.label,
      note: resolvedNote,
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
      bucket: selectedTile.bucket,
      category: selectedTile.label,
      note: buildSpendNote(),
      spendDate: resolvedLogDate,
      petrolLiters: isPetrol && liters !== null ? Math.round(liters * 100) / 100 : null,
      petrolOdometerKm: isPetrol && odometerKm !== null ? Math.round(odometerKm * 10) / 10 : null,
    });
    setAmountText('');
    setNote('');
    setFoodMeal(null);
    setPetrolLitersText('');
    setPetrolOdoText('');
    setDatePreset(logDatePreset);
    if (logDatePreset === 'custom') {
      setCustomDate(customLogDate);
    }
    setVisibleCount(20);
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
            <div>
              <h2 className="h3">Quick Spend Log</h2>
              <div className="muted">Tap a category or use a 1-tap template below</div>
            </div>
            {isFood && (
            <div className="field">
              <span className="field-label">Meal (optional)</span>
              <div className="segmented" role="group" aria-label="Meal option">
                {FOOD_MEAL_OPTIONS.map((meal) => (
                  <button
                    key={meal}
                    type="button"
                    className={`segmented-btn ${foodMeal === meal ? 'active' : ''}`}
                    aria-pressed={foodMeal === meal}
                    onClick={() => setFoodMeal((prev) => (prev === meal ? null : meal))}
                  >
                    {meal}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isPetrol && (
              <button type="button" className="btn" onClick={onOpenPetrolScreen}>
                Full Petrol Tracker
              </button>
            )}
          </div>

          {sortedTemplates.length > 0 && (
            <div className="spend-quick-templates" aria-label="1-Tap Quick-Add Templates">
              <div className="spend-quick-templates-header">
                <span className="spend-quick-templates-title">1-Tap Quick Add</span>
                <span className="muted" style={{ fontSize: 12 }}>
                  Tap to log instantly
                </span>
              </div>
              <div className="chip-grid">
                {sortedTemplates.map((tpl) => (
                  <div key={tpl.id} className="template-chip">
                    <button
                      type="button"
                      className="template-chip-action"
                      onClick={() => onUseTemplate(tpl)}
                    >
                      + {tpl.name} · {formatMoney(tpl.amountMinor, settings.currencySymbol)}
                    </button>
                    <button
                      type="button"
                      className="template-chip-remove"
                      aria-label={`Delete ${tpl.name} template`}
                      onClick={() => onDeleteTemplate(tpl.id)}
                    >
                      <CloseIcon size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="row" style={{ marginBottom: 8 }}>
              <legend className="field-label" style={{ margin: 0 }}>
                Spend Item (assigns to <span className="badge">{selectedTile.bucket}</span>)
              </legend>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowMoreTiles((v) => !v)}
              >
                {showMoreTiles ? 'Less' : `More (${MORE_TILES.length})`}
              </button>
            </div>

            <div className="spend-tile-grid" role="group" aria-label="Spend icon and caption">
              {visibleTiles.map((tile) => {
                const isSelected = selectedTile.id === tile.id;
                return (
                  <div key={tile.id} className="spend-tile-wrap">
                    <button
                      type="button"
                      className={`spend-tile ${isSelected ? 'selected' : ''}`}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectTile(tile)}
                    >
                      <span className="spend-tile-icon">{renderSpendIcon(tile.icon, 20)}</span>
                      <span className="spend-tile-caption">{tile.label}</span>
                      {tile.defaultAmountMinor && tile.defaultAmountMinor > 0 ? (
                        <span className="spend-tile-sub tabular-nums">
                          {formatMoney(tile.defaultAmountMinor, settings.currencySymbol)}
                        </span>
                      ) : null}
                    </button>
                    {tile.isCustom && (
                      <button
                        type="button"
                        className="spend-tile-remove"
                        aria-label={`Remove custom ${tile.label} tile`}
                        onClick={() => handleDeleteCustomTile(tile.id)}
                      >
                        <CloseIcon size={12} />
                      </button>
                    )}
                  </div>
                );
              })}

              <button
                type="button"
                className="spend-tile spend-tile-dashed"
                aria-expanded={showCreateTile}
                onClick={() => {
                  setNewTileError('');
                  setShowCreateTile((v) => !v);
                }}
              >
                <span className="spend-tile-icon">
                  <PlusIcon size={20} />
                </span>
                <span className="spend-tile-caption">Create</span>
              </button>
            </div>
          </fieldset>

          {showCreateTile && (
            <div className="subcard stack-tight" aria-label="Create custom spend icon and caption">
              <div className="row">
                <strong>Create Custom Spend Icon</strong>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setShowCreateTile(false)}
                >
                  Cancel
                </button>
              </div>

              <div className="field">
                <span className="field-label">Pick an Icon</span>
                <div className="icon-picker-grid" role="group" aria-label="Choose icon">
                  {ICON_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      title={opt.label}
                      aria-label={opt.label}
                      aria-pressed={newTileIcon === opt.key}
                      className={`icon-picker-btn ${newTileIcon === opt.key ? 'selected' : ''}`}
                      onClick={() => setNewTileIcon(opt.key)}
                    >
                      {opt.render(18)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="custom-tile-caption" className="field-label">
                    Caption (required)
                  </label>
                  <input
                    id="custom-tile-caption"
                    className="input"
                    type="text"
                    maxLength={24}
                    placeholder="e.g. Metro, Gym, Milk"
                    value={newTileCaption}
                    onChange={(e) => {
                      setNewTileCaption(e.target.value);
                      if (newTileError) setNewTileError('');
                    }}
                  />
                </div>

                <div className="field">
                  <label htmlFor="custom-tile-amount" className="field-label">
                    Default Amount (optional)
                  </label>
                  <input
                    id="custom-tile-amount"
                    className="input tabular-nums"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    placeholder="e.g. 50"
                    value={newTileAmountText}
                    onChange={(e) => setNewTileAmountText(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <span className="field-label">Budget Bucket</span>
                <div className="segmented" role="group" aria-label="Custom spend bucket">
                  {(['Needs', 'Wants'] as const).map((b) => (
                    <button
                      key={b}
                      type="button"
                      className={`segmented-btn ${newTileBucket === b ? 'active' : ''}`}
                      aria-pressed={newTileBucket === b}
                      onClick={() => setNewTileBucket(b)}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              {newTileError && <div className="error-text">{newTileError}</div>}

              <div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleCreateCustomTile}
                >
                  Save Icon &amp; Caption
                </button>
              </div>
            </div>
          )}

          <div className="field spend-amount-hero">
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

          {isFood && (
            <div className="field">
              <span className="field-label">Meal (optional)</span>
              <div className="segmented" role="group" aria-label="Meal option">
                {FOOD_MEAL_OPTIONS.map((meal) => (
                  <button
                    key={meal}
                    type="button"
                    className={`segmented-btn ${foodMeal === meal ? 'active' : ''}`}
                    aria-pressed={foodMeal === meal}
                    onClick={() => setFoodMeal((prev) => (prev === meal ? null : meal))}
                  >
                    {meal}
                  </button>
                ))}
              </div>
            </div>
          )}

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
              Extra Note (optional — caption is used automatically)
            </label>
            <input
              id="spend-note"
              className="input"
              type="text"
              placeholder="Optional note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="field">
            <span className="field-label">Log Date</span>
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

          <div className="spend-form-actions">
            <button type="submit" className="btn btn-primary btn-block-mobile" style={{ flex: 1 }}>
              Save {selectedTile.label} Spend
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-block-mobile"
              onClick={() => {
                setTplError('');
                setShowTemplateForm((v) => !v);
              }}
            >
              {showTemplateForm ? 'Cancel Template' : '+ Save as 1-Tap Template'}
            </button>
          </div>

          {showTemplateForm && (
            <div className="subcard stack-tight">
              <div className="field">
                <label htmlFor="tpl-name" className="field-label">
                  Template Name (uses current item &amp; amount)
                </label>
                <input
                  id="tpl-name"
                  className="input"
                  type="text"
                  placeholder={`e.g. Morning ${selectedTile.label}`}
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
        </form>
      )}

      <section className="card" aria-labelledby="recent-spends-heading">
        <div className="spend-history-header">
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
              {activeDateLabel}
            </div>
          </div>
          <div className="spend-total-pill">
            <span className="spend-total-label">Total</span>
            <span className="spend-total-value tabular-nums">
              {formatMoney(dayTotalMinor, settings.currencySymbol)}
            </span>
          </div>
        </div>

        <div className="spend-toolbar">
          <div className="spend-toolbar-row">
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

            {dateSpends.length > 0 && (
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
            )}
          </div>

          {datePreset === 'custom' && (
            <div className="field" style={{ maxWidth: 220 }}>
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

          {dateSpends.length > 0 && (
            <div className="spend-search-wrap">
              <label htmlFor="spend-search" className="skip-link">
                Search spends
              </label>
              <span className="spend-search-icon" aria-hidden="true">
                <SearchIcon size={16} />
              </span>
              <input
                id="spend-search"
                className="input spend-search-input"
                type="search"
                placeholder="Search by category or note..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(20);
                }}
              />
            </div>
          )}
        </div>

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
              <div key={s.id} className="spend-row">
                <div className="spend-row-left">
                  <span className="spend-row-icon" aria-hidden="true">
                    {s.isNoSpend ? (
                      <TagIcon size={18} />
                    ) : (
                      renderSpendIcon(resolveCategoryIconKey(s.category, customTiles), 18)
                    )}
                  </span>
                  <div className="spend-row-body">
                    <div className="spend-row-title-line">
                      <span className="spend-row-title">
                        {s.isNoSpend ? 'No Spend Day' : s.category}
                      </span>
                      {!s.isNoSpend && <span className="badge">{s.bucket}</span>}
                    </div>
                    <div className="spend-row-meta tabular-nums">
                      {formatDate(s.spendDate, settings.dateFormat)}
                      {s.note ? ` · ${s.note}` : ''}
                    </div>
                  </div>
                </div>
                <div className="spend-row-right">
                  <span className="spend-row-amount tabular-nums">
                    {s.isNoSpend
                      ? formatMoney(0, settings.currencySymbol)
                      : formatMoney(s.amountMinor, settings.currencySymbol)}
                  </span>
                  <button
                    type="button"
                    className="btn-icon-danger"
                    title={`Delete ${s.isNoSpend ? 'No Spend Day' : s.category}`}
                    aria-label={`Delete ${s.isNoSpend ? 'No Spend Day' : s.category}`}
                    onClick={() => onDeleteSpend(s.id)}
                  >
                    <TrashIcon size={16} />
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
