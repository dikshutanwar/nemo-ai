import { Pressable, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '@/theme';
import { AppText } from './AppText';

type Props = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  emoji?: string;
  size?: 'md' | 'lg';
  check?: boolean;
};

export function Chip({ label, selected, onPress, emoji, size = 'md', check }: Props) {
  const anim = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(selected ? 1.03 : 1, { damping: 14 }) }],
    backgroundColor: withTiming(selected ? colors.ink : colors.surface, { duration: 160 }),
    borderColor: withTiming(selected ? colors.ink : colors.border, { duration: 160 }),
  }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress?.();
      }}
    >
      <Animated.View style={[styles.chip, size === 'lg' && styles.lg, anim]}>
        {emoji && <AppText style={{ fontSize: size === 'lg' ? 20 : 16 }}>{emoji}</AppText>}
        <AppText variant="bodyStrong" color={selected ? colors.white : colors.ink} style={{ fontSize: size === 'lg' ? 15 : 14 }}>
          {label}
        </AppText>
        {check && selected && <Ionicons name="checkmark-circle" size={18} color={colors.teal} />}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 16, height: 44, borderRadius: radius.pill, borderWidth: 1.5,
  },
  lg: { height: 54, paddingHorizontal: 18, borderRadius: radius.lg },
});
