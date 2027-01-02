import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeContext';
import { RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';
import { CheckIcon, ChevronDownIcon } from './Icons';

export function Card({
  children,
  hero = false,
  style,
}: {
  children: React.ReactNode;
  hero?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: palette.borderSubtle,
        },
        hero && {
          borderLeftWidth: 4,
          borderLeftColor: palette.primary,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SubCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        styles.subCard,
        {
          backgroundColor: palette.surfaceMuted,
          borderColor: palette.borderSubtle,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export type BadgeTone = 'neutral' | 'good' | 'warn' | 'bad' | 'primary' | 'secondary';

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const { palette } = useTheme();
  const colors = (() => {
    switch (tone) {
      case 'good':
        return { bg: palette.successBg, fg: palette.success, border: palette.success };
      case 'warn':
        return { bg: palette.warningBg, fg: palette.warning, border: palette.warning };
      case 'bad':
        return { bg: palette.errorBg, fg: palette.error, border: palette.error };
      case 'primary':
        return { bg: palette.primarySoft, fg: palette.primary, border: palette.primary };
      case 'secondary':
        return { bg: palette.secondarySoft, fg: palette.secondary, border: palette.secondary };
      default:
        return { bg: palette.surfaceMuted, fg: palette.textMuted, border: palette.borderSubtle };
    }
  })();

  return (
    <View style={[styles.badge, { backgroundColor: colors.bg, borderColor: colors.border }]}>
      <Text style={[styles.badgeText, { color: colors.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function KpiCard({
  label,
  value,
  meta,
  badgeLabel,
  badgeTone = 'neutral',
  style,
}: {
  label: string;
  value: string;
  meta?: string;
  badgeLabel?: string;
  badgeTone?: BadgeTone;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        styles.kpiCard,
        {
          backgroundColor: palette.surface,
          borderColor: palette.borderSubtle,
        },
        style,
      ]}
    >
      <View style={styles.kpiHeader}>
        <Text style={[styles.kpiLabel, { color: palette.textMuted }]} numberOfLines={1}>
          {label}
        </Text>
        {badgeLabel ? <Badge label={badgeLabel} tone={badgeTone} /> : null}
      </View>
      <Text style={[TYPOGRAPHY.kpiValue, { color: palette.text }]} numberOfLines={1}>
        {value}
      </Text>
      {meta ? (
        <Text style={[styles.kpiMeta, { color: palette.textMuted }]} numberOfLines={2}>
          {meta}
        </Text>
      ) : null}
    </View>
  );
}

export function ActionButton({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  compact = false,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette, reduceMotion } = useTheme();
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const colors = (() => {
    switch (variant) {
      case 'primary':
        return { bg: palette.primary, fg: palette.onPrimary, border: palette.primary };
      case 'secondary':
        return { bg: palette.secondary, fg: palette.onSecondary, border: palette.secondary };
      case 'danger':
        return { bg: palette.error, fg: palette.onStatus, border: palette.error };
      case 'ghost':
        return { bg: 'transparent', fg: palette.error, border: 'transparent' };
      default:
        return { bg: palette.surface, fg: palette.text, border: palette.border };
    }
  })();

  const isDisabled = disabled || loading;

  return (
    <Animated.View style={[animStyle, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        disabled={isDisabled}
        onPressIn={() => {
          if (!reduceMotion) scale.value = withSpring(0.97, { damping: 18, stiffness: 320 });
        }}
        onPressOut={() => {
          if (!reduceMotion) scale.value = withSpring(1, { damping: 18, stiffness: 320 });
        }}
        onPress={onPress}
        style={[
          styles.btn,
          compact && styles.btnCompact,
          {
            backgroundColor: colors.bg,
            borderColor: colors.border,
            opacity: isDisabled ? 0.55 : 1,
          },
        ]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={colors.fg} />
        ) : (
          <>
            {icon}
            <Text style={[styles.btnText, compact && styles.btnTextCompact, { color: colors.fg }]}>
              {label}
            </Text>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

/**
 * Hold-to-Confirm button for irreversible financial deletes/resets.
 */
export function HoldToConfirmButton({
  label,
  onConfirm,
  holdDurationMs = 650,
}: {
  label: string;
  onConfirm: () => void;
  holdDurationMs?: number;
}) {
  const { palette, reduceMotion } = useTheme();
  const progress = useSharedValue(0);
  const [holding, setHolding] = useState(false);

  useEffect(() => {
    if (!holding) return;
    const timer = setTimeout(() => {
      setHolding(false);
      progress.value = 0;
      onConfirm();
    }, holdDurationMs);
    return () => clearTimeout(timer);
  }, [holding, holdDurationMs, onConfirm, progress]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(progress.value * 100)}%`,
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Press and hold to confirm"
      onPressIn={() => {
        setHolding(true);
        progress.value = reduceMotion ? 1 : withTiming(1, { duration: holdDurationMs });
      }}
      onPressOut={() => {
        setHolding(false);
        progress.value = withTiming(0, { duration: 150 });
      }}
      style={[
        styles.holdBtn,
        {
          borderColor: palette.error,
          backgroundColor: palette.errorBg,
        },
      ]}
    >
      <Animated.View
        style={[
          styles.holdFill,
          { backgroundColor: palette.error },
          fillStyle,
        ]}
      />
      <Text style={[styles.holdText, { color: holding ? palette.onStatus : palette.error }]}>
        {holding ? 'Keep holding...' : label}
      </Text>
    </Pressable>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  hint,
  keyboardType = 'default',
  multiline = false,
  prefix,
  maxLength,
  editable = true,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  error?: string;
  hint?: string;
  keyboardType?: KeyboardTypeOptions;
  multiline?: boolean;
  prefix?: string;
  maxLength?: number;
  editable?: boolean;
}) {
  const { palette } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.fieldWrap}>
      <Text style={[styles.fieldLabel, { color: palette.text }]}>{label}</Text>
      <View
        style={[
          styles.inputBox,
          {
            backgroundColor: editable ? palette.surface : palette.surfaceMuted,
            borderColor: error ? palette.error : focused ? palette.primary : palette.border,
            borderWidth: error || focused ? 2 : 1,
          },
          multiline && styles.inputBoxMultiline,
        ]}
      >
        {prefix ? (
          <View
            style={[
              styles.prefixSlot,
              { backgroundColor: palette.surfaceMuted, borderRightColor: palette.borderSubtle },
            ]}
          >
            <Text style={[styles.prefixText, { color: palette.textMuted }]}>{prefix}</Text>
          </View>
        ) : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={palette.textMuted}
          keyboardType={keyboardType}
          multiline={multiline}
          maxLength={maxLength}
          editable={editable}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            styles.input,
            { color: palette.text },
            multiline && styles.inputMultiline,
          ]}
        />
      </View>
      {error ? (
        <Text style={[styles.fieldError, { color: palette.error }]}>{error}</Text>
      ) : hint ? (
        <Text style={[styles.fieldHint, { color: palette.textMuted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function SegmentedPills<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        styles.segmentedWrap,
        { backgroundColor: palette.surfaceMuted, borderColor: palette.borderSubtle },
      ]}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(opt.value)}
            style={[
              styles.segmentedItem,
              active && { backgroundColor: palette.primary },
            ]}
          >
            <Text
              style={[
                styles.segmentedText,
                { color: active ? palette.onPrimary : palette.textMuted },
              ]}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Magnetic Underline Tabs for top-level screen sections.
 */
export function UnderlineTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const { palette, reduceMotion } = useTheme();
  const [layouts, setLayouts] = useState<Record<string, { x: number; width: number }>>({});
  const indicatorX = useSharedValue(0);
  const indicatorW = useSharedValue(0);

  useEffect(() => {
    const target = layouts[value];
    if (!target) return;
    if (reduceMotion) {
      indicatorX.value = target.x;
      indicatorW.value = target.width;
    } else {
      indicatorX.value = withSpring(target.x, { damping: 20, stiffness: 260 });
      indicatorW.value = withSpring(target.width, { damping: 20, stiffness: 260 });
    }
  }, [value, layouts, reduceMotion, indicatorX, indicatorW]);

  const barStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.value }],
    width: indicatorW.value,
  }));

  const onTabLayout = (id: string, e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    setLayouts((prev) => ({ ...prev, [id]: { x, width } }));
  };

  return (
    <View style={[styles.tabBar, { borderBottomColor: palette.borderSubtle }]}>
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <Pressable
            key={tab.value}
            onLayout={(e) => onTabLayout(tab.value, e)}
            onPress={() => onChange(tab.value)}
            style={styles.tabBtn}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Text
              style={[
                styles.tabBtnText,
                { color: active ? palette.primary : palette.textMuted },
              ]}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
      <Animated.View
        style={[
          styles.tabIndicator,
          { backgroundColor: palette.primary },
          barStyle,
        ]}
      />
    </View>
  );
}

export function FilterChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { palette } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? palette.primary : palette.surface,
          borderColor: selected ? palette.primary : palette.border,
        },
      ]}
    >
      <Text
        style={[
          styles.chipText,
          { color: selected ? palette.onPrimary : palette.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function ProgressBar({
  ratio,
  tone = 'good',
}: {
  ratio: number;
  tone?: 'good' | 'warn' | 'bad' | 'primary';
}) {
  const { palette } = useTheme();
  const clamped = Math.max(0, Math.min(1, ratio));
  const fill =
    tone === 'bad'
      ? palette.error
      : tone === 'warn'
        ? palette.warning
        : tone === 'primary'
          ? palette.primary
          : palette.success;

  return (
    <View style={[styles.progressTrack, { backgroundColor: palette.surfaceMuted }]}>
      <View
        style={[
          styles.progressFill,
          { width: `${Math.round(clamped * 100)}%`, backgroundColor: fill },
        ]}
      />
    </View>
  );
}

export function AccordionSection({
  title,
  subtitle,
  defaultOpen = false,
  children,
}: {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const { palette, reduceMotion } = useTheme();
  const [open, setOpen] = useState(defaultOpen);
  const rotation = useSharedValue(defaultOpen ? 180 : 0);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    rotation.value = reduceMotion
      ? next
        ? 180
        : 0
      : withTiming(next ? 180 : 0, { duration: 180 });
  };

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  return (
    <View
      style={[
        styles.accordion,
        { backgroundColor: palette.surfaceMuted, borderColor: palette.borderSubtle },
      ]}
    >
      <Pressable
        onPress={toggle}
        style={styles.accordionHeader}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <View style={{ flex: 1 }}>
          <Text style={[styles.accordionTitle, { color: palette.text }]}>{title}</Text>
          {subtitle ? (
            <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>{subtitle}</Text>
          ) : null}
        </View>
        <Animated.View style={chevronStyle}>
          <ChevronDownIcon size={18} color={palette.textMuted} />
        </Animated.View>
      </Pressable>
      {open ? <View style={styles.accordionBody}>{children}</View> : null}
    </View>
  );
}

export function StaggeredItem({
  index,
  children,
}: {
  index: number;
  children: React.ReactNode;
}) {
  const { reduceMotion } = useTheme();
  if (reduceMotion || index > 7) {
    return <View>{children}</View>;
  }
  return (
    <Animated.View entering={FadeInDown.duration(180).delay(index * 35)}>
      {children}
    </Animated.View>
  );
}

export function SkeletonCard() {
  const { palette } = useTheme();
  return (
    <Card>
      <View style={[styles.skeletonLine, { width: '45%', height: 16, backgroundColor: palette.surfaceMuted }]} />
      <View style={[styles.skeletonLine, { width: '70%', height: 28, backgroundColor: palette.surfaceMuted }]} />
      <View style={[styles.skeletonLine, { width: '90%', height: 14, backgroundColor: palette.surfaceMuted }]} />
    </Card>
  );
}

export function EmptyState({
  title,
  message,
  actionLabel,
  onAction,
}: {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        styles.emptyState,
        { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
      ]}
    >
      <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>{title}</Text>
      <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>{message}</Text>
      {actionLabel && onAction ? (
        <ActionButton label={actionLabel} onPress={onAction} compact />
      ) : null}
    </View>
  );
}

export function CopyChip({ label, onCopy }: { label: string; onCopy: () => void }) {
  const { palette } = useTheme();
  const [copied, setCopied] = useState(false);

  const handlePress = () => {
    onCopy();
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Pressable
      onPress={handlePress}
      style={[
        styles.chip,
        {
          backgroundColor: copied ? palette.successBg : palette.surface,
          borderColor: copied ? palette.success : palette.border,
        },
      ]}
    >
      {copied ? <CheckIcon size={16} color={palette.success} /> : null}
      <Text style={[styles.chipText, { color: copied ? palette.success : palette.text }]}>
        {copied ? 'Copied' : label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  subCard: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  badge: {
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  kpiCard: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: SPACING.lg,
    gap: 6,
  },
  kpiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  kpiLabel: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  kpiMeta: {
    fontSize: 13,
    lineHeight: 18,
  },
  btn: {
    minHeight: 46,
    borderRadius: RADII.sm,
    borderWidth: 1,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnCompact: {
    minHeight: 40,
    paddingHorizontal: 12,
  },
  btnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  btnTextCompact: {
    fontSize: 14,
  },
  holdBtn: {
    minHeight: 46,
    borderRadius: RADII.sm,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  holdFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
  },
  holdText: {
    fontSize: 14,
    fontWeight: '700',
  },
  fieldWrap: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  fieldHint: {
    fontSize: 13,
    lineHeight: 18,
  },
  fieldError: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },
  inputBox: {
    minHeight: 46,
    borderRadius: RADII.sm,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  inputBoxMultiline: {
    minHeight: 92,
    alignItems: 'flex-start',
  },
  prefixSlot: {
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRightWidth: 1,
  },
  prefixText: {
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  inputMultiline: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  segmentedWrap: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: 4,
    gap: 4,
  },
  segmentedItem: {
    flex: 1,
    minHeight: 40,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  segmentedText: {
    fontSize: 13,
    fontWeight: '600',
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    position: 'relative',
  },
  tabBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    height: 3,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RADII.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  progressTrack: {
    height: 8,
    borderRadius: RADII.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
  accordion: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    overflow: 'hidden',
  },
  accordionHeader: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  accordionTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  accordionBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 12,
  },
  skeletonLine: {
    borderRadius: 6,
  },
  emptyState: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: RADII.sm,
    padding: SPACING.lg,
    gap: SPACING.sm,
    alignItems: 'flex-start',
  },
});
