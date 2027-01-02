import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DonutChart } from '../components/Charts';
import { Card, EmptyState, KpiCard, SegmentedPills } from '../components/ui';
import { addDaysIso, formatMoney, todayIso } from '../domain/finance';
import { useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import { SPACING, TYPOGRAPHY } from '../theme/tokens';

export function DailySpendView() {
  const { palette } = useTheme();
  const { settings, spends } = useAppState();
  const [rangeDays, setRangeDays] = useState<'7' | '14' | '30'>('7');

  const today = todayIso();
  const sym = settings.currencySymbol;
  const daysCount = Number(rangeDays);
  const startIso = addDaysIso(today, -(daysCount - 1));

  const rangeSpends = useMemo(
    () =>
      spends.filter(
        (s) => !s.isDeleted && !s.isNoSpend && s.spendDate >= startIso && s.spendDate <= today,
      ),
    [spends, startIso, today],
  );

  const totalMinor = rangeSpends.reduce((sum, s) => sum + s.amountMinor, 0);
  const avgMinor = Math.round(totalMinor / daysCount);

  const categorySlices = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of rangeSpends) {
      map.set(s.category, (map.get(s.category) ?? 0) + s.amountMinor);
    }
    const colors = [
      palette.chart1,
      palette.chart2,
      palette.chart3,
      palette.chart4,
      palette.chart5,
      palette.chart6,
    ];
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([label, value], idx) => ({
        label,
        value,
        color: colors[idx % colors.length],
      }));
  }, [rangeSpends, palette]);

  return (
    <View style={styles.container}>
      <SegmentedPills
        value={rangeDays}
        onChange={setRangeDays}
        options={[
          { value: '7', label: '7 Days' },
          { value: '14', label: '14 Days' },
          { value: '30', label: '30 Days' },
        ]}
      />

      <View style={styles.kpiRow}>
        <KpiCard
          label={`Total (${rangeDays}d)`}
          value={formatMoney(totalMinor, sym)}
          meta={`${rangeSpends.length} transactions`}
          style={{ flex: 1 }}
        />
        <KpiCard
          label="Daily Average"
          value={formatMoney(avgMinor, sym)}
          meta="Per calendar day"
          style={{ flex: 1 }}
        />
      </View>

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Category Breakdown</Text>
        {categorySlices.length === 0 ? (
          <EmptyState
            title="No expenses in range"
            message={`No spending logged in the last ${rangeDays} days.`}
          />
        ) : (
          <DonutChart
            slices={categorySlices}
            centerTitle={`${rangeDays}d Total`}
            centerValue={formatMoney(totalMinor, sym)}
          />
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: SPACING.lg,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
});
