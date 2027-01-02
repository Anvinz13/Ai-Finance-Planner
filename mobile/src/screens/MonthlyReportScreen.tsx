import React, { useMemo, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { DonutChart } from '../components/Charts';
import { ActionButton, Card, EmptyState, KpiCard, SegmentedPills } from '../components/ui';
import {
  formatMoney,
  getExpenseByCategory,
  getMonthlyStatistics,
  todayIso,
} from '../domain/finance';
import { useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import { SPACING, TYPOGRAPHY } from '../theme/tokens';

export function MonthlyReportView() {
  const { palette } = useTheme();
  const { settings, cycles, spends, moneyAdditions, showToast } = useAppState();
  const [range, setRange] = useState<'3' | '6' | '12' | 'all'>('6');

  const today = todayIso();
  const sym = settings.currencySymbol;
  const rangeArg = range === 'all' ? 'all' : (Number(range) as 3 | 6 | 12);

  const months = useMemo(
    () => getMonthlyStatistics(cycles, spends, rangeArg, today, moneyAdditions),
    [cycles, spends, rangeArg, today, moneyAdditions],
  );

  const totalIncome = months.reduce((sum, m) => sum + m.incomeMinor, 0);
  const totalSpend = months.reduce((sum, m) => sum + m.expenseMinor, 0);
  const categories = useMemo(
    () => getExpenseByCategory(spends, undefined, today),
    [spends, today],
  );

  const categorySlices = useMemo(() => {
    const colors = [
      palette.chart1,
      palette.chart2,
      palette.chart3,
      palette.chart4,
      palette.chart5,
      palette.chart6,
    ];
    return categories.slice(0, 6).map((c, idx) => ({
      label: c.category,
      value: c.amountMinor,
      color: colors[idx % colors.length],
    }));
  }, [categories, palette]);

  const handleShareSummary = async () => {
    const lines = [
      `AI Finance Planner — ${range === 'all' ? 'All Months' : `Last ${range} Months`}`,
      `Total Inflow: ${formatMoney(totalIncome, sym)}`,
      `Total Spent: ${formatMoney(totalSpend, sym)}`,
      '',
      ...months.map(
        (m) =>
          `${m.label}: In ${formatMoney(m.incomeMinor, sym)} | Out ${formatMoney(m.expenseMinor, sym)} | Net ${m.balanceMinor >= 0 ? '+' : '-'}${formatMoney(Math.abs(m.balanceMinor), sym)}`,
      ),
    ];
    await Share.share({ message: lines.join('\n') }).catch(() => {
      showToast('Could not open share sheet', 'bad');
    });
  };

  return (
    <View style={styles.container}>
      <SegmentedPills
        value={range}
        onChange={setRange}
        options={[
          { value: '3', label: '3M' },
          { value: '6', label: '6M' },
          { value: '12', label: '12M' },
          { value: 'all', label: 'All' },
        ]}
      />

      <View style={styles.kpiRow}>
        <KpiCard
          label="Total Inflow"
          value={formatMoney(totalIncome, sym)}
          meta="Salary + Added money"
          style={{ flex: 1 }}
        />
        <KpiCard
          label="Total Spent"
          value={formatMoney(totalSpend, sym)}
          meta={`${months.length} month${months.length === 1 ? '' : 's'}`}
          style={{ flex: 1 }}
        />
      </View>

      <Card>
        <View style={styles.rowBetween}>
          <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Monthly Breakdown</Text>
          <ActionButton
            label="Share Summary"
            variant="outline"
            compact
            onPress={() => void handleShareSummary()}
          />
        </View>

        {months.length === 0 ? (
          <EmptyState
            title="No monthly history"
            message="Log transactions or complete a payday plan to view monthly reports."
          />
        ) : (
          <View style={{ gap: 12 }}>
            {months.map((m) => (
              <View
                key={m.monthKey}
                style={[styles.monthRow, { borderBottomColor: palette.borderSubtle }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>{m.label}</Text>
                  <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                    In {formatMoney(m.incomeMinor, sym)} · Out{' '}
                    {formatMoney(m.expenseMinor, sym)}
                  </Text>
                </View>
                <Text
                  style={[
                    TYPOGRAPHY.label,
                    {
                      color: m.balanceMinor >= 0 ? palette.success : palette.error,
                      fontVariant: ['tabular-nums'],
                    },
                  ]}
                >
                  {m.balanceMinor >= 0 ? '+' : '-'}
                  {formatMoney(Math.abs(m.balanceMinor), sym)}
                </Text>
              </View>
            ))}
          </View>
        )}
      </Card>

      {categorySlices.length > 0 ? (
        <Card>
          <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Top Categories</Text>
          <DonutChart
            slices={categorySlices}
            centerTitle="Total"
            centerValue={formatMoney(
              categorySlices.reduce((s, c) => s + c.value, 0),
              sym,
            )}
          />
        </Card>
      ) : null}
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
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: SPACING.md,
  },
});
