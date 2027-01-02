import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { TrashIcon } from '../components/Icons';
import { ScreenContainer } from '../components/ScreenContainer';
import {
  ActionButton,
  Badge,
  Card,
  EmptyState,
  Field,
  FilterChip,
  KpiCard,
  SegmentedPills,
  StaggeredItem,
} from '../components/ui';
import { formatDate, formatMoney, parseMajorToMinor, todayIso } from '../domain/finance';
import { useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import type { MoneyAdditionBucket } from '../types/models';
import { RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';

const SOURCES = ['Lent Returned', 'Family / Friend', 'Gift', 'Refund', 'Other'] as const;

export function AddMoneyScreen() {
  const { palette } = useTheme();
  const { settings, moneyAdditions, addMoney, deleteMoney, confirmAction } = useAppState();

  const [amountText, setAmountText] = useState('');
  const [source, setSource] = useState<string>('Lent Returned');
  const [fromPerson, setFromPerson] = useState('');
  const [bucket, setBucket] = useState<MoneyAdditionBucket>('Needs');
  const [receivedDate, setReceivedDate] = useState(todayIso());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const sym = settings.currencySymbol;
  const monthKey = todayIso().slice(0, 7);

  const monthTotal = useMemo(
    () =>
      moneyAdditions
        .filter((a) => a.receivedDate.startsWith(monthKey))
        .reduce((sum, a) => sum + a.amountMinor, 0),
    [moneyAdditions, monthKey],
  );

  const handleSubmit = async () => {
    const amountMinor = parseMajorToMinor(amountText);
    if (amountMinor <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await addMoney({
        amountMinor,
        source,
        fromPerson: fromPerson.trim() || null,
        bucket,
        receivedDate,
        note: note.trim() || null,
      });
      setAmountText('');
      setFromPerson('');
      setNote('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <KpiCard
        label="Added This Month"
        value={formatMoney(monthTotal, sym)}
        meta={`${moneyAdditions.length} total recorded additions`}
      />

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Add Money Received</Text>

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
          <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>Source</Text>
          <View style={styles.chipRow}>
            {SOURCES.map((s) => (
              <FilterChip key={s} label={s} selected={source === s} onPress={() => setSource(s)} />
            ))}
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>Add to Budget Bucket</Text>
          <SegmentedPills
            value={bucket}
            onChange={setBucket}
            options={[
              { value: 'Needs', label: 'Needs' },
              { value: 'Wants', label: 'Wants' },
              { value: 'Savings', label: 'Savings' },
            ]}
          />
        </View>

        <Field
          label="From Person (optional)"
          value={fromPerson}
          onChangeText={setFromPerson}
          placeholder="e.g. Rahul"
        />

        <Field
          label="Date (YYYY-MM-DD)"
          value={receivedDate}
          onChangeText={setReceivedDate}
        />

        <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="e.g. Split return" />

        <ActionButton
          label="Add Money"
          loading={submitting}
          onPress={() => void handleSubmit()}
        />
      </Card>

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>History</Text>
        {moneyAdditions.length === 0 ? (
          <EmptyState
            title="No additions yet"
            message="Record returned loans, gifts, or refunds above."
          />
        ) : (
          <View style={{ gap: 10 }}>
            {moneyAdditions.map((m, idx) => (
              <StaggeredItem key={m.id} index={idx}>
                <View
                  style={[
                    styles.itemRow,
                    { backgroundColor: palette.surfaceElevated, borderColor: palette.borderSubtle },
                  ]}
                >
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={styles.titleRow}>
                      <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>{m.source}</Text>
                      <Badge label={m.bucket} tone="secondary" />
                    </View>
                    <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                      {formatDate(m.receivedDate, settings.dateFormat)}
                      {m.fromPerson ? ` · ${m.fromPerson}` : ''}
                      {m.note ? ` · ${m.note}` : ''}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <Text
                      style={[
                        TYPOGRAPHY.label,
                        { color: palette.success, fontVariant: ['tabular-nums'] },
                      ]}
                    >
                      +{formatMoney(m.amountMinor, sym)}
                    </Text>
                    <Pressable
                      onPress={() =>
                        confirmAction({
                          title: 'Delete entry?',
                          message: `Delete +${formatMoney(m.amountMinor, sym)} from ${m.source}?`,
                          confirmLabel: 'Delete',
                          destructive: true,
                          onConfirm: () => void deleteMoney(m.id),
                        })
                      }
                      hitSlop={10}
                    >
                      <TrashIcon size={16} color={palette.error} />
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
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  itemRow: {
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
  },
});
