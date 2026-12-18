import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { AppText } from '@/components/ui';
import { formatCompact, formatMoney, monthLabel } from '@/lib/format';
import type { TrendPoint } from '@/lib/types';
import { colors, radius, space } from '@/theme';

// Validated pair (dataviz check: normal-vision ΔE 28, CVD ΔE 12.6). Contrast
// below 3:1 on white is relieved by the legend and the tap-to-read value row.
export const INCOME_BAR = '#00b894';
export const EXPENSE_BAR = '#f47230';

/**
 * Income vs spending per month: grouped bars on one shared axis, rounded tops,
 * 2px gap between the pair. Tapping a month reads its exact values.
 */
export function TrendBars({ data, selected, onSelect, height = 120 }: {
  data: TrendPoint[]; selected?: string; onSelect?: (month: string) => void; height?: number;
}) {
  const [active, setActive] = useState<string | null>(selected ?? data.at(-1)?.month ?? null);
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expenses]));
  const point = data.find((d) => d.month === active);
  const empty = data.every((d) => d.income === 0 && d.expenses === 0);

  return (
    <View style={{ gap: space.md }}>
      <View style={styles.legendRow}>
        <Legend color={INCOME_BAR} label="Money in" />
        <Legend color={EXPENSE_BAR} label="Money out" />
        <View style={{ flex: 1 }} />
        <AppText variant="caption" color={colors.inkMuted}>ACTUAL · 6 MONTHS</AppText>
      </View>

      {point && !empty && (
        <Animated.View key={point.month} entering={FadeIn.duration(200)} style={styles.readout}>
          <AppText variant="bodyStrong">{monthLabel(point.month)}</AppText>
          <AppText variant="small" color={colors.inkSoft}>
            In {formatMoney(point.income)} · Out {formatMoney(point.expenses)} · {point.income - point.expenses >= 0 ? 'Saved' : 'Short'} {formatMoney(Math.abs(point.income - point.expenses))}
          </AppText>
        </Animated.View>
      )}

      <View style={[styles.plot, { height }]}>
        {/* recessive gridline at the max */}
        <View style={[styles.grid, { top: 0 }]} />
        <AppText variant="caption" color={colors.inkMuted} style={styles.maxLabel}>{formatCompact(max)}</AppText>
        {data.map((d) => {
          const isActive = d.month === active;
          return (
            <Pressable
              key={d.month}
              style={styles.group}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={`${monthLabel(d.month)}: in ${formatMoney(d.income)}, out ${formatMoney(d.expenses)}`}
              onPress={() => { Haptics.selectionAsync().catch(() => {}); setActive(d.month); onSelect?.(d.month); }}
            >
              <View style={[styles.bars, { opacity: active && !isActive ? 0.45 : 1 }]}>
                <View style={[styles.bar, { height: Math.max(2, (d.income / max) * height), backgroundColor: INCOME_BAR }]} />
                <View style={[styles.bar, { height: Math.max(2, (d.expenses / max) * height), backgroundColor: EXPENSE_BAR }]} />
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.axis}>
        {data.map((d) => (
          <AppText key={d.month} variant="caption" color={d.month === active ? colors.ink : colors.inkMuted} style={{ flex: 1, textAlign: 'center' }}>
            {monthLabel(d.month, 'short').toUpperCase()}
          </AppText>
        ))}
      </View>
      {empty && <AppText variant="small" color={colors.inkMuted} center>No transactions in the last 6 months yet.</AppText>}
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} />
      <AppText variant="small" color={colors.inkSoft}>{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  readout: { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: space.md, gap: 2 },
  plot: { marginTop: space.md, flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderBottomColor: colors.border },
  grid: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: colors.border, opacity: 0.6 },
  maxLabel: { position: 'absolute', top: -16, left: 0 },
  group: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  bar: { width: 12, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  axis: { flexDirection: 'row' },
});
