import { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius } from '@/theme';
import { AppText } from './AppText';

type Props = TextInputProps & {
  label?: string;
  error?: string | null;
  icon?: keyof typeof Ionicons.glyphMap;
  secureToggle?: boolean;
};

export const Input = forwardRef<TextInputInstance, Props>(function Input(
  { label, error, icon, secureToggle, onFocus, onBlur, style, secureTextEntry, ...rest },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const borderColor = error ? colors.danger : focused ? colors.teal : colors.border;

  return (
    <View style={{ gap: 6 }}>
      {label && <AppText variant="small" color={colors.inkSoft}>{label}</AppText>}
      <View style={[styles.field, { borderColor }, focused && styles.focused]}>
        {icon && <Ionicons name={icon} size={19} color={focused ? colors.tealDeep : colors.inkMuted} />}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.inkMuted}
          selectionColor={colors.tealDeep}
          secureTextEntry={secureToggle ? hidden : secureTextEntry}
          onFocus={(e) => { setFocused(true); onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          style={[styles.input, style]}
          {...rest}
        />
        {secureToggle && (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={10} accessibilityLabel={hidden ? 'Show password' : 'Hide password'}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.inkMuted} />
          </Pressable>
        )}
      </View>
      {!!error && (
        <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOut.duration(150)}>
          <AppText variant="small" color={colors.danger}>{error}</AppText>
        </Animated.View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 56,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    borderWidth: 1.5,
    backgroundColor: colors.surface,
  },
  focused: { backgroundColor: '#FCFFFE' },
  input: { flex: 1, height: '100%', fontFamily: fonts.medium, fontSize: 15, color: colors.ink, outlineWidth: 0, outlineStyle: 'none' } as object,
});
