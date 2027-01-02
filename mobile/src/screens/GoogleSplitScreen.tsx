import React, { useMemo, useState } from 'react';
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
import { formatDate, formatMoney, parseMajorToMinor, todayIso } from '../domain/finance';
import { useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import type { ExpenseSplit, SplitMode, SplitParticipant } from '../types/models';
import { generateId } from '../utils/id';
import { RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';

function parseParticipants(json: string): SplitParticipant[] {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? (parsed as SplitParticipant[]) : [];
  } catch {
    return [];
  }
}

export function GoogleSplitScreen() {
  const { palette } = useTheme();
  const { settings, expenseSplits, addExpenseSplit, updateExpenseSplit, deleteExpenseSplit, confirmAction } =
    useAppState();

  const [title, setTitle] = useState('');
  const [totalText, setTotalText] = useState('');
  const [splitMode, setSplitMode] = useState<SplitMode>('Equal');
  const [friendsText, setFriendsText] = useState('');
  const [error, setError] = useState('');

  const sym = settings.currencySymbol;

  const overview = useMemo(() => {
    let activeCount = 0;
    let settledCount = 0;
    let pendingCollectMinor = 0;

    for (const s of expenseSplits) {
      const parts = parseParticipants(s.participantsJson);
      const unpaid = parts.filter((p) => !p.isSelf && !p.isPaid);
      if (unpaid.length > 0) {
        activeCount += 1;
        pendingCollectMinor += unpaid.reduce((sum, p) => sum + Math.max(0, p.shareMinor - (p.paidMinor ?? 0)), 0);
      } else {
        settledCount += 1;
      }
    }
    return { activeCount, settledCount, pendingCollectMinor };
  }, [expenseSplits]);

  const handleCreateSplit = async () => {
    const totalMinor = parseMajorToMinor(totalText);
    const friendNames = friendsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!title.trim() || totalMinor <= 0 || friendNames.length === 0) {
      setError('Enter a title, total amount, and at least one friend name (comma-separated).');
      return;
    }
    setError('');

    const count = friendNames.length + 1;
    const baseShare = Math.floor(totalMinor / count);
    const remainder = totalMinor - baseShare * count;

    const participants: SplitParticipant[] = [
      {
        id: generateId(),
        name: 'You',
        upiId: null,
        shareMinor: baseShare + remainder,
        paidMinor: baseShare + remainder,
        paidDate: todayIso(),
        isPaid: true,
        isSelf: true,
      },
      ...friendNames.map((name) => ({
        id: generateId(),
        name,
        upiId: null,
        shareMinor: baseShare,
        paidMinor: 0,
        paidDate: null,
        isPaid: false,
        isSelf: false,
      })),
    ];

    const now = new Date().toISOString();
    const split: ExpenseSplit = {
      id: generateId(),
      title: title.trim(),
      totalAmountMinor: totalMinor,
      splitMode,
      paidBy: 'You',
      participantsJson: JSON.stringify(participants),
      sourceType: 'Manual',
      sourceId: null,
      splitDate: todayIso(),
      createdAtUtc: now,
      updatedAtUtc: now,
      isDeleted: false,
    };

    await addExpenseSplit(split);
    setTitle('');
    setTotalText('');
    setFriendsText('');
  };

  const handleTogglePaid = async (split: ExpenseSplit, participantId: string) => {
    const parts = parseParticipants(split.participantsJson).map((p) => {
      if (p.id !== participantId) return p;
      const nextPaid = !p.isPaid;
      return {
        ...p,
        isPaid: nextPaid,
        paidMinor: nextPaid ? p.shareMinor : 0,
        paidDate: nextPaid ? todayIso() : null,
      };
    });
    await updateExpenseSplit({
      ...split,
      participantsJson: JSON.stringify(parts),
      updatedAtUtc: new Date().toISOString(),
    });
  };

  return (
    <ScreenContainer>
      <View style={styles.kpiRow}>
        <KpiCard
          label="Pending to Collect"
          value={formatMoney(overview.pendingCollectMinor, sym)}
          meta={`${overview.activeCount} active splits`}
          style={{ flex: 1 }}
        />
        <KpiCard
          label="Settled"
          value={String(overview.settledCount)}
          meta="All participants paid"
          style={{ flex: 1 }}
        />
      </View>

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>New Expense Split</Text>
        <Field label="Title" value={title} onChangeText={setTitle} placeholder="e.g. Dinner at Cafe" />
        <Field
          label="Total Amount"
          prefix={sym}
          value={totalText}
          onChangeText={setTotalText}
          keyboardType="decimal-pad"
        />
        <Field
          label="Friends (comma-separated)"
          value={friendsText}
          onChangeText={setFriendsText}
          placeholder="e.g. Arjun, Priya"
          error={error}
        />
        <SegmentedPills
          value={splitMode}
          onChange={setSplitMode}
          options={[
            { value: 'Equal', label: 'Equal Split' },
            { value: 'Custom', label: 'Custom' },
          ]}
        />
        <ActionButton label="Create Split" onPress={() => void handleCreateSplit()} />
      </Card>

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Splits</Text>
        {expenseSplits.length === 0 ? (
          <EmptyState title="No splits yet" message="Create a split above to track who owes you." />
        ) : (
          <View style={{ gap: 12 }}>
            {expenseSplits.map((s, idx) => {
              const parts = parseParticipants(s.participantsJson);
              const others = parts.filter((p) => !p.isSelf);
              const allPaid = others.every((p) => p.isPaid);
              return (
                <StaggeredItem key={s.id} index={idx}>
                  <View
                    style={[
                      styles.splitCard,
                      { backgroundColor: palette.surfaceElevated, borderColor: palette.borderSubtle },
                    ]}
                  >
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>{s.title}</Text>
                        <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                          {formatDate(s.splitDate, settings.dateFormat)} · Total{' '}
                          {formatMoney(s.totalAmountMinor, sym)}
                        </Text>
                      </View>
                      <Badge label={allPaid ? 'Settled' : 'Pending'} tone={allPaid ? 'good' : 'warn'} />
                    </View>

                    {others.map((p) => (
                      <View key={p.id} style={styles.partRow}>
                        <Text style={[TYPOGRAPHY.body, { color: palette.text, flex: 1 }]}>
                          {p.name} · {formatMoney(p.shareMinor, sym)}
                        </Text>
                        <ActionButton
                          label={p.isPaid ? 'Paid' : 'Mark Paid'}
                          variant={p.isPaid ? 'outline' : 'primary'}
                          compact
                          onPress={() => void handleTogglePaid(s, p.id)}
                        />
                      </View>
                    ))}

                    <ActionButton
                      label="Delete Split"
                      variant="ghost"
                      compact
                      onPress={() =>
                        confirmAction({
                          title: `Delete ${s.title}?`,
                          message: 'Remove this expense split?',
                          confirmLabel: 'Delete',
                          destructive: true,
                          onConfirm: () => void deleteExpenseSplit(s),
                        })
                      }
                    />
                  </View>
                </StaggeredItem>
              );
            })}
          </View>
        )}
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  kpiRow: { flexDirection: 'row', gap: SPACING.md },
  splitCard: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: 12,
    gap: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  partRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});
