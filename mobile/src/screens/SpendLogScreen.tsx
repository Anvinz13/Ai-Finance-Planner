import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import {
  AccordionSection,
  ActionButton,
  Badge,
  Card,
  EmptyState,
  Field,
  FilterChip,
  SegmentedPills,
  StaggeredItem,
} from '../components/ui';
import { TrashIcon } from '../components/Icons';
import {
  loadCustomSpendPresets,
  saveCustomSpendPresets,
  type CustomSpendPreset,
} from '../db/localDb';
import {
  addDaysIso,
  formatDate,
  formatMoney,
  parseMajorToMinor,
  todayIso,
} from '../domain/finance';
import { useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import type { SpendBucket } from '../types/models';
import { generateId } from '../utils/id';
import { RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';

const PRESET_ITEMS: { label: string; bucket: SpendBucket }[] = [
  { label: 'Food', bucket: 'Wants' },
  { label: 'Coffee / Tea', bucket: 'Wants' },
  { label: 'Groceries', bucket: 'Needs' },
  { label: 'Petrol', bucket: 'Needs' },
  { label: 'Transport', bucket: 'Needs' },
  { label: 'Cab / Auto', bucket: 'Needs' },
  { label: 'Shopping', bucket: 'Wants' },
  { label: 'Health', bucket: 'Needs' },
  { label: 'Medicine', bucket: 'Needs' },
  { label: 'Recharge', bucket: 'Needs' },
  { label: 'Bills', bucket: 'Needs' },
  { label: 'Fun', bucket: 'Wants' },
];

const MORE_PRESET_ITEMS: { label: string; bucket: SpendBucket }[] = [
  { label: 'Rent / Home', bucket: 'Needs' },
  { label: 'Electricity', bucket: 'Needs' },
  { label: 'Water', bucket: 'Needs' },
  { label: 'Internet / WiFi', bucket: 'Needs' },
  { label: 'Movies / OTT', bucket: 'Wants' },
  { label: 'Clothes', bucket: 'Wants' },
  { label: 'Salon', bucket: 'Wants' },
  { label: 'Gym / Fitness', bucket: 'Needs' },
  { label: 'Repair', bucket: 'Needs' },
  { label: 'Pets', bucket: 'Needs' },
  { label: 'Books / Study', bucket: 'Needs' },
  { label: 'Gifts', bucket: 'Wants' },
  { label: 'Travel', bucket: 'Wants' },
  { label: 'Snacks', bucket: 'Wants' },
  { label: 'Music', bucket: 'Wants' },
  { label: 'Other', bucket: 'Wants' },
];

export function SpendLogScreen() {
  const { palette } = useTheme();
  const {
    settings,
    spends,
    spendTemplates,
    addSpend,
    deleteSpend,
    logNoSpendToday,
    useSpendTemplate,
    saveSpendTemplate,
    deleteSpendTemplate,
    confirmAction,
  } = useAppState();

  const [selectedLabel, setSelectedLabel] = useState('Food');
  const [bucket, setBucket] = useState<SpendBucket>('Wants');
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [datePreset, setDatePreset] = useState<'today' | 'yesterday' | 'custom'>('today');
  const [customDate, setCustomDate] = useState(todayIso());
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [bucketFilter, setBucketFilter] = useState<'All' | SpendBucket>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showMorePresets, setShowMorePresets] = useState(false);
  const [customPresets, setCustomPresets] = useState<CustomSpendPreset[]>([]);
  const [newPresetLabel, setNewPresetLabel] = useState('');
  const [newPresetBucket, setNewPresetBucket] = useState<SpendBucket>('Wants');

  useEffect(() => {
    void loadCustomSpendPresets().then(setCustomPresets);
  }, []);

  const handleAddCustomPreset = async () => {
    const trimmed = newPresetLabel.trim();
    if (!trimmed) return;
    const next = [...customPresets, { id: generateId(), label: trimmed, bucket: newPresetBucket }];
    setCustomPresets(next);
    await saveCustomSpendPresets(next);
    setSelectedLabel(trimmed);
    setBucket(newPresetBucket);
    setNewPresetLabel('');
  };

  const handleDeleteCustomPreset = async (id: string) => {
    const next = customPresets.filter((p) => p.id !== id);
    setCustomPresets(next);
    await saveCustomSpendPresets(next);
  };

  const sym = settings.currencySymbol;
  const resolvedDate =
    datePreset === 'today'
      ? todayIso()
      : datePreset === 'yesterday'
        ? addDaysIso(todayIso(), -1)
        : customDate;

  const handleSelectPreset = (label: string, defaultBucket: SpendBucket) => {
    setSelectedLabel(label);
    setBucket(defaultBucket);
  };

  const handleSubmit = async () => {
    const amountMinor = parseMajorToMinor(amountText);
    if (amountMinor <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await addSpend({
        amountMinor,
        bucket,
        category: selectedLabel,
        note: note.trim() || null,
        spendDate: resolvedDate,
      });
      setAmountText('');
      setNote('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAsTemplate = async () => {
    const amountMinor = parseMajorToMinor(amountText);
    if (amountMinor <= 0) {
      setError('Enter an amount first to save a quick template.');
      return;
    }
    setError('');
    await saveSpendTemplate({
      name: note.trim() || selectedLabel,
      amountMinor,
      bucket,
      category: selectedLabel,
      note: note.trim() || null,
    });
  };

  const filteredSpends = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...spends]
      .filter((s) => !s.isDeleted)
      .filter((s) => (bucketFilter === 'All' ? true : s.bucket === bucketFilter))
      .filter((s) =>
        q
          ? s.category.toLowerCase().includes(q) || (s.note ?? '').toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => {
        const cmp = b.spendDate.localeCompare(a.spendDate);
        return cmp !== 0 ? cmp : b.createdAtUtc.localeCompare(a.createdAtUtc);
      })
      .slice(0, 40);
  }, [spends, bucketFilter, searchQuery]);

  return (
    <ScreenContainer>
      <Card hero>
        <View style={styles.rowBetween}>
          <Text style={[TYPOGRAPHY.h2, { color: palette.text }]}>Log Spend</Text>
          <ActionButton
            label="No Spend Today"
            variant="outline"
            compact
            onPress={() => void logNoSpendToday()}
          />
        </View>

        <View style={styles.chipGrid}>
          {PRESET_ITEMS.map((item) => (
            <FilterChip
              key={item.label}
              label={item.label}
              selected={selectedLabel === item.label}
              onPress={() => handleSelectPreset(item.label, item.bucket)}
            />
          ))}
          {customPresets.map((item) => (
            <FilterChip
              key={item.id}
              label={item.label}
              selected={selectedLabel === item.label}
              onPress={() => handleSelectPreset(item.label, item.bucket)}
            />
          ))}
          {showMorePresets
            ? MORE_PRESET_ITEMS.map((item) => (
                <FilterChip
                  key={item.label}
                  label={item.label}
                  selected={selectedLabel === item.label}
                  onPress={() => handleSelectPreset(item.label, item.bucket)}
                />
              ))
            : null}
        </View>

        <View style={styles.actionRow}>
          <ActionButton
            label={showMorePresets ? 'Less Categories' : `More (${MORE_PRESET_ITEMS.length})`}
            variant="outline"
            compact
            onPress={() => setShowMorePresets((v) => !v)}
          />
        </View>

        <AccordionSection title="Create Custom Category" subtitle="Add your own quick spend label">
          <Field
            label="Category Label"
            value={newPresetLabel}
            onChangeText={setNewPresetLabel}
            placeholder="e.g. Metro, Gym, Milk"
            maxLength={24}
          />
          <SegmentedPills
            value={newPresetBucket}
            onChange={setNewPresetBucket}
            options={[
              { value: 'Needs', label: 'Needs' },
              { value: 'Wants', label: 'Wants' },
            ]}
          />
          <ActionButton label="Add Category" compact onPress={() => void handleAddCustomPreset()} />
          {customPresets.length > 0 ? (
            <View style={styles.chipGrid}>
              {customPresets.map((cp) => (
                <ActionButton
                  key={cp.id}
                  label={`Remove ${cp.label}`}
                  variant="ghost"
                  compact
                  onPress={() => void handleDeleteCustomPreset(cp.id)}
                />
              ))}
            </View>
          ) : null}
        </AccordionSection>

        <Field
          label="Amount"
          prefix={sym}
          value={amountText}
          onChangeText={(t) => {
            setAmountText(t);
            if (error) setError('');
          }}
          keyboardType="decimal-pad"
          placeholder="0.00"
          error={error}
        />

        <View style={{ gap: 6 }}>
          <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>Bucket</Text>
          <SegmentedPills
            value={bucket}
            onChange={setBucket}
            options={[
              { value: 'Needs', label: 'Needs' },
              { value: 'Wants', label: 'Wants' },
            ]}
          />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>Date</Text>
          <SegmentedPills
            value={datePreset}
            onChange={setDatePreset}
            options={[
              { value: 'today', label: 'Today' },
              { value: 'yesterday', label: 'Yesterday' },
              { value: 'custom', label: 'Custom' },
            ]}
          />
        </View>

        {datePreset === 'custom' ? (
          <Field
            label="Custom Date (YYYY-MM-DD)"
            value={customDate}
            onChangeText={setCustomDate}
            placeholder="2027-01-02"
          />
        ) : null}

        <Field
          label="Note (optional)"
          value={note}
          onChangeText={setNote}
          placeholder="e.g. Lunch with team"
        />

        <View style={styles.actionRow}>
          <ActionButton
            label="Save Spend"
            loading={submitting}
            onPress={() => void handleSubmit()}
            style={{ flex: 1 }}
          />
          <ActionButton
            label="Save Template"
            variant="outline"
            onPress={() => void handleSaveAsTemplate()}
          />
        </View>
      </Card>

      {spendTemplates.length > 0 ? (
        <AccordionSection
          title={`Quick Templates (${spendTemplates.length})`}
          subtitle="Tap to log in one tap"
        >
          <View style={styles.chipGrid}>
            {spendTemplates.map((tpl) => (
              <View
                key={tpl.id}
                style={[
                  styles.tplPill,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Pressable
                  onPress={() => void useSpendTemplate(tpl)}
                  style={styles.tplAction}
                >
                  <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>
                    {tpl.name} · {formatMoney(tpl.amountMinor, sym)}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    confirmAction({
                      title: 'Delete template?',
                      message: `Remove "${tpl.name}" template?`,
                      confirmLabel: 'Delete',
                      destructive: true,
                      onConfirm: () => void deleteSpendTemplate(tpl.id),
                    })
                  }
                  style={styles.tplRemove}
                  accessibilityLabel={`Delete ${tpl.name} template`}
                >
                  <TrashIcon size={15} color={palette.error} />
                </Pressable>
              </View>
            ))}
          </View>
        </AccordionSection>
      ) : null}

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Spend History</Text>

        <Field
          label="Search history"
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Filter by category or note..."
        />

        <SegmentedPills
          value={bucketFilter}
          onChange={setBucketFilter}
          options={[
            { value: 'All', label: 'All' },
            { value: 'Needs', label: 'Needs' },
            { value: 'Wants', label: 'Wants' },
          ]}
        />

        {filteredSpends.length === 0 ? (
          <EmptyState
            title="No matching entries"
            message="Log a spend above or clear your filters."
          />
        ) : (
          <View style={{ gap: 10 }}>
            {filteredSpends.map((item, idx) => (
              <StaggeredItem key={item.id} index={idx}>
                <View
                  style={[
                    styles.listItem,
                    { backgroundColor: palette.surfaceElevated, borderColor: palette.borderSubtle },
                  ]}
                >
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={styles.titleRow}>
                      <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>
                        {item.isNoSpend ? 'No Spend Day' : item.category}
                      </Text>
                      <Badge
                        label={item.isNoSpend ? 'Streak' : item.bucket}
                        tone={item.isNoSpend ? 'good' : item.bucket === 'Needs' ? 'secondary' : 'primary'}
                      />
                    </View>
                    <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                      {formatDate(item.spendDate, settings.dateFormat)}
                      {item.note ? ` · ${item.note}` : ''}
                    </Text>
                  </View>

                  <View style={styles.rightCol}>
                    <Text
                      style={[
                        TYPOGRAPHY.label,
                        { color: palette.text, fontVariant: ['tabular-nums'] },
                      ]}
                    >
                      {item.isNoSpend ? '₹0' : formatMoney(item.amountMinor, sym)}
                    </Text>
                    <Pressable
                      onPress={() =>
                        confirmAction({
                          title: 'Delete spend?',
                          message: `Delete ${item.category} (${formatMoney(item.amountMinor, sym)})?`,
                          confirmLabel: 'Delete',
                          destructive: true,
                          onConfirm: () => void deleteSpend(item.id),
                        })
                      }
                      hitSlop={10}
                      accessibilityLabel={`Delete ${item.category}`}
                    >
                      <TrashIcon size={17} color={palette.error} />
                    </Pressable>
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
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  tplPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.pill,
    overflow: 'hidden',
  },
  tplAction: {
    minHeight: 40,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  tplRemove: {
    minHeight: 40,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  listItem: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: 8,
  },
});
