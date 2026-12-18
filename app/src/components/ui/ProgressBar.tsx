import { View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { colors } from '@/theme';

export function ProgressBar({ value, color = colors.teal, height = 8, style, track = colors.surfaceAlt }: {
  value: number; color?: string; height?: number; style?: ViewStyle; track?: string;
}) {
  const pct = Math.max(0, Math.min(1, value || 0));
  const fill = useAnimatedStyle(() => ({ width: withSpring(`${pct * 100}%`, { damping: 18, stiffness: 120 }) }));
  return (
    <View style={[{ height, borderRadius: height, backgroundColor: track, overflow: 'hidden' }, style]}>
      <Animated.View style={[{ height: '100%', borderRadius: height, backgroundColor: color }, fill]} />
    </View>
  );
}
