import { Text, type TextProps } from 'react-native';
import { colors, type as typeScale, type TypeVariant } from '@/theme';

type Props = TextProps & {
  variant?: TypeVariant;
  color?: string;
  center?: boolean;
};

export function AppText({ variant = 'body', color = colors.ink, center, style, ...rest }: Props) {
  return (
    <Text
      {...rest}
      style={[typeScale[variant], { color }, center && { textAlign: 'center' }, style]}
    />
  );
}
