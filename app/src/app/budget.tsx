import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { ModalShell } from '@/components/finance/ModalShell';
import { AppText, MoneyInput } from '@/components/ui';
import { api } from '@/lib/api';
import { catMeta, EXPENSE_CATEGORIES, formatMoney, monthKey, monthLabel } from '@/lib/format';
import type { Summary } from '@/lib/types';
import { colors, radius, space } from '@/theme';

type Caps = Partial<Record<string, number>>;

export default function BudgetSheet() {
  const { month = monthKey() } = useLocalSearchParams<{ month?: string }>();
  const [loaded, setLoaded] = useState(false);
  const [total, setTotal] = useState<number | undefined>();
  const [caps, setCaps] = useState<Caps>({});
  const [planned, setPlanned] = useState<Record<string, number>>({});
  const [spent, setSpent] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api<{ budget: { total: number; categories: Record<string, number> } }>(`/finance/budget?month=${month}`),
      api<Summary>(`/finance/summary?month=${month}`),
    ]).then(([{ budget }, s]) => {
      setTotal(budget.total || undefined);
      setCaps(budget.categories || {});
      setPlanned(s.planned || {});
      setSpent(s.breakdownBasis === 'actual' ? Object.fromEntries(s.breakdown.map((b) => [b.category, b.amount])) : {});
    }).catch((e) => setError(e.message)).finally(() => setLoaded(true));
  }, [month]);

  const capSum = Object.values(caps).reduce<number>((a, v) => a + (v || 0), 0);
  const plannedSum = Object.values(planned).reduce((a, v) => a + v, 0);

  const usePlan = () => {
    Haptics.selectionAsync().catch(() => {});
    setCaps({ ...planned });
    setTotal(plannedSum || total);
  };

  const save = async () => {
    const categories = Object.fromEntries(Object.entries(caps).filter(([, v]) => v && v > 0));
    const finalTotal = total || capSum;
    if (!finalTotal) { setError('Set a total or at least one category limit'); return; }
    setSaving(true); setError(null);
    try {
      await api('/finance/budget', { method: 'PUT', body: { month, total: finalTotal, categories } });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.back();
    } catch (e: any) { setError(e.message); setSaving(false); }
  };

  return (
    <ModalShell title={`Budget · ${monthLabel(month)}`} onSave={save} saving={saving} error={error}>
      {!loaded ? <ActivityIndicator color={colors.teal} /> : (
        <>
          <View style={{ alignItems: 'center', gap: space.xs }}>
            <AppText variant="small" color={colors.inkSoft}>Total monthly limit</AppText>
            <MoneyInput size="hero" value={total} onChange={setTotal} />
            {capSum > 0 && (
              <AppText variant="small" color={total && capSum > total ? colors.danger : colors.inkMuted}>
                Category limits add up to {formatMoney(capSum)}{total && capSum > total ? ' — more than your total' : ''}
              </AppText>
            )}
          </View>

          {plannedSum > 0 && (
            <Pressable onPress={usePlan} style={styles.planBtn} accessibilityRole="button">
              <Ionicons name="sparkles" size={16} color={colors.tealDark} />
              <AppText variant="bodyStrong" color={colors.tealDark} style={{ flex: 1 }}>Use my plan ({formatMoney(plannedSum)})</AppText>
              <Ionicons name="chevron-forward" size={16} color={colors.tealDark} />
            </Pressable>
          )}

          <View style={{ gap: space.xs }}>
            <AppText variant="h3">Category limits</AppText>
            <AppText variant="small" color={colors.inkSoft}>Optional. Nemo warns you when a category goes over.</AppText>
          </View>
          <View style={{ gap: space.md }}>
            {EXPENSE_CATEGORIES.map((c) => {
              const meta = catMeta(c);
              return (
                <View key={c} style={styles.row}>
                  <View style={[styles.icon, { backgroundColor: `${meta.color}1F` }]}><Ionicons name={meta.icon} size={16} color={meta.color} /></View>
                  <View style={{ flex: 1 }}>
                    <AppText variant="body">{meta.label}</AppText>
                    {(spent[c] || planned[c]) ? (
                      <AppText variant="caption" color={colors.inkMuted} style={{ fontSize: 11 }}>
                        {spent[c] ? `Spent ${formatMoney(spent[c])}` : `Planned ${formatMoney(planned[c])}`}
                      </AppText>
                    ) : null}
                  </View>
                  <MoneyInput value={caps[c]} onChange={(v) => setCaps((p) => ({ ...p, [c]: v }))} placeholder="—" />
                </View>
              );
            })}
          </View>
        </>
      )}
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  planBtn: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.tealSoft, padding: space.md, borderRadius: radius.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
