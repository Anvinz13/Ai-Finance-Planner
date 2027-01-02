import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { SevenDayBarChart, type StackedDayBar } from '../components/Charts';
import { ScreenContainer } from '../components/ScreenContainer';
import {
  ActionButton,
  Badge,
  Card,
  EmptyState,
  KpiCard,
  ProgressBar,
  SegmentedPills,
  UnderlineTabs,
} from '../components/ui';
import {
  addDaysIso,
  calculateLoggingStreak,
  formatDate,
  formatMoney,
  getCycleRemainingNeedsAndWants,
  getDueBillAlerts,
  getEffectiveTodayLimit,
  getFoodBudgetStatus,
  todayIso,
} from '../domain/finance';
import type { MainTabParamList } from '../navigation/types';
import { useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import { SPACING, TYPOGRAPHY } from '../theme/tokens';
import { DailySpendView } from './DailySpendScreen';
import { MonthlyReportView } from './MonthlyReportScreen';

type DashboardTab = 'overview' | 'daily' | 'monthly' | 'all';

function getBucketTone(spent: number, allocated: number): 'good' | 'warn' | 'bad' | 'neutral' {
  if (allocated <= 0) return 'neutral';
  const pct = (spent / allocated) * 100;
  if (pct > 100) return 'bad';
  if (pct >= 85) return 'warn';
  return 'good';
}

function getBucketLabel(spent: number, allocated: number): string {
  if (allocated <= 0) return 'Not set';
  const pct = (spent / allocated) * 100;
  if (pct > 100) return 'Over budget';
  if (pct >= 85) return 'Near limit';
  return 'On track';
}

export function DashboardScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<MainTabParamList, 'DashboardTab'>>();
  const { palette } = useTheme();
  const {
    settings,
    activeCycle,
    spends,
    moneyAdditions,
    bills,
    goals,
    overrides,
    paydayDraft,
  } = useAppState();

  const [sectionTab, setSectionTab] = useState<DashboardTab>(
    route.params?.initialTab ?? 'overview',
  );
  const [trendView, setTrendView] = useState<'chart' | 'table'>('chart');
  const [selectedDayKey, setSelectedDayKey] = useState<string>(todayIso());

  const today = todayIso();
  const sym = settings.currencySymbol;
  const todayLimit = useMemo(
    () =>
      getEffectiveTodayLimit(today, activeCycle, spends, settings, overrides, moneyAdditions),
    [today, activeCycle, spends, settings, overrides, moneyAdditions],
  );
  const cycleRemaining = useMemo(
    () => getCycleRemainingNeedsAndWants(activeCycle, spends, moneyAdditions),
    [activeCycle, spends, moneyAdditions],
  );
  const streak = useMemo(() => calculateLoggingStreak(spends, today), [spends, today]);
  const dueAlerts = useMemo(() => getDueBillAlerts(bills, today), [bills, today]);
  const foodStatus = getFoodBudgetStatus(settings.foodBudgetMinor, activeCycle, spends, today);
  const unpaidBills = bills.filter((b) => !b.isPaid);
  const unpaidTotalMinor = unpaidBills.reduce((sum, b) => sum + b.amountMinor, 0);

  const goalsSaved = goals.reduce((sum, g) => sum + g.savedAmountMinor, 0);
  const goalsTarget = goals.reduce((sum, g) => sum + g.targetAmountMinor, 0);
  const goalsPct = goalsTarget > 0 ? Math.min(100, Math.round((goalsSaved / goalsTarget) * 100)) : 0;

  const todayLeftMinor = todayLimit.effectiveMinor - todayLimit.spentTodayMinor;
  const cycleAllocated = activeCycle
    ? activeCycle.needsAmountMinor + activeCycle.wantsAmountMinor
    : 0;
  const cycleLeft = cycleRemaining.needsLeftMinor + cycleRemaining.wantsLeftMinor;
  const cycleLeftPct = cycleAllocated > 0 ? Math.round((cycleLeft / cycleAllocated) * 100) : 0;

  const last7Days: StackedDayBar[] = useMemo(() => {
    const out: StackedDayBar[] = [];
    for (let offset = -6; offset <= 0; offset += 1) {
      const d = addDaysIso(today, offset);
      const daySpends = spends.filter((s) => !s.isNoSpend && s.spendDate === d);
      const needsMinor = daySpends
        .filter((s) => s.bucket === 'Needs')
        .reduce((sum, s) => sum + s.amountMinor, 0);
      const wantsMinor = daySpends
        .filter((s) => s.bucket === 'Wants')
        .reduce((sum, s) => sum + s.amountMinor, 0);
      const [, m, day] = d.split('-');
      out.push({
        key: d,
        label: offset === 0 ? 'Today' : `${day}/${m}`,
        needsMinor,
        wantsMinor,
        totalMinor: needsMinor + wantsMinor,
      });
    }
    return out;
  }, [spends, today]);

  const weekTotal = last7Days.reduce((sum, d) => sum + d.totalMinor, 0);
  const maxDayMinor = Math.max(1, todayLimit.effectiveMinor, ...last7Days.map((d) => d.totalMinor));
  const selectedDay = last7Days.find((d) => d.key === selectedDayKey) ?? last7Days[last7Days.length - 1];

  const showOverview = sectionTab === 'overview' || sectionTab === 'all';
  const showDaily = sectionTab === 'daily' || sectionTab === 'all';
  const showMonthly = sectionTab === 'monthly' || sectionTab === 'all';

  return (
    <ScreenContainer>
      <UnderlineTabs
        value={sectionTab}
        onChange={setSectionTab}
        tabs={[
          { value: 'overview', label: 'Overview' },
          { value: 'daily', label: 'Daily' },
          { value: 'monthly', label: 'Monthly' },
          { value: 'all', label: 'All' },
        ]}
      />

      {showOverview ? (
        <View style={styles.section}>
          <Card hero>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>
                  {activeCycle
                    ? `Payday · ${formatDate(activeCycle.paydayDate, settings.dateFormat)}`
                    : 'Set up your Payday Plan'}
                </Text>
                <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>
                  {activeCycle
                    ? `${formatMoney(activeCycle.salaryMinor, sym)} split ${activeCycle.needsPercent}/${activeCycle.wantsPercent}/${activeCycle.savingsPercent}`
                    : 'Split your salary into Needs, Wants, and Savings in 5 steps.'}
                </Text>
              </View>
              {streak > 0 ? <Badge label={`${streak}d streak`} tone="primary" /> : null}
            </View>
            <ActionButton
              label={
                paydayDraft
                  ? `Resume Plan (${paydayDraft.step}/5)`
                  : activeCycle
                    ? 'New Payday Plan'
                    : 'Start Payday Plan'
              }
              variant="outline"
              compact
              onPress={() => navigation.navigate('PaydayWizard')}
            />
          </Card>

          <View style={styles.kpiGrid}>
            <KpiCard
              label="Today's Spend Left"
              value={
                todayLimit.effectiveMinor > 0 ? formatMoney(Math.max(0, todayLeftMinor), sym) : '—'
              }
              meta={
                todayLimit.effectiveMinor > 0
                  ? `Spent ${formatMoney(todayLimit.spentTodayMinor, sym)} / ${formatMoney(todayLimit.effectiveMinor, sym)}`
                  : 'No daily limit set'
              }
              badgeLabel={
                todayLimit.effectiveMinor <= 0
                  ? 'Unset'
                  : todayLeftMinor < 0
                    ? 'Over'
                    : 'On track'
              }
              badgeTone={
                todayLimit.effectiveMinor <= 0 ? 'neutral' : todayLeftMinor < 0 ? 'bad' : 'good'
              }
              style={styles.kpiCell}
            />
            <KpiCard
              label="Cycle Budget Left"
              value={activeCycle ? formatMoney(cycleLeft, sym) : '—'}
              meta={
                activeCycle
                  ? `Needs ${formatMoney(cycleRemaining.needsLeftMinor, sym)} · Wants ${formatMoney(cycleRemaining.wantsLeftMinor, sym)}`
                  : 'No active payday cycle'
              }
              badgeLabel={activeCycle ? `${cycleLeftPct}% left` : 'No cycle'}
              badgeTone="secondary"
              style={styles.kpiCell}
            />
            <KpiCard
              label="Unpaid Bills"
              value={formatMoney(unpaidTotalMinor, sym)}
              meta={`${unpaidBills.length} unpaid bill${unpaidBills.length === 1 ? '' : 's'}`}
              badgeLabel={
                dueAlerts.dueToday.length > 0
                  ? `${dueAlerts.dueToday.length} due today`
                  : dueAlerts.dueSoon.length > 0
                    ? `${dueAlerts.dueSoon.length} due soon`
                    : 'All clear'
              }
              badgeTone={
                dueAlerts.dueToday.length > 0
                  ? 'bad'
                  : dueAlerts.dueSoon.length > 0
                    ? 'warn'
                    : 'good'
              }
              style={styles.kpiCell}
            />
            <KpiCard
              label="Saving Goals"
              value={formatMoney(goalsSaved, sym)}
              meta={
                goals.length > 0
                  ? `Of ${formatMoney(goalsTarget, sym)} across ${goals.length} goals`
                  : 'No saving goals yet'
              }
              badgeLabel={goals.length > 0 ? `${goalsPct}%` : '0 goals'}
              badgeTone="primary"
              style={styles.kpiCell}
            />
          </View>

          <Card>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Last 7 Days</Text>
                <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                  Total {formatMoney(weekTotal, sym)}
                </Text>
              </View>
              <View style={{ width: 150 }}>
                <SegmentedPills
                  value={trendView}
                  onChange={setTrendView}
                  options={[
                    { value: 'chart', label: 'Chart' },
                    { value: 'table', label: 'List' },
                  ]}
                />
              </View>
            </View>

            {weekTotal === 0 ? (
              <EmptyState
                title="No spending this week"
                message="Log your daily expenses to see your 7-day trend."
                actionLabel="+ Log Spend"
                onAction={() => navigation.navigate('LogSpendTab')}
              />
            ) : trendView === 'chart' ? (
              <>
                <SevenDayBarChart
                  days={last7Days}
                  maxMinor={maxDayMinor}
                  selectedKey={selectedDay.key}
                  onSelect={setSelectedDayKey}
                />
                <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>
                  {formatDate(selectedDay.key, settings.dateFormat)}:{' '}
                  <Text style={{ color: palette.text, fontWeight: '700' }}>
                    {formatMoney(selectedDay.totalMinor, sym)}
                  </Text>{' '}
                  (Needs {formatMoney(selectedDay.needsMinor, sym)} · Wants{' '}
                  {formatMoney(selectedDay.wantsMinor, sym)})
                </Text>
              </>
            ) : (
              <View style={{ gap: 8 }}>
                {last7Days.map((d) => (
                  <View key={d.key} style={styles.rowBetween}>
                    <Text style={[TYPOGRAPHY.body, { color: palette.text }]}>
                      {formatDate(d.key, settings.dateFormat)}
                    </Text>
                    <Text
                      style={[
                        TYPOGRAPHY.label,
                        { color: palette.text, fontVariant: ['tabular-nums'] },
                      ]}
                    >
                      {formatMoney(d.totalMinor, sym)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </Card>

          <Card>
            <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Budget Buckets</Text>

            <View style={styles.bucketBlock}>
              <View style={styles.rowBetween}>
                <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>Needs</Text>
                <Badge
                  label={getBucketLabel(
                    cycleRemaining.needsSpentMinor,
                    activeCycle?.needsAmountMinor ?? 0,
                  )}
                  tone={getBucketTone(
                    cycleRemaining.needsSpentMinor,
                    activeCycle?.needsAmountMinor ?? 0,
                  )}
                />
              </View>
              <ProgressBar
                ratio={
                  activeCycle && activeCycle.needsAmountMinor > 0
                    ? cycleRemaining.needsSpentMinor / activeCycle.needsAmountMinor
                    : 0
                }
                tone={
                  getBucketTone(
                    cycleRemaining.needsSpentMinor,
                    activeCycle?.needsAmountMinor ?? 0,
                  ) === 'bad'
                    ? 'bad'
                    : 'good'
                }
              />
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                Spent {formatMoney(cycleRemaining.needsSpentMinor, sym)} of{' '}
                {formatMoney(activeCycle?.needsAmountMinor ?? 0, sym)}
              </Text>
            </View>

            <View style={styles.bucketBlock}>
              <View style={styles.rowBetween}>
                <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>Wants</Text>
                <Badge
                  label={getBucketLabel(
                    cycleRemaining.wantsSpentMinor,
                    activeCycle?.wantsAmountMinor ?? 0,
                  )}
                  tone={getBucketTone(
                    cycleRemaining.wantsSpentMinor,
                    activeCycle?.wantsAmountMinor ?? 0,
                  )}
                />
              </View>
              <ProgressBar
                ratio={
                  activeCycle && activeCycle.wantsAmountMinor > 0
                    ? cycleRemaining.wantsSpentMinor / activeCycle.wantsAmountMinor
                    : 0
                }
                tone={
                  getBucketTone(
                    cycleRemaining.wantsSpentMinor,
                    activeCycle?.wantsAmountMinor ?? 0,
                  ) === 'bad'
                    ? 'bad'
                    : 'warn'
                }
              />
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                Spent {formatMoney(cycleRemaining.wantsSpentMinor, sym)} of{' '}
                {formatMoney(activeCycle?.wantsAmountMinor ?? 0, sym)}
              </Text>
            </View>

            <View style={styles.bucketBlock}>
              <View style={styles.rowBetween}>
                <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>Food Budget</Text>
                <Badge
                  label={getBucketLabel(foodStatus.spentMinor, foodStatus.allocatedMinor)}
                  tone={getBucketTone(foodStatus.spentMinor, foodStatus.allocatedMinor)}
                />
              </View>
              <ProgressBar
                ratio={
                  foodStatus.allocatedMinor > 0
                    ? foodStatus.spentMinor / foodStatus.allocatedMinor
                    : 0
                }
                tone="primary"
              />
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                Spent {formatMoney(foodStatus.spentMinor, sym)} of{' '}
                {formatMoney(foodStatus.allocatedMinor, sym)}
              </Text>
            </View>
          </Card>
        </View>
      ) : null}

      {showDaily ? <DailySpendView /> : null}
      {showMonthly ? <MonthlyReportView /> : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: SPACING.lg,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  kpiCell: {
    width: '47%',
    flexGrow: 1,
    minWidth: 145,
  },
  bucketBlock: {
    gap: 6,
  },
});
