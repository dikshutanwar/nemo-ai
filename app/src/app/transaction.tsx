import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { ModalShell, confirm } from '@/components/finance/ModalShell';
import { AppText, Chip, Input, MoneyInput } from '@/components/ui';
import { api } from '@/lib/api';
import { checkSpendingAlerts, refreshNotifications } from '@/lib/notifications';
import { catMeta, EXPENSE_CATEGORIES, formatDate, INCOME_CATEGORIES } from '@/lib/format';
import type { Transaction } from '@/lib/types';
import { colors, radius, space } from '@/theme';

type Kind = 'expense' | 'income';
const dayOnly = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export default function TransactionSheet() {
  const params = useLocalSearchParams<{ id?: string; type?: Kind }>();
  const editing = !!params.id;
  const [loaded, setLoaded] = useState(!editing);
  const [type, setType] = useState<Kind>(params.type === 'income' ? 'income' : 'expense');
  const [amount, setAmount] = useState<number | undefined>();
  const [category, setCategory] = useState<string>(params.type === 'income' ? 'salary' : 'groceries');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(dayOnly(new Date()));
  const [origin, setOrigin] = useState<Transaction['origin']>('manual');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params.id) return;
    api<{ item: Transaction }>(`/finance/transactions/${params.id}`)
      .then(({ item }) => {
        setType(item.type); setAmount(item.amount); setCategory(item.category);
        setDescription(item.description); setDate(dayOnly(new Date(item.date))); setOrigin(item.origin);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoaded(true));
  }, [params.id]);

  const switchType = (t: Kind) => {
    setType(t);
    setCategory(t === 'income' ? 'salary' : 'groceries');
  };

  const today = dayOnly(new Date());
  const shiftDay = (d: number) => {
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + d);
    if (next <= today) { Haptics.selectionAsync().catch(() => {}); setDate(next); }
  };
  const dayLabel = date.getTime() === today.getTime() ? 'Today'
    : date.getTime() === today.getTime() - 864e5 ? 'Yesterday' : formatDate(date, 'long');

  const save = async () => {
    if (!amount || amount <= 0) { setError('Enter an amount greater than ₹0'); return; }
    setSaving(true); setError(null);
    // noon local time so the date never slips a day across time zones
    const body = { type, amount, category, description: description.trim(), date: new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12).toISOString() };
    try {
      if (editing) await api(`/finance/transactions/${params.id}`, { method: 'PATCH', body });
      else await api('/finance/transactions', { method: 'POST', body });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (type === 'expense') checkSpendingAlerts(body.date.slice(0, 7)).then(refreshNotifications);
      router.back();
    } catch (e: any) { setError(e.message); setSaving(false); }
  };

  const remove = async () => {
    if (!(await confirm('Delete transaction?', 'This removes it from your totals and budget.'))) return;
    try { await api(`/finance/transactions/${params.id}`, { method: 'DELETE' }); router.back(); }
    catch (e: any) { setError(e.message); }
  };

  const cats = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <ModalShell
      title={editing ? 'Edit transaction' : type === 'income' ? 'Add income' : 'Add expense'}
      onSave={save} saving={saving} error={error}
      saveLabel={editing ? 'Save changes' : 'Add'}
      onDelete={editing ? remove : undefined}
    >
      {!loaded ? <ActivityIndicator color={colors.teal} /> : (
        <>
          <View style={styles.segment}>
            {(['expense', 'income'] as const).map((t) => (
              <Pressable key={t} onPress={() => switchType(t)} style={[styles.segBtn, type === t && { backgroundColor: t === 'income' ? colors.success : colors.ink }]} accessibilityRole="tab" accessibilityState={{ selected: type === t }}>
                <Ionicons name={t === 'income' ? 'arrow-down' : 'arrow-up'} size={14} color={type === t ? colors.white : colors.inkMuted} />
                <AppText variant="bodyStrong" color={type === t ? colors.white : colors.inkMuted}>{t === 'income' ? 'Money in' : 'Money out'}</AppText>
              </Pressable>
            ))}
          </View>

          <View style={{ alignItems: 'center' }}>
            <MoneyInput size="hero" value={amount} onChange={setAmount} autoFocus={!editing} />
          </View>

          <View style={{ gap: space.sm }}>
            <AppText variant="small" color={colors.inkSoft}>Category</AppText>
            <View style={styles.chips}>
              {cats.map((c) => <Chip key={c} label={catMeta(c).label} selected={category === c} onPress={() => setCategory(c)} />)}
            </View>
          </View>

          <Input label="Note (optional)" placeholder={type === 'income' ? 'e.g. December salary' : 'e.g. Big Bazaar weekly shop'} value={description} onChangeText={setDescription} maxLength={120} icon="create-outline" />

          <View style={{ gap: space.sm }}>
            <AppText variant="small" color={colors.inkSoft}>Date</AppText>
            <View style={styles.dateRow}>
              <Pressable onPress={() => shiftDay(-1)} hitSlop={8} style={styles.dateBtn} accessibilityLabel="Previous day"><Ionicons name="chevron-back" size={18} color={colors.ink} /></Pressable>
              <AppText variant="bodyStrong" style={{ flex: 1, textAlign: 'center' }}>{dayLabel}</AppText>
              <Pressable onPress={() => shiftDay(1)} hitSlop={8} style={[styles.dateBtn, date >= today && { opacity: 0.3 }]} accessibilityLabel="Next day"><Ionicons name="chevron-forward" size={18} color={colors.ink} /></Pressable>
            </View>
          </View>

          {origin === 'statement' && (
            <View style={styles.note}>
              <Ionicons name="document-text-outline" size={14} color={colors.inkSoft} />
              <AppText variant="small" color={colors.inkSoft}>Imported from your bank statement</AppText>
            </View>
          )}
        </>
      )}
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, padding: 4 },
  segBtn: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: space.sm + 2, borderRadius: radius.pill },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  dateRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 6 },
  dateBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt },
  note: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
