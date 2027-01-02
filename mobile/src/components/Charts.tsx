import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';
import { RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArcSlice(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startAngle: number,
  endAngle: number,
): string {
  const sweep = endAngle - startAngle;
  if (sweep >= 359.99) {
    const p1 = polarToCartesian(cx, cy, rOuter, 0);
    const p2 = polarToCartesian(cx, cy, rOuter, 180);
    const i1 = polarToCartesian(cx, cy, rInner, 0);
    const i2 = polarToCartesian(cx, cy, rInner, 180);
    return [
      `M ${p1.x} ${p1.y}`,
      `A ${rOuter} ${rOuter} 0 1 1 ${p2.x} ${p2.y}`,
      `A ${rOuter} ${rOuter} 0 1 1 ${p1.x} ${p1.y}`,
      `M ${i1.x} ${i1.y}`,
      `A ${rInner} ${rInner} 0 1 0 ${i2.x} ${i2.y}`,
      `A ${rInner} ${rInner} 0 1 0 ${i1.x} ${i1.y}`,
      'Z',
    ].join(' ');
  }
  const outerStart = polarToCartesian(cx, cy, rOuter, startAngle);
  const outerEnd = polarToCartesian(cx, cy, rOuter, endAngle);
  const innerEnd = polarToCartesian(cx, cy, rInner, endAngle);
  const innerStart = polarToCartesian(cx, cy, rInner, startAngle);
  const largeArc = sweep > 180 ? 1 : 0;
  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${innerStart.x} ${innerStart.y}`,
    'Z',
  ].join(' ');
}

export function DonutChart({
  slices,
  centerTitle,
  centerValue,
  size = 176,
}: {
  slices: DonutSlice[];
  centerTitle: string;
  centerValue: string;
  size?: number;
}) {
  const { palette } = useTheme();
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = size * 0.44;
  const rInner = size * 0.27;

  let currentAngle = 0;
  const paths =
    total > 0
      ? slices
          .filter((s) => s.value > 0)
          .map((s) => {
            const sweep = (s.value / total) * 360;
            const d = describeArcSlice(cx, cy, rOuter, rInner, currentAngle, currentAngle + sweep);
            currentAngle += sweep;
            return { ...s, d };
          })
      : [];

  return (
    <View style={styles.donutWrap}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <G>
            {paths.length === 0 ? (
              <Path
                d={describeArcSlice(cx, cy, rOuter, rInner, 0, 359.99)}
                fill={palette.surfaceMuted}
              />
            ) : (
              paths.map((p) => <Path key={p.label} d={p.d} fill={p.color} />)
            )}
          </G>
        </Svg>
        <View style={styles.donutCenter} pointerEvents="none">
          <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]} numberOfLines={1}>
            {centerTitle}
          </Text>
          <Text style={[styles.donutValue, { color: palette.text }]} numberOfLines={1}>
            {centerValue}
          </Text>
        </View>
      </View>

      <View style={styles.legendList}>
        {slices.map((s) => {
          const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
          return (
            <View key={s.label} style={styles.legendRow}>
              <View style={[styles.swatch, { backgroundColor: s.color }]} />
              <Text style={[styles.legendLabel, { color: palette.text }]} numberOfLines={1}>
                {s.label}
              </Text>
              <Text style={[styles.legendPct, { color: palette.textMuted }]}>{pct}%</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export interface StackedDayBar {
  key: string;
  label: string;
  needsMinor: number;
  wantsMinor: number;
  totalMinor: number;
}

export function SevenDayBarChart({
  days,
  maxMinor,
  selectedKey,
  onSelect,
}: {
  days: StackedDayBar[];
  maxMinor: number;
  selectedKey: string;
  onSelect: (key: string) => void;
}) {
  const { palette } = useTheme();
  const safeMax = Math.max(1, maxMinor);

  return (
    <View style={styles.barChartWrap}>
      <View style={styles.barLegendRow}>
        <View style={styles.barLegendItem}>
          <View style={[styles.swatch, { backgroundColor: palette.secondary }]} />
          <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>Needs</Text>
        </View>
        <View style={styles.barLegendItem}>
          <View style={[styles.swatch, { backgroundColor: palette.primary }]} />
          <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>Wants</Text>
        </View>
      </View>

      <View style={styles.barsRow}>
        {days.map((day) => {
          const needsH = Math.round((day.needsMinor / safeMax) * 100);
          const wantsH = Math.round((day.wantsMinor / safeMax) * 100);
          const active = day.key === selectedKey;
          return (
            <Pressable
              key={day.key}
              onPress={() => onSelect(day.key)}
              style={[
                styles.barCol,
                active && { backgroundColor: palette.selectedBg, borderRadius: RADII.sm },
              ]}
            >
              <View style={[styles.barTrack, { backgroundColor: palette.surfaceMuted }]}>
                {wantsH > 0 ? (
                  <View
                    style={[
                      styles.barSeg,
                      { height: `${Math.max(4, wantsH)}%`, backgroundColor: palette.primary },
                    ]}
                  />
                ) : null}
                {needsH > 0 ? (
                  <View
                    style={[
                      styles.barSeg,
                      { height: `${Math.max(4, needsH)}%`, backgroundColor: palette.secondary },
                    ]}
                  />
                ) : null}
              </View>
              <Text
                style={[
                  TYPOGRAPHY.caption,
                  { color: active ? palette.primary : palette.textMuted, fontWeight: active ? '700' : '500' },
                ]}
                numberOfLines={1}
              >
                {day.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  donutWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
    flexWrap: 'wrap',
  },
  donutCenter: {
    position: 'absolute',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  donutValue: {
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  legendList: {
    flex: 1,
    minWidth: 140,
    gap: 8,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  legendPct: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  barChartWrap: {
    gap: SPACING.sm,
  },
  barLegendRow: {
    flexDirection: 'row',
    gap: SPACING.lg,
  },
  barLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
    paddingTop: 8,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 2,
    gap: 6,
  },
  barTrack: {
    width: '100%',
    maxWidth: 28,
    height: 112,
    borderRadius: 6,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barSeg: {
    width: '100%',
  },
});
