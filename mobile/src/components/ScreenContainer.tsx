import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionButton, SkeletonCard } from './ui';
import { useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import { SPACING, TYPOGRAPHY } from '../theme/tokens';

export function ScreenContainer({
  children,
  scroll = true,
  refreshable = true,
  bottomPadding = 96,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  refreshable?: boolean;
  bottomPadding?: number;
}) {
  const { palette } = useTheme();
  const { loading, loadError, syncing, reloadLocal, runSync } = useAppState();
  const insets = useSafeAreaInsets();

  if (loading) {
    return (
      <View style={[styles.root, { backgroundColor: palette.bg, padding: SPACING.lg, gap: SPACING.lg }]}>
        <SkeletonCard />
        <SkeletonCard />
      </View>
    );
  }

  const content = (
    <View style={[styles.inner, { paddingBottom: bottomPadding + insets.bottom }]}>
      {loadError ? (
        <View
          style={[
            styles.errorBanner,
            { backgroundColor: palette.errorBg, borderColor: palette.error },
          ]}
        >
          <Text style={[TYPOGRAPHY.body, { color: palette.error, flex: 1 }]}>{loadError}</Text>
          <ActionButton label="Retry" onPress={() => void reloadLocal()} compact />
        </View>
      ) : null}
      {children}
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: palette.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {scroll ? (
        <ScrollView
          style={styles.root}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            refreshable ? (
              <RefreshControl
                refreshing={syncing}
                onRefresh={() => void runSync()}
                tintColor={palette.primary}
                colors={[palette.primary]}
              />
            ) : undefined
          }
        >
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  inner: {
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: 10,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
});
