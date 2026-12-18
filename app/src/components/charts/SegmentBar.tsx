import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

export type Segment = { key: string; value: number; color: string };

/**
 * Part-to-whole bar: one row split into segments, 2px surface gaps between
 * fills and rounded outer ends. Identity is carried by the legend beside it.
 */
export function SegmentBar({ segments, height = 14, gap = 2, surface = '#FFFFFF' }: {
  segments: Segment[]; height?: number; gap?: number; surface?: string;
}) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  if (total <= 0) return <View style={{ height, borderRadius: 4, backgroundColor: '#F1ECE6' }} />;
  const visible = segments.filter((s) => s.value > 0);
  return (
    <Animated.View entering={FadeIn.duration(500)} style={{ flexDirection: 'row', height, borderRadius: 4, overflow: 'hidden', backgroundColor: surface }}>
      {visible.map((s, i) => (
        <View
          key={s.key}
          accessibilityLabel={`${s.key} ${Math.round((s.value / total) * 100)} percent`}
          style={{ flex: s.value / total, backgroundColor: s.color, marginLeft: i === 0 ? 0 : gap, minWidth: 3 }}
        />
      ))}
    </Animated.View>
  );
}
