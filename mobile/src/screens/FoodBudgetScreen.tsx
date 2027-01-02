import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { TrashIcon } from '../components/Icons';
import { ScreenContainer } from '../components/ScreenContainer';
import {
  AccordionSection,
  ActionButton,
  Badge,
  Card,
  EmptyState,
  Field,
  FilterChip,
  KpiCard,
  SegmentedPills,
} from '../components/ui';
import {
  formatDate,
  formatMoney,
  getFoodBudgetStatus,
  parseFoodBillItems,
  parseMajorToMinor,
} from '../domain/finance';
import { useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import type { SpendBucket } from '../types/models';
import { RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';

const FOOD_CATEGORIES = ['All', 'Meals', 'Drinks', 'Snacks', 'Dining', 'Groceries'] as const;

export function FoodBudgetScreen() {
  const { palette } = useTheme();
  const {
    settings,
    activeCycle,
    spends,
    foodMenuItems,
    foodBills,
    allocateFoodBudget,
    addFoodMenuItem,
    deleteFoodMenuItem,
    generateFoodBill,
    deleteFoodBill,
    confirmAction,
  } = useAppState();

  const sym = settings.currencySymbol;
  const status = getFoodBudgetStatus(settings.foodBudgetMinor, activeCycle, spends);

  const [budgetText, setBudgetText] = useState(
    settings.foodBudgetMinor > 0 ? String(settings.foodBudgetMinor / 100) : '',
  );
  const [budgetError, setBudgetError] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [billBucket, setBillBucket] = useState<SpendBucket>('Needs');
  const [billNote, setBillNote] = useState('');

  const [itemName, setItemName] = useState('');
  const [itemCat, setItemCat] = useState('Meals');
  const [itemPriceText, setItemPriceText] = useState('');
  const [itemError, setItemError] = useState('');

  const filteredItems = useMemo(() => {
    const sorted = [...foodMenuItems].sort((a, b) => a.name.localeCompare(b.name));
    return activeCategory === 'All' ? sorted : sorted.filter((i) => i.category === activeCategory);
  }, [foodMenuItems, activeCategory]);

  const selectedLineItems = useMemo(
    () =>
      foodMenuItems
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
        }),
    [foodMenuItems, quantities],
  );

  const orderTotalMinor = selectedLineItems.reduce((sum, i) => sum + i.lineTotalMinor, 0);

  const handleSaveBudget = async () => {
    const minor = parseMajorToMinor(budgetText);
    if (budgetText.trim() === '' || minor < 0) {
      setBudgetError('Enter a valid food budget (0 or higher).');
      return;
    }
    setBudgetError('');
    await allocateFoodBudget(minor);
  };

  const handleAddMenuItem = async () => {
    const priceMinor = parseMajorToMinor(itemPriceText);
    if (!itemName.trim() || priceMinor <= 0) {
      setItemError('Enter a menu item name and price greater than 0.');
      return;
    }
    setItemError('');
    await addFoodMenuItem({ name: itemName.trim(), category: itemCat, priceMinor });
    setItemName('');
    setItemPriceText('');
  };

  const handleGenerateOrder = () => {
    if (orderTotalMinor <= 0) return;
    generateFoodBill({
      items: selectedLineItems,
      totalAmountMinor: orderTotalMinor,
      bucket: billBucket,
      note: billNote.trim() || null,
    });
    setQuantities({});
    setBillNote('');
  };

  return (
    <ScreenContainer>
      <View style={styles.kpiRow}>
        <KpiCard
          label="Food Budget"
          value={formatMoney(status.allocatedMinor, sym)}
          meta={status.periodLabel}
          style={{ flex: 1 }}
        />
        <KpiCard
          label="Remaining"
          value={formatMoney(status.remainingMinor, sym)}
          meta={`Spent ${formatMoney(status.spentMinor, sym)}`}
          badgeLabel={status.remainingMinor < 0 ? 'Over' : 'On track'}
          badgeTone={status.remainingMinor < 0 ? 'bad' : 'good'}
          style={{ flex: 1 }}
        />
      </View>

      <AccordionSection title="Set Monthly Food Budget" subtitle="Update food allocation">
        <Field
          label="Food Budget"
          prefix={sym}
          value={budgetText}
          onChangeText={setBudgetText}
          keyboardType="decimal-pad"
          error={budgetError}
        />
        <ActionButton label="Save Food Budget" onPress={() => void handleSaveBudget()} />
      </AccordionSection>

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Build Food Bill</Text>
        <View style={styles.chipRow}>
          {FOOD_CATEGORIES.map((cat) => (
            <FilterChip
              key={cat}
              label={cat}
              selected={activeCategory === cat}
              onPress={() => setActiveCategory(cat)}
            />
          ))}
        </View>

        {filteredItems.length === 0 ? (
          <EmptyState
            title="No menu items"
            message="Add your frequent meals or drinks below."
          />
        ) : (
          <View style={{ gap: 8 }}>
            {filteredItems.map((item) => {
              const qty = quantities[item.id] ?? 0;
              return (
                <View
                  key={item.id}
                  style={[
                    styles.menuRow,
                    { backgroundColor: palette.surfaceElevated, borderColor: palette.borderSubtle },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>{item.name}</Text>
                    <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                      {item.category} · {formatMoney(item.priceMinor, sym)}
                    </Text>
                  </View>

                  <View style={styles.qtyGroup}>
                    <ActionButton
                      label="-"
                      variant="outline"
                      compact
                      onPress={() =>
                        setQuantities((prev) => ({ ...prev, [item.id]: Math.max(0, qty - 1) }))
                      }
                    />
                    <Text style={[TYPOGRAPHY.label, { color: palette.text, minWidth: 20, textAlign: 'center' }]}>
                      {qty}
                    </Text>
                    <ActionButton
                      label="+"
                      compact
                      onPress={() => setQuantities((prev) => ({ ...prev, [item.id]: qty + 1 }))}
                    />
                    <Pressable
                      onPress={() =>
                        confirmAction({
                          title: `Remove ${item.name}?`,
                          message: 'Delete this item from your food menu?',
                          confirmLabel: 'Delete',
                          destructive: true,
                          onConfirm: () => void deleteFoodMenuItem(item.id),
                        })
                      }
                      hitSlop={8}
                    >
                      <TrashIcon size={16} color={palette.error} />
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {orderTotalMinor > 0 ? (
          <View style={{ gap: 10 }}>
            <SegmentedPills
              value={billBucket}
              onChange={setBillBucket}
              options={[
                { value: 'Needs', label: 'Needs' },
                { value: 'Wants', label: 'Wants' },
              ]}
            />
            <Field label="Note (optional)" value={billNote} onChangeText={setBillNote} />
            <ActionButton
              label={`Generate Bill · ${formatMoney(orderTotalMinor, sym)}`}
              onPress={handleGenerateOrder}
            />
          </View>
        ) : null}
      </Card>

      <AccordionSection title="Add Menu Item" subtitle="Save dishes & prices for quick billing">
        <Field label="Item Name" value={itemName} onChangeText={setItemName} placeholder="e.g. Veg Thali" />
        <View style={styles.chipRow}>
          {FOOD_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
            <FilterChip key={cat} label={cat} selected={itemCat === cat} onPress={() => setItemCat(cat)} />
          ))}
        </View>
        <Field
          label="Price"
          prefix={sym}
          value={itemPriceText}
          onChangeText={setItemPriceText}
          keyboardType="decimal-pad"
          error={itemError}
        />
        <ActionButton label="Add Menu Item" onPress={() => void handleAddMenuItem()} />
      </AccordionSection>

      {foodBills.length > 0 ? (
        <Card>
          <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Recent Food Bills</Text>
          {foodBills.slice(0, 10).map((b) => {
            const parsed = parseFoodBillItems(b.itemsJson);
            return (
              <View
                key={b.id}
                style={[styles.billRow, { borderBottomColor: palette.borderSubtle }]}
              >
                <View style={{ flex: 1 }}>
                  <View style={styles.titleRow}>
                    <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>{b.billNumber}</Text>
                    <Badge label={b.bucket} tone="secondary" />
                  </View>
                  <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                    {formatDate(b.billDate, settings.dateFormat)} · {parsed.length} items
                  </Text>
                </View>
                <Text style={[TYPOGRAPHY.label, { color: palette.text, fontVariant: ['tabular-nums'] }]}>
                  {formatMoney(b.totalAmountMinor, sym)}
                </Text>
                <Pressable
                  onPress={() =>
                    confirmAction({
                      title: 'Delete food bill?',
                      message: `Delete ${b.billNumber}? This also removes the linked spend entry.`,
                      confirmLabel: 'Delete',
                      destructive: true,
                      onConfirm: () => void deleteFoodBill(b),
                    })
                  }
                  hitSlop={8}
                >
                  <TrashIcon size={16} color={palette.error} />
                </Pressable>
              </View>
            );
          })}
        </Card>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  kpiRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  menuRow: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  qtyGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  billRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
