import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import {
  ActionButton,
  Badge,
  Card,
  EmptyState,
  Field,
  KpiCard,
  SegmentedPills,
  StaggeredItem,
} from '../components/ui';
import { formatMoney, parseMajorToMinor } from '../domain/finance';
import { useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import type { SpendBucket, WishlistPriority } from '../types/models';
import { RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';

export function WishlistScreen() {
  const { palette } = useTheme();
  const {
    settings,
    wishlistItems,
    addWishlistItem,
    markWishlistPurchased,
    deleteWishlistItem,
    confirmAction,
  } = useAppState();

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Shopping');
  const [priceText, setPriceText] = useState('');
  const [bucket, setBucket] = useState<SpendBucket>('Wants');
  const [priority, setPriority] = useState<WishlistPriority>('Medium');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const sym = settings.currencySymbol;
  const pending = wishlistItems.filter((w) => !w.isPurchased);
  const pendingTotal = pending.reduce((sum, w) => sum + w.estimatedPriceMinor, 0);

  const handleSubmit = async () => {
    const estimatedPriceMinor = parseMajorToMinor(priceText);
    if (!name.trim() || estimatedPriceMinor <= 0) {
      setError('Enter an item name and estimated price greater than 0.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await addWishlistItem({
        name: name.trim(),
        category: category.trim() || 'Shopping',
        estimatedPriceMinor,
        bucket,
        priority,
        storeOrLink: null,
        note: note.trim() || null,
      });
      setName('');
      setPriceText('');
      setNote('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <KpiCard
        label="Pending Wishlist Total"
        value={formatMoney(pendingTotal, sym)}
        meta={`${pending.length} planned purchase${pending.length === 1 ? '' : 's'}`}
      />

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Add Wishlist Item</Text>
        <Field label="Item Name" value={name} onChangeText={setName} placeholder="e.g. Running Shoes" />
        <Field
          label="Estimated Price"
          prefix={sym}
          value={priceText}
          onChangeText={setPriceText}
          keyboardType="decimal-pad"
          error={error}
        />
        <SegmentedPills
          value={bucket}
          onChange={setBucket}
          options={[
            { value: 'Needs', label: 'Needs' },
            { value: 'Wants', label: 'Wants' },
          ]}
        />
        <SegmentedPills
          value={priority}
          onChange={setPriority}
          options={[
            { value: 'High', label: 'High' },
            { value: 'Medium', label: 'Medium' },
            { value: 'Low', label: 'Low' },
          ]}
        />
        <Field label="Category" value={category} onChangeText={setCategory} />
        <Field label="Note (optional)" value={note} onChangeText={setNote} />
        <ActionButton label="Save to Wishlist" loading={submitting} onPress={() => void handleSubmit()} />
      </Card>

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Planned Purchases</Text>
        {wishlistItems.length === 0 ? (
          <EmptyState title="Wishlist is empty" message="Plan upcoming buys above before spending." />
        ) : (
          <View style={{ gap: 10 }}>
            {wishlistItems.map((w, idx) => (
              <StaggeredItem key={w.id} index={idx}>
                <View
                  style={[
                    styles.itemCard,
                    { backgroundColor: palette.surfaceElevated, borderColor: palette.borderSubtle },
                  ]}
                >
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={styles.titleRow}>
                        <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>{w.name}</Text>
                        <Badge
                          label={w.isPurchased ? 'Purchased' : w.priority}
                          tone={w.isPurchased ? 'good' : w.priority === 'High' ? 'warn' : 'neutral'}
                        />
                      </View>
                      <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                        {w.category} · {w.bucket}
                      </Text>
                    </View>
                    <Text style={[TYPOGRAPHY.h3, { color: palette.text, fontVariant: ['tabular-nums'] }]}>
                      {formatMoney(w.estimatedPriceMinor, sym)}
                    </Text>
                  </View>

                  <View style={styles.actionsRow}>
                    {!w.isPurchased ? (
                      <ActionButton
                        label="Mark Purchased"
                        compact
                        onPress={() => void markWishlistPurchased(w)}
                        style={{ flex: 1 }}
                      />
                    ) : null}
                    <ActionButton
                      label="Delete"
                      variant="ghost"
                      compact
                      onPress={() =>
                        confirmAction({
                          title: `Delete ${w.name}?`,
                          message: 'Remove this item from your wishlist?',
                          confirmLabel: 'Delete',
                          destructive: true,
                          onConfirm: () => void deleteWishlistItem(w),
                        })
                      }
                    />
                  </View>
                </View>
              </StaggeredItem>
            ))}
          </View>
        )}
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  itemCard: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: 12,
    gap: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  actionsRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
});
