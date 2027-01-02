import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import {
  ActionButton,
  Badge,
  Card,
  EmptyState,
  Field,
  FilterChip,
  ProgressBar,
  StaggeredItem,
} from '../components/ui';
import {
  addDaysIso,
  formatDate,
  formatMoney,
  getMonthlyGoalRequired,
  parseMajorToMinor,
  todayIso,
} from '../domain/finance';
import { useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import type { SavingGoal } from '../types/models';
import { RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';

export function GoalsScreen() {
  const { palette } = useTheme();
  const { settings, activeCycle, goals, addGoal, addGoalProgress, deleteGoal, confirmAction } =
    useAppState();

  const [name, setName] = useState('');
  const [targetText, setTargetText] = useState('');
  const [targetDate, setTargetDate] = useState(todayIso());
  const [linked, setLinked] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [addingGoalId, setAddingGoalId] = useState<string | null>(null);
  const [addAmountText, setAddAmountText] = useState('');

  const sym = settings.currencySymbol;
  const savingsPct = activeCycle?.savingsPercent ?? settings.savingsPercent;

  const handleSubmit = async () => {
    const targetAmountMinor = parseMajorToMinor(targetText);
    if (!name.trim() || targetAmountMinor <= 0) {
      setError('Enter a goal name and target amount greater than 0.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await addGoal({
        name: name.trim(),
        targetAmountMinor,
        targetDate,
        linkedToSavingsShare: linked,
      });
      setName('');
      setTargetText('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddProgress = async (g: SavingGoal) => {
    const minor = parseMajorToMinor(addAmountText);
    if (minor <= 0) return;
    await addGoalProgress(g, minor);
    setAddingGoalId(null);
    setAddAmountText('');
  };

  return (
    <ScreenContainer>
      {activeCycle ? (
        <Card hero>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={[TYPOGRAPHY.label, { color: palette.textMuted }]}>
                This month&apos;s {activeCycle.savingsPercent}% Savings share
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                Allocated from your active payday cycle
              </Text>
            </View>
            <Text style={[TYPOGRAPHY.kpiValue, { color: palette.text }]}>
              {formatMoney(activeCycle.savingsAmountMinor, sym)}
            </Text>
          </View>
        </Card>
      ) : null}

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Your Saving Goals</Text>

        {goals.length === 0 ? (
          <EmptyState
            title="No saving goals yet"
            message="Create a target below to track your monthly savings progress."
          />
        ) : (
          <View style={{ gap: 12 }}>
            {goals.map((g, idx) => {
              const pct =
                g.targetAmountMinor > 0
                  ? Math.min(100, Math.round((g.savedAmountMinor / g.targetAmountMinor) * 100))
                  : 0;
              const monthlyReq = getMonthlyGoalRequired(g, todayIso());
              return (
                <StaggeredItem key={g.id} index={idx}>
                  <View
                    style={[
                      styles.goalCard,
                      { backgroundColor: palette.surfaceElevated, borderColor: palette.borderSubtle },
                    ]}
                  >
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>{g.name}</Text>
                        <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                          Target {formatDate(g.targetDate, settings.dateFormat)} · Need{' '}
                          {formatMoney(monthlyReq, sym)}/mo
                        </Text>
                      </View>
                      <Badge label={`${pct}%`} tone={pct >= 100 ? 'good' : 'primary'} />
                    </View>

                    <ProgressBar
                      ratio={g.targetAmountMinor > 0 ? g.savedAmountMinor / g.targetAmountMinor : 0}
                      tone={pct >= 100 ? 'good' : 'primary'}
                    />

                    <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                      {formatMoney(g.savedAmountMinor, sym)} saved of{' '}
                      {formatMoney(g.targetAmountMinor, sym)}
                    </Text>

                    {addingGoalId === g.id ? (
                      <View style={{ gap: 8 }}>
                        <Field
                          label="Add Saved Amount"
                          prefix={sym}
                          value={addAmountText}
                          onChangeText={setAddAmountText}
                          keyboardType="decimal-pad"
                          placeholder="0.00"
                        />
                        <View style={styles.actionsRow}>
                          <ActionButton
                            label="Save Progress"
                            compact
                            onPress={() => void handleAddProgress(g)}
                            style={{ flex: 1 }}
                          />
                          <ActionButton
                            label="Cancel"
                            variant="outline"
                            compact
                            onPress={() => {
                              setAddingGoalId(null);
                              setAddAmountText('');
                            }}
                          />
                        </View>
                      </View>
                    ) : (
                      <View style={styles.actionsRow}>
                        <ActionButton
                          label="+ Add Saved"
                          compact
                          onPress={() => {
                            setAddingGoalId(g.id);
                            setAddAmountText('');
                          }}
                          style={{ flex: 1 }}
                        />
                        <ActionButton
                          label="Delete"
                          variant="ghost"
                          compact
                          onPress={() =>
                            confirmAction({
                              title: `Delete ${g.name}?`,
                              message: 'This will remove the saving goal.',
                              confirmLabel: 'Delete',
                              destructive: true,
                              onConfirm: () => void deleteGoal(g.id),
                            })
                          }
                        />
                      </View>
                    )}
                  </View>
                </StaggeredItem>
              );
            })}
          </View>
        )}
      </Card>

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Add Saving Goal</Text>
        <Field
          label="Goal Name"
          value={name}
          onChangeText={(t) => {
            setName(t);
            if (error) setError('');
          }}
          placeholder="e.g. Emergency Fund"
        />
        <Field
          label="Target Amount"
          prefix={sym}
          value={targetText}
          onChangeText={(t) => {
            setTargetText(t);
            if (error) setError('');
          }}
          keyboardType="decimal-pad"
          placeholder="0.00"
          error={error}
        />
        <View style={styles.actionsRow}>
          <FilterChip
            label="+30d"
            selected={targetDate === addDaysIso(todayIso(), 30)}
            onPress={() => setTargetDate(addDaysIso(todayIso(), 30))}
          />
          <FilterChip
            label="+90d"
            selected={targetDate === addDaysIso(todayIso(), 90)}
            onPress={() => setTargetDate(addDaysIso(todayIso(), 90))}
          />
          <FilterChip
            label="+1y"
            selected={targetDate === addDaysIso(todayIso(), 365)}
            onPress={() => setTargetDate(addDaysIso(todayIso(), 365))}
          />
        </View>
        <Field
          label="Target Date (YYYY-MM-DD)"
          value={targetDate}
          onChangeText={setTargetDate}
          placeholder="2027-12-31"
        />
        <FilterChip
          label={`Link to ${savingsPct}% Savings share`}
          selected={linked}
          onPress={() => setLinked((v) => !v)}
        />
        <ActionButton
          label="Create Goal"
          loading={submitting}
          onPress={() => void handleSubmit()}
        />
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
  goalCard: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: 12,
    gap: 10,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
});
