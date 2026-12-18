import { useState } from 'react';
import { StyleSheet, TextInput, View, type ViewStyle } from 'react-native';
import { colors, fonts, radius } from '@/theme';
import { AppText } from './AppText';

type Props = {
  value: number | undefined;
  onChange: (n: number | undefined) => void;
  size?: 'hero' | 'row';
  placeholder?: string;
  autoFocus?: boolean;
  style?: ViewStyle;
  onSubmit?: () => void;
};

const toText = (n: number | undefined) => (n == null ? '' : Math.round(n).toLocaleString('en-IN'));

/** ₹ amount field that formats with Indian digit grouping as you type. */
export function MoneyInput({ value, onChange, size = 'row', placeholder = '0', autoFocus, style, onSubmit }: Props) {
  const [focused, setFocused] = useState(false);
  const hero = size === 'hero';
  return (
    <View style={[hero ? styles.hero : styles.row, focused && !hero && { borderColor: colors.teal }, style]}>
      <AppText style={[hero ? styles.heroSymbol : styles.rowSymbol, { color: value ? colors.ink : colors.inkMuted }]}>₹</AppText>
      <TextInput
        value={toText(value)}
        onChangeText={(t) => {
          const digits = t.replace(/[^\d]/g, '').slice(0, 10);
          onChange(digits ? Number(digits) : undefined);
        }}
        keyboardType="number-pad"
        placeholder={placeholder}
        placeholderTextColor={colors.inkMuted}
        selectionColor={colors.tealDeep}
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        returnKeyType="done"
        onSubmitEditing={onSubmit}
        style={[
          hero ? styles.heroInput : styles.rowInput,
          // Size the hero field to its text so the ₹ stays snug beside the number.
          hero && { width: Math.max(1, (toText(value) || placeholder).length) * 29 + 12 },
          { outlineWidth: 0, outlineStyle: 'none' } as object,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  heroSymbol: { fontFamily: fonts.bold, fontSize: 34, marginRight: 4 },
  heroInput: { fontFamily: fonts.extrabold, fontSize: 48, color: colors.ink, textAlign: 'left', letterSpacing: -1, padding: 0 },
  row: {
    flexDirection: 'row', alignItems: 'center', height: 46, width: 128, paddingHorizontal: 12,
    borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.bg,
  },
  rowSymbol: { fontFamily: fonts.semibold, fontSize: 15, marginRight: 2 },
  rowInput: { flex: 1, minWidth: 0, width: '100%', height: '100%', fontFamily: fonts.semibold, fontSize: 16, color: colors.ink, textAlign: 'right' },
});
