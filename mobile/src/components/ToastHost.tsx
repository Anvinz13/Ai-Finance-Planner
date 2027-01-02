import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { RADII, SPACING } from '../theme/tokens';
import { CloseIcon } from './Icons';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'good' | 'bad' | 'info';
}

export function ToastHost({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  if (toasts.length === 0) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.container, { bottom: Math.max(82, insets.bottom + 76) }]}
    >
      {toasts.map((t) => {
        const accentColor =
          t.tone === 'good'
            ? palette.success
            : t.tone === 'bad'
              ? palette.error
              : palette.secondary;
        return (
          <View
            key={t.id}
            style={[
              styles.toast,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.border,
                borderLeftColor: accentColor,
              },
            ]}
          >
            <Text style={[styles.text, { color: palette.text }]}>{t.text}</Text>
            <Pressable
              onPress={() => onDismiss(t.id)}
              hitSlop={10}
              accessibilityLabel="Dismiss notification"
            >
              <CloseIcon size={16} color={palette.textMuted} />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: SPACING.lg,
    right: SPACING.lg,
    gap: SPACING.sm,
    zIndex: 60,
  },
  toast: {
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    elevation: 4,
  },
  text: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
});
