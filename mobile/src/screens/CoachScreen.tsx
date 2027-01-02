import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { ActionButton, Badge, Card, Field, SubCard } from '../components/ui';
import {
  daysBetweenIso,
  formatMoney,
  getCycleEndDate,
  getCycleRemainingNeedsAndWants,
  getEffectiveTodayLimit,
  parseMajorToMinor,
  todayIso,
} from '../domain/finance';
import { useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import { SPACING, TYPOGRAPHY } from '../theme/tokens';

export function CoachScreen() {
  const { palette } = useTheme();
  const { settings, activeCycle, spends, overrides, moneyAdditions } = useAppState();
  const [affordInput, setAffordInput] = useState('');
  const [answer, setAnswer] = useState('');

  const today = todayIso();
  const sym = settings.currencySymbol;
  const { wantsSpentMinor, wantsLeftMinor, needsLeftMinor } = getCycleRemainingNeedsAndWants(
    activeCycle,
    spends,
    moneyAdditions,
  );
  const { effectiveMinor, spentTodayMinor } = getEffectiveTodayLimit(
    today,
    activeCycle,
    spends,
    settings,
    overrides,
    moneyAdditions,
  );

  const tips: { text: string; tone: 'good' | 'warn' }[] = [];
  if (activeCycle && activeCycle.wantsAmountMinor > 0) {
    const wantsPctUsed = Math.round((wantsSpentMinor / activeCycle.wantsAmountMinor) * 100);
    const daysLeft = Math.max(0, daysBetweenIso(today, getCycleEndDate(activeCycle)) + 1);
    if (wantsPctUsed >= 75) {
      tips.push({
        text: `Wants are ${wantsPctUsed}% used with ${daysLeft} days left in this cycle.`,
        tone: 'warn',
      });
    }
  }
  if (spentTodayMinor > effectiveMinor && effectiveMinor > 0) {
    const over = spentTodayMinor - effectiveMinor;
    tips.push({
      text: `You are over today's limit by ${formatMoney(over, sym)}. Tomorrow's limit adjusts down automatically.`,
      tone: 'warn',
    });
  }
  if (tips.length === 0) {
    tips.push({
      text: 'You are on track today. Keep logging every spend or mark No Spend!',
      tone: 'good',
    });
  }

  const askCanAfford = () => {
    const cost = parseMajorToMinor(affordInput);
    if (cost <= 0) {
      setAnswer('Enter an item price above to check if you can afford it.');
      return;
    }
    const leftToday = effectiveMinor - spentTodayMinor;
    if (effectiveMinor > 0 && cost <= leftToday) {
      setAnswer(
        `Yes! ${formatMoney(cost, sym)} fits inside today's remaining ${formatMoney(leftToday, sym)}.`,
      );
      return;
    }
    if (activeCycle && cost <= wantsLeftMinor) {
      setAnswer(
        `It exceeds today's limit, but fits in your cycle Wants remaining (${formatMoney(wantsLeftMinor, sym)}).`,
      );
      return;
    }
    setAnswer(
      `Caution: ${formatMoney(cost, sym)} exceeds your remaining daily and Wants budget. Consider waiting until next payday.`,
    );
  };

  return (
    <ScreenContainer>
      <Card hero>
        <Text style={[TYPOGRAPHY.h2, { color: palette.text }]}>Can I Afford This?</Text>
        <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>
          Check a purchase against today&apos;s limit and your cycle Wants balance offline.
        </Text>
        <Field
          label="Item Price"
          prefix={sym}
          value={affordInput}
          onChangeText={setAffordInput}
          keyboardType="decimal-pad"
          placeholder="0.00"
        />
        <ActionButton label="Check Affordability" onPress={askCanAfford} />
        {answer ? (
          <SubCard>
            <Text style={[TYPOGRAPHY.body, { color: palette.text, fontWeight: '600' }]}>
              {answer}
            </Text>
          </SubCard>
        ) : null}
      </Card>

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Daily Guidance</Text>
        <View style={{ gap: 10 }}>
          {tips.map((tip, i) => (
            <SubCard key={i}>
              <Badge label={tip.tone === 'good' ? 'On Track' : 'Heads Up'} tone={tip.tone} />
              <Text style={[TYPOGRAPHY.body, { color: palette.text }]}>{tip.text}</Text>
            </SubCard>
          ))}
        </View>
      </Card>

      {activeCycle ? (
        <Card>
          <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Cycle Cushion</Text>
          <View style={styles.rowBetween}>
            <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>Needs Remaining</Text>
            <Text style={[TYPOGRAPHY.label, { color: palette.text, fontVariant: ['tabular-nums'] }]}>
              {formatMoney(needsLeftMinor, sym)}
            </Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>Wants Remaining</Text>
            <Text style={[TYPOGRAPHY.label, { color: palette.text, fontVariant: ['tabular-nums'] }]}>
              {formatMoney(wantsLeftMinor, sym)}
            </Text>
          </View>
        </Card>
      ) : null}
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
});
