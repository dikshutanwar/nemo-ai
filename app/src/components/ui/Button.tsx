import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { colors, radius, shadow } from '@/theme';
import { AppText } from './AppText';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

type Props = {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
  size?: 'md' | 'lg';
};

const look: Record<Variant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: colors.ink, fg: colors.white },
  secondary: { bg: colors.surface, fg: colors.ink, border: colors.border },
  ghost: { bg: 'transparent', fg: colors.inkSoft },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
};

export function Button({ title, onPress, variant = 'primary', loading, disabled, icon, style, size = 'lg' }: Props) {
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const l = look[variant];
  const inactive = disabled || loading;

  return (
    <Animated.View style={[anim, { borderRadius: radius.pill }, variant === 'primary' && !inactive && shadow.button, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !!inactive, busy: !!loading }}
        disabled={inactive}
        onPressIn={() => { scale.set(withSpring(0.96, { damping: 15, stiffness: 400 })); }}
        onPressOut={() => { scale.set(withSpring(1, { damping: 12, stiffness: 300 })); }}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          onPress?.();
        }}
        style={[
          styles.base,
          size === 'md' && styles.md,
          { backgroundColor: l.bg, opacity: disabled ? 0.45 : 1 },
          l.border && { borderWidth: 1.5, borderColor: l.border },
        ]}
      >
        {loading ? (
          <ActivityIndicator color={l.fg} />
        ) : (
          <View style={styles.row}>
            {icon}
            <AppText variant="bodyStrong" color={l.fg} style={{ fontSize: size === 'md' ? 14 : 16 }}>
              {title}
            </AppText>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: { height: 56, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  md: { height: 44, paddingHorizontal: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
