import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Nemo, type NemoMood } from '@/components/nemo/Nemo';
import { AppText, Button } from '@/components/ui';
import { catMeta, formatDate, formatMoney, monthLabel, shiftMonth, monthKey, prettyText } from '@/lib/format';
import type { Basis, Transaction } from '@/lib/types';
import { colors, radius, shadow, space } from '@/theme';

/** Marks a figure as real (from transactions) or estimated (from answers / recurring income). */
export function BasisBadge({ basis, dark }: { basis: Basis; dark?: boolean }) {
  const actual = basis === 'actual';
  return (
    <View style={[styles.badge, { backgroundColor: dark ? 'rgba(255,255,255,0.14)' : actual ? colors.tealSoft : colors.goldSoft }]}>
      <Ionicons name={actual ? 'checkmark-circle' : 'pulse'} size={11} color={dark ? '#CFF3EA' : actual ? colors.tealDark : '#9A6B00'} />
      <AppText variant="caption" color={dark ? '#CFF3EA' : actual ? colors.tealDark : '#9A6B00'} style={{ fontSize: 10 }}>
        {actual ? 'ACTUAL' : 'ESTIMATE'}
      </AppText>
    </View>
  );
}

export function TxRow({ tx, onPress }: { tx: Transaction; onPress?: () => void }) {
  const meta = catMeta(tx.category);
  const income = tx.type === 'income';
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.tx, pressed && { opacity: 0.7 }]} accessibilityRole="button">
      <View style={[styles.txIcon, { backgroundColor: `${meta.color}1F` }]}>
        <Ionicons name={meta.icon} size={18} color={meta.color} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="bodyStrong" numberOfLines={1}>{prettyText(tx.description) || meta.label}</AppText>
        <AppText variant="small" color={colors.inkMuted}>
          {formatDate(tx.date)} · {meta.label}{tx.origin === 'statement' ? ' · Statement' : ''}
        </AppText>
      </View>
      <AppText variant="bodyStrong" color={income ? colors.success : colors.ink}>
        {income ? '+' : '−'}{formatMoney(tx.amount)}
      </AppText>
    </Pressable>
  );
}

export function MonthSwitcher({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const isCurrent = month === monthKey();
  const step = (d: number) => { Haptics.selectionAsync().catch(() => {}); onChange(shiftMonth(month, d)); };
  return (
    <View style={styles.switcher}>
      <Pressable onPress={() => step(-1)} hitSlop={10} accessibilityLabel="Previous month" style={styles.switchBtn}>
        <Ionicons name="chevron-back" size={18} color={colors.ink} />
      </Pressable>
      <AppText variant="bodyStrong" style={{ minWidth: 118, textAlign: 'center' }}>{monthLabel(month)}</AppText>
      <Pressable onPress={() => !isCurrent && step(1)} hitSlop={10} accessibilityLabel="Next month" style={[styles.switchBtn, isCurrent && { opacity: 0.3 }]}>
        <Ionicons name="chevron-forward" size={18} color={colors.ink} />
      </Pressable>
    </View>
  );
}

export function Fab({ onPress, label = 'Add transaction' }: { onPress: () => void; label?: string }) {
  return (
    <Pressable
      accessibilityLabel={label}
      onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); onPress(); }}
      style={({ pressed }) => [styles.fab, shadow.button, pressed && { transform: [{ scale: 0.94 }] }]}
    >
      <Ionicons name="add" size={28} color={colors.white} />
    </Pressable>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHead}>
      <AppText variant="h3">{title}</AppText>
      {action && <AppText variant="bodyStrong" color={colors.tealDeep} onPress={onAction} suppressHighlighting>{action}</AppText>}
    </View>
  );
}

export function EmptyState({ mood = 'curious', title, body, cta, onCta }: { mood?: NemoMood; title: string; body: string; cta?: string; onCta?: () => void }) {
  return (
    <View style={styles.empty}>
      <Nemo mood={mood} size={96} />
      <AppText variant="h3" center>{title}</AppText>
      <AppText variant="small" color={colors.inkSoft} center>{body}</AppText>
      {cta && <Button title={cta} size="md" onPress={onCta} style={{ marginTop: space.sm }} />}
    </View>
  );
}

export const openTx = (id?: string, type?: 'income' | 'expense') =>
  router.push({ pathname: '/transaction', params: { ...(id ? { id } : {}), ...(type ? { type } : {}) } });

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 3, borderRadius: radius.pill, alignSelf: 'flex-start' },
  tx: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  txIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  switcher: { flexDirection: 'row', alignItems: 'center', gap: space.xs, backgroundColor: colors.surface, borderRadius: radius.pill, padding: 4, alignSelf: 'center' },
  switchBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  fab: { position: 'absolute', right: space.xl, bottom: space.xl, width: 58, height: 58, borderRadius: 29, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.md },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl, paddingHorizontal: space.lg },
});
