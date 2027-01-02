import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { BalanceVerifyModal } from '../components/BalanceVerifyModal';
import {
  BillsIcon,
  CoachIcon,
  DashboardIcon,
  FoodIcon,
  GoalsIcon,
  PetrolIcon,
  PlusIcon,
  SettingsIcon,
  ShoppingBagIcon,
  SpendIcon,
  WrenchIcon,
} from '../components/Icons';
import { ScreenContainer } from '../components/ScreenContainer';
import { ActionButton, Badge, Card, Field, StaggeredItem } from '../components/ui';
import {
  formatMoney,
  getCycleRemainingNeedsAndWants,
  getEffectiveTodayLimit,
  getFoodBudgetStatus,
  getMyBalanceSummary,
  getPetrolSummary,
  parseMajorToMinor,
  todayIso,
} from '../domain/finance';
import { useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import { RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';

export function HomeScreen() {
  const navigation = useNavigation<any>();
  const { palette } = useTheme();
  const {
    settings,
    activeCycle,
    cycles,
    spends,
    moneyAdditions,
    bills,
    overrides,
    petrolExpenses,
    wishlistItems,
    vehicleCareRecords,
    goals,
    initialBalance,
    setInitialBalanceConfig,
    markBalanceVerified,
    reconcileBalance,
    showToast,
  } = useAppState();

  const [verifyOpen, setVerifyOpen] = useState(false);
  const [editingInitBal, setEditingInitBal] = useState(false);
  const [initBalText, setInitBalText] = useState('');

  const today = todayIso();
  const sym = settings.currencySymbol;
  const currentMonthKey = today.slice(0, 7);
  const myBalance = getMyBalanceSummary(initialBalance, cycles, spends, moneyAdditions, today);
  const todayLimit = getEffectiveTodayLimit(
    today,
    activeCycle,
    spends,
    settings,
    overrides,
    moneyAdditions,
  );
  const cycleRemaining = getCycleRemainingNeedsAndWants(activeCycle, spends, moneyAdditions);
  const cycleTotalLeft = cycleRemaining.needsLeftMinor + cycleRemaining.wantsLeftMinor;
  const todayRemainingMinor = todayLimit.effectiveMinor - todayLimit.spentTodayMinor;
  const todayOverMinor = todayRemainingMinor < 0 ? Math.abs(todayRemainingMinor) : 0;

  const foodStatus = getFoodBudgetStatus(settings.foodBudgetMinor, activeCycle, spends, today);
  const petrolSummary = getPetrolSummary(petrolExpenses, activeCycle, today);
  const unpaidBillsCount = bills.filter((b) => !b.isPaid).length;
  const pendingWishlistCount = wishlistItems.filter((w) => !w.isPurchased).length;
  const monthAddedMinor = moneyAdditions
    .filter((a) => !a.isDeleted && a.receivedDate.startsWith(currentMonthKey))
    .reduce((sum, a) => sum + a.amountMinor, 0);

  const todayBadge = (() => {
    if (todayLimit.effectiveMinor <= 0) return { label: 'No limit set', tone: 'neutral' as const };
    if (todayOverMinor > 0) {
      return { label: `Over ${formatMoney(todayOverMinor, sym)}`, tone: 'bad' as const };
    }
    const usedPct = (todayLimit.spentTodayMinor / todayLimit.effectiveMinor) * 100;
    if (usedPct >= 85) return { label: 'Near limit', tone: 'warn' as const };
    return { label: 'On track', tone: 'good' as const };
  })();

  const tiles = [
    {
      id: 'dashboard',
      title: 'Dashboard',
      caption: 'KPIs & charts',
      icon: <DashboardIcon size={20} color={palette.primary} />,
      onPress: () => navigation.navigate('DashboardTab'),
    },
    {
      id: 'spend',
      title: 'Log Spend',
      caption: 'Add & history',
      icon: <SpendIcon size={20} color={palette.primary} />,
      onPress: () => navigation.navigate('LogSpendTab'),
    },
    {
      id: 'add-money',
      title: 'Add Money',
      caption:
        monthAddedMinor > 0 ? `+${formatMoney(monthAddedMinor, sym)} mo` : 'Lent & received',
      icon: <PlusIcon size={20} color={palette.primary} />,
      onPress: () => navigation.navigate('AddMoney'),
    },
    {
      id: 'bills',
      title: 'Bills',
      caption: unpaidBillsCount > 0 ? `${unpaidBillsCount} unpaid` : 'All clear',
      icon: <BillsIcon size={20} color={palette.primary} />,
      onPress: () => navigation.navigate('BillsTab'),
    },
    {
      id: 'goals',
      title: 'Goals',
      caption: `${goals.length} active`,
      icon: <GoalsIcon size={20} color={palette.primary} />,
      onPress: () => navigation.navigate('Goals'),
    },
    {
      id: 'food',
      title: 'Food Budget',
      caption:
        foodStatus.allocatedMinor === 0
          ? 'Not set'
          : `${formatMoney(foodStatus.remainingMinor, sym)} left`,
      icon: <FoodIcon size={20} color={palette.primary} />,
      onPress: () => navigation.navigate('FoodBudget'),
    },
    {
      id: 'petrol',
      title: 'Petrol',
      caption:
        petrolSummary.fillUpsCount > 0
          ? formatMoney(petrolSummary.totalSpentMinor, sym)
          : '0 fill-ups',
      icon: <PetrolIcon size={20} color={palette.primary} />,
      onPress: () => navigation.navigate('Petrol'),
    },
    {
      id: 'vehicle',
      title: 'Vehicle Care',
      caption:
        vehicleCareRecords.length > 0 ? `${vehicleCareRecords.length} records` : 'No records',
      icon: <WrenchIcon size={20} color={palette.primary} />,
      onPress: () => navigation.navigate('VehicleCare'),
    },
    {
      id: 'wishlist',
      title: 'Wishlist',
      caption: pendingWishlistCount > 0 ? `${pendingWishlistCount} pending` : 'Empty',
      icon: <ShoppingBagIcon size={20} color={palette.primary} />,
      onPress: () => navigation.navigate('Wishlist'),
    },
    {
      id: 'coach',
      title: 'Money Coach',
      caption: 'Can I afford it?',
      icon: <CoachIcon size={20} color={palette.primary} />,
      onPress: () => navigation.navigate('Coach'),
    },
    {
      id: 'split',
      title: 'Google Split',
      caption: 'UPI & shares',
      icon: <SpendIcon size={20} color={palette.primary} />,
      onPress: () => navigation.navigate('GoogleSplit'),
    },
    {
      id: 'settings',
      title: 'Settings',
      caption: 'Theme & sync',
      icon: <SettingsIcon size={20} color={palette.primary} />,
      onPress: () => navigation.navigate('Settings'),
    },
  ];

  return (
    <ScreenContainer>
      <Card hero>
        <View style={styles.heroHeader}>
          <Text style={[TYPOGRAPHY.label, { color: palette.textMuted }]}>
            Today&apos;s Spend Left
          </Text>
          <Badge label={todayBadge.label} tone={todayBadge.tone} />
        </View>

        <Text style={[TYPOGRAPHY.bigNumber, { color: palette.text }]}>
          {todayLimit.effectiveMinor > 0
            ? formatMoney(Math.max(0, todayRemainingMinor), sym)
            : '—'}
        </Text>

        <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>
          {todayLimit.effectiveMinor > 0
            ? `Spent ${formatMoney(todayLimit.spentTodayMinor, sym)} of ${formatMoney(todayLimit.effectiveMinor, sym)}${activeCycle ? ` · Cycle left ${formatMoney(cycleTotalLeft, sym)}` : ''}`
            : 'Start a 5-Minute Payday Plan or set a daily limit in Settings.'}
        </Text>

        <View style={styles.heroActions}>
          <ActionButton
            label="+ Log Spend"
            onPress={() => navigation.navigate('LogSpendTab')}
            style={{ flex: 1 }}
          />
          <ActionButton
            label={activeCycle ? 'Payday Plan' : 'Start Payday'}
            variant="outline"
            onPress={() => navigation.navigate('PaydayWizard')}
            style={{ flex: 1 }}
          />
        </View>
      </Card>

      <Card>
        <View style={styles.heroHeader}>
          <Text style={[TYPOGRAPHY.label, { color: palette.textMuted }]}>My Balance</Text>
          {myBalance.isConfigured ? (
            <ActionButton
              label="Verify"
              variant="outline"
              compact
              onPress={() => setVerifyOpen(true)}
            />
          ) : null}
        </View>
        {myBalance.isConfigured && !editingInitBal ? (
          <>
            <View style={styles.balanceRow}>
              <View style={styles.balanceCol}>
                <Text
                  style={[
                    TYPOGRAPHY.kpiValue,
                    { color: myBalance.balanceMinor < 0 ? palette.error : palette.text },
                  ]}
                >
                  {formatMoney(myBalance.balanceMinor, sym)}
                </Text>
              </View>
              <View style={styles.spentTodayCol}>
                <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                  Spent Today
                </Text>
                <Text style={[TYPOGRAPHY.kpiValue, { color: palette.text }]}>
                  {formatMoney(todayLimit.spentTodayMinor, sym)}
                </Text>
              </View>
            </View>
            <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
              Salary +{formatMoney(myBalance.salaryAddedMinor, sym)} · Added +
              {formatMoney(myBalance.moneyAddedMinor, sym)} · Spent −
              {formatMoney(myBalance.spentMinor, sym)}
            </Text>
            <ActionButton
              label="Update Starting Balance"
              variant="ghost"
              compact
              onPress={() => {
                setInitBalText(String((initialBalance?.amountMinor ?? 0) / 100));
                setEditingInitBal(true);
              }}
            />
          </>
        ) : (
          <View style={{ gap: 10 }}>
            <Field
              label="Set Starting Bank / Cash Balance"
              prefix={sym}
              value={initBalText}
              onChangeText={setInitBalText}
              keyboardType="decimal-pad"
              placeholder="e.g. 25000"
            />
            <View style={styles.heroActions}>
              <ActionButton
                label="Save Balance"
                compact
                onPress={() => {
                  const minor = parseMajorToMinor(initBalText);
                  void setInitialBalanceConfig({
                    amountMinor: minor,
                    setDate: today,
                    setAtUtc: new Date().toISOString(),
                  });
                  setEditingInitBal(false);
                }}
                style={{ flex: 1 }}
              />
              {editingInitBal ? (
                <ActionButton
                  label="Cancel"
                  variant="outline"
                  compact
                  onPress={() => setEditingInitBal(false)}
                />
              ) : null}
            </View>
          </View>
        )}
      </Card>

      <View style={styles.sectionHeader}>
        <Text style={[TYPOGRAPHY.h2, { color: palette.text }]}>Quick Access</Text>
      </View>

      <View style={styles.tilesGrid}>
        {tiles.map((tile, idx) => (
          <StaggeredItem key={tile.id} index={idx}>
            <Pressable
              onPress={tile.onPress}
              style={({ pressed }) => [
                styles.tile,
                {
                  backgroundColor: pressed ? palette.surfaceMuted : palette.surface,
                  borderColor: palette.borderSubtle,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${tile.title}, ${tile.caption}`}
            >
              <View style={[styles.tileIcon, { backgroundColor: palette.surfaceMuted }]}>
                {tile.icon}
              </View>
              <Text style={[styles.tileTitle, { color: palette.text }]} numberOfLines={2}>
                {tile.title}
              </Text>
              <Text style={[styles.tileCaption, { color: palette.textMuted }]} numberOfLines={1}>
                {tile.caption}
              </Text>
            </Pressable>
          </StaggeredItem>
        ))}
      </View>

      <BalanceVerifyModal
        open={verifyOpen}
        displayedBalanceMinor={myBalance.balanceMinor}
        currencySymbol={sym}
        onConfirmMatch={() => {
          void markBalanceVerified();
          setVerifyOpen(false);
        }}
        onAdjustBalance={(diffMinor) => {
          void reconcileBalance(diffMinor);
          setVerifyOpen(false);
        }}
        onVerifyWithoutAdjust={() => {
          void markBalanceVerified();
          showToast('Balance marked verified without adjustment', 'info');
          setVerifyOpen(false);
        }}
        onGoToManualEntry={(kind) => {
          setVerifyOpen(false);
          if (kind === 'spend') navigation.navigate('LogSpendTab');
          else navigation.navigate('AddMoney');
        }}
        onClose={() => setVerifyOpen(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  balanceCol: {
    flexShrink: 1,
  },
  spentTodayCol: {
    alignItems: 'flex-end',
  },
  heroActions: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginTop: SPACING.xs,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tilesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  tile: {
    width: '30.5%',
    flexGrow: 1,
    minWidth: 100,
    minHeight: 112,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tileIcon: {
    width: 38,
    height: 38,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileTitle: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  tileCaption: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
});
