import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  BillsIcon,
  ChevronRightIcon,
  CoachIcon,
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
import { Card } from '../components/ui';
import { useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import { RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';

export function MoreScreen() {
  const navigation = useNavigation<any>();
  const { palette } = useTheme();
  const { syncStatus } = useAppState();

  const groups = [
    {
      title: 'Planning & Money',
      items: [
        {
          route: 'PaydayWizard',
          label: '5-Minute Payday Plan',
          sub: 'Split salary into Needs, Wants & Savings',
          icon: <GoalsIcon size={20} color={palette.primary} />,
        },
        {
          route: 'AddMoney',
          label: 'Add Money Received',
          sub: 'Loans returned, gifts, refunds',
          icon: <PlusIcon size={20} color={palette.primary} />,
        },
        {
          route: 'Needs',
          label: 'Needs',
          sub: 'Monthly essentials & groceries',
          icon: <BillsIcon size={20} color={palette.primary} />,
        },
        {
          route: 'Goals',
          label: 'Saving Goals',
          sub: 'Track targets & monthly savings',
          icon: <GoalsIcon size={20} color={palette.primary} />,
        },
        {
          route: 'Wishlist',
          label: 'Shopping Wishlist',
          sub: 'Plan purchases before buying',
          icon: <ShoppingBagIcon size={20} color={palette.primary} />,
        },
      ],
    },
    {
      title: 'Trackers & Tools',
      items: [
        {
          route: 'FoodBudget',
          label: 'Food Budget & Bills',
          sub: 'Menu items, orders & food cap',
          icon: <FoodIcon size={20} color={palette.primary} />,
        },
        {
          route: 'Petrol',
          label: 'Petrol Expense',
          sub: 'Fuel fill-ups, liters & odometer',
          icon: <PetrolIcon size={20} color={palette.primary} />,
        },
        {
          route: 'VehicleCare',
          label: 'Vehicle Care',
          sub: 'Service, oil change, insurance & PUC',
          icon: <WrenchIcon size={20} color={palette.primary} />,
        },
        {
          route: 'GoogleSplit',
          label: 'Google Split',
          sub: 'Split bills & track settlements',
          icon: <SpendIcon size={20} color={palette.primary} />,
        },
        {
          route: 'Coach',
          label: 'Money Coach',
          sub: 'Can I afford this? & daily tips',
          icon: <CoachIcon size={20} color={palette.primary} />,
        },
      ],
    },
    {
      title: 'App',
      items: [
        {
          route: 'Settings',
          label: 'Settings',
          sub: `Theme, API sync (${syncStatus}) & notifications`,
          icon: <SettingsIcon size={20} color={palette.primary} />,
        },
      ],
    },
  ];

  return (
    <ScreenContainer>
      {groups.map((group) => (
        <Card key={group.title}>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted, textTransform: 'uppercase' }]}>
            {group.title}
          </Text>
          <View style={{ gap: 8 }}>
            {group.items.map((item) => (
              <Pressable
                key={item.route}
                onPress={() => navigation.navigate(item.route)}
                style={({ pressed }) => [
                  styles.row,
                  {
                    backgroundColor: pressed ? palette.surfaceMuted : palette.surfaceElevated,
                    borderColor: palette.borderSubtle,
                  },
                ]}
              >
                <View style={[styles.iconBox, { backgroundColor: palette.surfaceMuted }]}>
                  {item.icon}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>{item.label}</Text>
                  <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]} numberOfLines={1}>
                    {item.sub}
                  </Text>
                </View>
                <ChevronRightIcon size={18} color={palette.textMuted} />
              </Pressable>
            ))}
          </View>
        </Card>
      ))}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
