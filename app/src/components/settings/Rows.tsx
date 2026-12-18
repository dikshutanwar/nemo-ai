import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppText, Card } from '@/components/ui';
import { colors, space } from '@/theme';

type Icon = keyof typeof Ionicons.glyphMap;

export function SettingsHeader({ title }: { title: string }) {
  return (
    <View style={styles.head}>
      <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Back" style={styles.back}>
        <Ionicons name="chevron-back" size={22} color={colors.ink} />
      </Pressable>
      <AppText variant="h3" style={{ flex: 1, textAlign: 'center' }}>{title}</AppText>
      <View style={styles.back} />
    </View>
  );
}

export function Group({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      {title && <AppText variant="caption" color={colors.inkMuted} style={{ marginLeft: space.xs }}>{title.toUpperCase()}</AppText>}
      <Card style={{ paddingVertical: space.xs, paddingHorizontal: space.lg }}>{children}</Card>
    </View>
  );
}

export function Row({ icon, label, sub, onPress, value, danger, first, toggle, onToggle, tint = colors.tealDeep }: {
  icon: Icon; label: string; sub?: string; onPress?: () => void; value?: string; danger?: boolean; first?: boolean;
  toggle?: boolean; onToggle?: (v: boolean) => void; tint?: string;
}) {
  const color = danger ? colors.danger : tint;
  const isToggle = toggle !== undefined;
  return (
    <Pressable
      onPress={isToggle ? () => onToggle?.(!toggle) : onPress}
      style={({ pressed }) => [styles.row, !first && styles.border, pressed && !isToggle && { opacity: 0.6 }]}
      accessibilityRole={isToggle ? 'switch' : 'button'}
      accessibilityState={isToggle ? { checked: toggle } : undefined}
      accessibilityLabel={label}
    >
      <View style={[styles.icon, { backgroundColor: danger ? colors.dangerSoft : colors.tealSoft }]}>
        <Ionicons name={icon} size={17} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="bodyStrong" color={danger ? colors.danger : colors.ink}>{label}</AppText>
        {sub && <AppText variant="small" color={colors.inkSoft}>{sub}</AppText>}
      </View>
      {value && <AppText variant="small" color={colors.inkMuted}>{value}</AppText>}
      {isToggle
        ? <Switch value={toggle} onValueChange={onToggle} trackColor={{ true: colors.teal, false: colors.border }} thumbColor={colors.white} />
        : onPress && <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  back: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  border: { borderTopWidth: 1, borderTopColor: colors.border },
  icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
