import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, shadow, space } from '@/theme';

type Props = { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; flat?: boolean };

export function Card({ children, style, onPress, flat }: Props) {
  const base: ViewStyle = { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, ...(flat ? { borderWidth: 1, borderColor: colors.border } : shadow.card) };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [base, style, pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }]}>
      {children}
    </Pressable>
  );
}
