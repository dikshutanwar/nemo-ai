import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { ModalShell, confirm } from '@/components/finance/ModalShell';
import { AppText, Chip, Input, MoneyInput } from '@/components/ui';
import { api } from '@/lib/api';
import { catMeta, INCOME_CATEGORIES } from '@/lib/format';
import type { IncomeSource } from '@/lib/types';
import { colors, space } from '@/theme';

const FREQS: { key: IncomeSource['frequency']; label: string }[] = [
  { key: 'monthly', label: 'Monthly' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'biweekly', label: 'Every 2 weeks' },
  { key: 'annual', label: 'Yearly' },
  { key: 'one-time', label: 'One-time' },
];

export default function IncomeSourceSheet() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = !!id;
  const [loaded, setLoaded] = useState(!editing);
  const [label, setLabel] = useState('');
  const [source, setSource] = useState<string>('salary');
  const [amount, setAmount] = useState<number | undefined>();
  const [frequency, setFrequency] = useState<IncomeSource['frequency']>('monthly');
  const [isPrimary, setIsPrimary] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    api<{ item: IncomeSource }>(`/finance/income/${id}`)
      .then(({ item }) => { setLabel(item.label); setSource(item.source); setAmount(item.amount); setFrequency(item.frequency); setIsPrimary(item.isPrimary); })
      .catch((e) => setError(e.message))
      .finally(() => setLoaded(true));
  }, [id]);

  const save = async () => {
    if (!amount) { setError('Enter the amount'); return; }
    setSaving(true); setError(null);
    const body = { label: label.trim() || catMeta(source).label, source, amount, frequency, isPrimary };
    try {
      if (editing) await api(`/finance/income/${id}`, { method: 'PATCH', body });
      else await api('/finance/income', { method: 'POST', body });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.back();
    } catch (e: any) { setError(e.message); setSaving(false); }
  };

  const remove = async () => {
    if (!(await confirm('Remove income source?', 'Your expected monthly income will be recalculated.', 'Remove'))) return;
    try { await api(`/finance/income/${id}`, { method: 'DELETE' }); router.back(); }
    catch (e: any) { setError(e.message); }
  };

  return (
    <ModalShell title={editing ? 'Edit income' : 'Add income source'} onSave={save} saving={saving} error={error} onDelete={editing ? remove : undefined}>
      {!loaded ? <ActivityIndicator color={colors.teal} /> : (
        <>
          <View style={{ alignItems: 'center' }}>
            <MoneyInput size="hero" value={amount} onChange={setAmount} autoFocus={!editing} />
          </View>
          <View style={{ gap: space.sm }}>
            <AppText variant="small" color={colors.inkSoft}>How often</AppText>
            <View style={styles.wrap}>
              {FREQS.map((f) => <Chip key={f.key} label={f.label} selected={frequency === f.key} onPress={() => setFrequency(f.key)} />)}
            </View>
          </View>
          <View style={{ gap: space.sm }}>
            <AppText variant="small" color={colors.inkSoft}>Type</AppText>
            <View style={styles.wrap}>
              {INCOME_CATEGORIES.map((c) => <Chip key={c} label={catMeta(c).label} selected={source === c} onPress={() => setSource(c)} />)}
            </View>
          </View>
          <Input label="Name (optional)" placeholder={`e.g. ${catMeta(source).label} from Acme`} value={label} onChangeText={setLabel} maxLength={60} />
          <Pressable onPress={() => setIsPrimary((v) => !v)} style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <AppText variant="bodyStrong">Primary income</AppText>
              <AppText variant="small" color={colors.inkSoft}>Your main, most reliable source</AppText>
            </View>
            <Switch value={isPrimary} onValueChange={setIsPrimary} trackColor={{ true: colors.teal, false: colors.border }} thumbColor={colors.white} />
          </Pressable>
        </>
      )}
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
