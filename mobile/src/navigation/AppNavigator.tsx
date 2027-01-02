import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppLogo } from '../components/AppLogo';
import {
  BillsIcon,
  DashboardIcon,
  HomeIcon,
  MenuIcon,
  PlusIcon,
  SearchIcon,
} from '../components/Icons';
import { SearchModal, type SearchItem } from '../components/SearchModal';
import { AddMoneyScreen } from '../screens/AddMoneyScreen';
import { BillsScreen } from '../screens/BillsScreen';
import { CoachScreen } from '../screens/CoachScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { FoodBudgetScreen } from '../screens/FoodBudgetScreen';
import { GoalsScreen } from '../screens/GoalsScreen';
import { GoogleSplitScreen } from '../screens/GoogleSplitScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { MoreScreen } from '../screens/MoreScreen';
import { PaydayWizardScreen } from '../screens/PaydayWizardScreen';
import { PetrolScreen } from '../screens/PetrolScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { SpendLogScreen } from '../screens/SpendLogScreen';
import { VehicleCareScreen } from '../screens/VehicleCareScreen';
import { WishlistScreen } from '../screens/WishlistScreen';
import { useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import { RADII, SPACING } from '../theme/tokens';
import type { MainTabParamList, RootStackParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function NeedsScreenWrapper() {
  return <BillsScreen mode="needs" />;
}

function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.tabBarOuter,
        { paddingBottom: Math.max(8, insets.bottom) },
      ]}
      pointerEvents="box-none"
    >
      <View
        style={[
          styles.floatingDock,
          {
            backgroundColor: palette.surface,
            borderColor: palette.borderSubtle,
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;
          const isCenterAdd = route.name === 'LogSpendTab';

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          const iconColor = isFocused ? palette.primary : palette.textMuted;
          const icon = (() => {
            switch (route.name) {
              case 'HomeTab':
                return <HomeIcon size={20} color={iconColor} />;
              case 'DashboardTab':
                return <DashboardIcon size={20} color={iconColor} />;
              case 'LogSpendTab':
                return <PlusIcon size={22} color={palette.onPrimary} />;
              case 'BillsTab':
                return <BillsIcon size={20} color={iconColor} />;
              default:
                return <MenuIcon size={20} color={iconColor} />;
            }
          })();

          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : options.title ?? route.name;

          if (isCenterAdd) {
            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                accessibilityRole="button"
                accessibilityLabel="Log Spend"
                style={styles.tabItem}
              >
                <View
                  style={[
                    styles.centerBtn,
                    {
                      backgroundColor: isFocused ? palette.secondary : palette.primary,
                    },
                  ]}
                >
                  {icon}
                </View>
                <Text style={[styles.tabLabel, { color: iconColor }]}>Log</Text>
              </Pressable>
            );
          }

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="button"
              accessibilityState={{ selected: isFocused }}
              style={styles.tabItem}
            >
              {isFocused ? (
                <View style={[styles.activePill, { backgroundColor: palette.primarySoft }]} />
              ) : null}
              {icon}
              <Text
                style={[
                  styles.tabLabel,
                  { color: iconColor, fontWeight: isFocused ? '700' : '600' },
                ]}
                numberOfLines={1}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function TopAppBar({
  title,
  onOpenSearch,
}: {
  title: string;
  onOpenSearch: () => void;
}) {
  const { palette } = useTheme();
  const { syncStatus, runSync, showToast } = useAppState();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.topBar,
        {
          paddingTop: insets.top + 8,
          backgroundColor: palette.surface,
          borderBottomColor: palette.borderSubtle,
        },
      ]}
    >
      <View style={styles.topBarLeft}>
        <AppLogo size={28} />
        <Text style={[styles.topBarTitle, { color: palette.text }]} numberOfLines={1}>
          {title}
        </Text>
      </View>

      <View style={styles.topBarRight}>
        <Pressable
          onPress={onOpenSearch}
          accessibilityLabel="Search screens"
          style={[
            styles.iconBtn,
            { backgroundColor: palette.surfaceMuted, borderColor: palette.borderSubtle },
          ]}
        >
          <SearchIcon size={18} color={palette.text} />
        </Pressable>

        <Pressable
          onPress={() =>
            void runSync().then((res) => showToast(res.message, res.ok ? 'good' : 'info'))
          }
          style={[
            styles.syncPill,
            { backgroundColor: palette.surfaceMuted, borderColor: palette.borderSubtle },
          ]}
        >
          <View
            style={[
              styles.syncDot,
              {
                backgroundColor:
                  syncStatus === 'Synced' ? palette.success : palette.warning,
              },
            ]}
          />
          <Text style={[styles.syncText, { color: palette.text }]}>Sync</Text>
        </Pressable>
      </View>
    </View>
  );
}

function MainTabs({ onOpenSearch }: { onOpenSearch: () => void }) {
  return (
    <Tab.Navigator
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={({ route }) => ({
        header: () => {
          const title =
            route.name === 'HomeTab'
              ? "Today's Overview"
              : route.name === 'DashboardTab'
                ? 'Dashboard'
                : route.name === 'LogSpendTab'
                  ? 'Log Spend'
                  : route.name === 'BillsTab'
                    ? 'Bills'
                    : 'More';
          return <TopAppBar title={title} onOpenSearch={onOpenSearch} />;
        },
      })}
    >
      <Tab.Screen name="HomeTab" component={HomeScreen} options={{ tabBarLabel: 'Home' }} />
      <Tab.Screen
        name="DashboardTab"
        component={DashboardScreen}
        options={{ tabBarLabel: 'Stats' }}
      />
      <Tab.Screen
        name="LogSpendTab"
        component={SpendLogScreen}
        options={{ tabBarLabel: 'Log' }}
      />
      <Tab.Screen name="BillsTab" component={BillsScreen} options={{ tabBarLabel: 'Bills' }} />
      <Tab.Screen name="MoreTab" component={MoreScreen} options={{ tabBarLabel: 'More' }} />
    </Tab.Navigator>
  );
}

export function AppNavigator({ navigationRef }: { navigationRef: any }) {
  const { palette } = useTheme();
  const { logNoSpendToday, runSync, showToast } = useAppState();
  const [searchOpen, setSearchOpen] = useState(false);

  const searchItems = useMemo<SearchItem[]>(
    () => [
      {
        id: 'act-no-spend',
        label: 'Mark No Spend Today',
        group: 'Action',
        keywords: 'streak zero',
        onSelect: () => void logNoSpendToday(),
      },
      {
        id: 'act-sync',
        label: 'Sync Data Now',
        group: 'Action',
        keywords: 'refresh server',
        onSelect: () =>
          void runSync().then((r) => showToast(r.message, r.ok ? 'good' : 'info')),
      },
      {
        id: 'nav-home',
        label: "Home — Today's Overview",
        group: 'Screen',
        keywords: 'home overview',
        onSelect: () => navigationRef.current?.navigate('MainTabs', { screen: 'HomeTab' }),
      },
      {
        id: 'nav-dash',
        label: 'Dashboard & Reports',
        group: 'Screen',
        keywords: 'kpi charts monthly daily',
        onSelect: () => navigationRef.current?.navigate('MainTabs', { screen: 'DashboardTab' }),
      },
      {
        id: 'nav-spend',
        label: 'Log Spend',
        group: 'Screen',
        keywords: 'expense add history',
        onSelect: () => navigationRef.current?.navigate('MainTabs', { screen: 'LogSpendTab' }),
      },
      {
        id: 'nav-bills',
        label: 'Bills & Due Dates',
        group: 'Screen',
        keywords: 'rent emi recharge',
        onSelect: () => navigationRef.current?.navigate('MainTabs', { screen: 'BillsTab' }),
      },
      {
        id: 'nav-needs',
        label: 'Needs',
        group: 'Screen',
        keywords: 'groceries essentials',
        onSelect: () => navigationRef.current?.navigate('Needs'),
      },
      {
        id: 'nav-goals',
        label: 'Saving Goals',
        group: 'Screen',
        keywords: 'savings target',
        onSelect: () => navigationRef.current?.navigate('Goals'),
      },
      {
        id: 'nav-add-money',
        label: 'Add Money Received',
        group: 'Screen',
        keywords: 'lent gift refund',
        onSelect: () => navigationRef.current?.navigate('AddMoney'),
      },
      {
        id: 'nav-food',
        label: 'Food Budget & Bills',
        group: 'Screen',
        keywords: 'meals menu',
        onSelect: () => navigationRef.current?.navigate('FoodBudget'),
      },
      {
        id: 'nav-petrol',
        label: 'Petrol Expense',
        group: 'Screen',
        keywords: 'fuel mileage',
        onSelect: () => navigationRef.current?.navigate('Petrol'),
      },
      {
        id: 'nav-vehicle',
        label: 'Vehicle Care',
        group: 'Screen',
        keywords: 'service oil insurance',
        onSelect: () => navigationRef.current?.navigate('VehicleCare'),
      },
      {
        id: 'nav-wishlist',
        label: 'Shopping Wishlist',
        group: 'Screen',
        keywords: 'planned buy',
        onSelect: () => navigationRef.current?.navigate('Wishlist'),
      },
      {
        id: 'nav-split',
        label: 'Google Split',
        group: 'Screen',
        keywords: 'upi friends split',
        onSelect: () => navigationRef.current?.navigate('GoogleSplit'),
      },
      {
        id: 'nav-coach',
        label: 'Money Coach',
        group: 'Screen',
        keywords: 'afford tips',
        onSelect: () => navigationRef.current?.navigate('Coach'),
      },
      {
        id: 'nav-payday',
        label: '5-Minute Payday Plan',
        group: 'Screen',
        keywords: 'salary wizard split',
        onSelect: () => navigationRef.current?.navigate('PaydayWizard'),
      },
      {
        id: 'nav-settings',
        label: 'Settings',
        group: 'Screen',
        keywords: 'theme dark light sync notifications',
        onSelect: () => navigationRef.current?.navigate('Settings'),
      },
    ],
    [logNoSpendToday, navigationRef, runSync, showToast],
  );

  return (
    <>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: palette.surface },
          headerTintColor: palette.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: palette.bg },
        }}
      >
        <Stack.Screen name="MainTabs" options={{ headerShown: false }}>
          {() => <MainTabs onOpenSearch={() => setSearchOpen(true)} />}
        </Stack.Screen>
        <Stack.Screen name="Needs" component={NeedsScreenWrapper} options={{ title: 'Needs' }} />
        <Stack.Screen name="Goals" component={GoalsScreen} options={{ title: 'Saving Goals' }} />
        <Stack.Screen
          name="AddMoney"
          component={AddMoneyScreen}
          options={{ title: 'Add Money Received' }}
        />
        <Stack.Screen
          name="FoodBudget"
          component={FoodBudgetScreen}
          options={{ title: 'Food Budget & Bills' }}
        />
        <Stack.Screen name="Petrol" component={PetrolScreen} options={{ title: 'Petrol Expense' }} />
        <Stack.Screen
          name="VehicleCare"
          component={VehicleCareScreen}
          options={{ title: 'Vehicle Care' }}
        />
        <Stack.Screen
          name="Wishlist"
          component={WishlistScreen}
          options={{ title: 'Shopping Wishlist' }}
        />
        <Stack.Screen
          name="GoogleSplit"
          component={GoogleSplitScreen}
          options={{ title: 'Google Split' }}
        />
        <Stack.Screen name="Coach" component={CoachScreen} options={{ title: 'Money Coach' }} />
        <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
        <Stack.Screen
          name="PaydayWizard"
          component={PaydayWizardScreen}
          options={{ title: '5-Minute Payday Plan' }}
        />
      </Stack.Navigator>

      <SearchModal open={searchOpen} items={searchItems} onClose={() => setSearchOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: 10,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  topBarTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncPill: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  syncDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  syncText: {
    fontSize: 13,
    fontWeight: '600',
  },
  tabBarOuter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: SPACING.md,
  },
  floatingDock: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 24,
    paddingVertical: 6,
    paddingHorizontal: 6,
    elevation: 6,
  },
  tabItem: {
    flex: 1,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    position: 'relative',
  },
  activePill: {
    position: 'absolute',
    top: 2,
    bottom: 2,
    left: 6,
    right: 6,
    borderRadius: 16,
  },
  centerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 11,
  },
});
