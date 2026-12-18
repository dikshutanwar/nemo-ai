import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { TrendBars } from '@/components/charts/TrendBars';
import { EmptyState, Fab, MonthSwitcher, TxRow, openTx } from '@/components/finance/bits';
import { AppText, Card, Chip } from '@/components/ui';
import { catMeta, EXPENSE_CATEGORIES, formatDate, formatMoney, INCOME_CATEGORIES, monthKey } from '@/lib/format';
import type { Transaction, TrendPoint } from '@/lib/types';
import { useApi } from '@/lib/useApi';
import { colors, radius, space } from '@/theme';

type TypeFilter = 'all' | 'expense' | 'income';

export default function Money() {
  const [month, setMonth] = useState(monthKey());
  const [type, setType] = useState<TypeFilter>('all');
  const [category, setCategory] = useState<string | null>(null);

  const qs = new URLSearchParams({ month, ...(type !== 'all' ? { type } : {}), ...(category ? { category } : {}) });
  const tx = useApi<{ items: Transaction[] }>(`/finance/transactions?${qs}`);
  const trend = useApi<{ items: TrendPoint[] }>(`/finance/trend?month=${month}`);

  const items = tx.data?.items ?? [];
  const totalIn = items.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0);
  const totalOut = items.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0);
  const cats = type === 'income' ? INCOME_CATEGORIES : type === 'expense' ? EXPENSE_CATEGORIES : [];

  // group by calendar day, newest first (API already sorts by date desc)
  const groups: { day: string; items: Transaction[] }[] = [];
  for (const t of items) {
    const day = t.date.slice(0, 10);
    const g = groups.at(-1);
    if (g && g.day === day) g.items.push(t); else groups.push({ day, items: [t] });
  }

  const pickType = (t: TypeFilter) => { setType(t); setCategory(null); };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <AppText variant="h1">Money</AppText>
          <MonthSwitcher month={month} onChange={setMonth} />
        </View>

        <Card>
          {trend.data ? <TrendBars key={month} data={trend.data.items} selected={month} /> : <ActivityIndicator color={colors.teal} />}
        </Card>

        <View style={styles.tiles}>
          <Tile label="Money in" value={totalIn} icon="arrow-down" tone={colors.success} />
          <Tile label="Money out" value={totalOut} icon="arrow-up" tone={colors.danger} />
        </View>

        <View style={styles.segment}>
          {(['all', 'expense', 'income'] as const).map((t) => (
            <Pressable key={t} onPress={() => pickType(t)} style={[styles.segBtn, type === t && styles.segOn]} accessibilityRole="tab" accessibilityState={{ selected: type === t }}>
              <AppText variant="bodyStrong" color={type === t ? colors.ink : colors.inkMuted}>
                {t === 'all' ? 'All' : t === 'expense' ? 'Expenses' : 'Income'}
              </AppText>
            </Pressable>
          ))}
        </View>

        {cats.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingRight: space.lg }} style={{ marginHorizontal: -space.lg, paddingLeft: space.lg }}>
            <Chip label="All categories" selected={!category} onPress={() => setCategory(null)} />
            {cats.map((c) => <Chip key={c} label={catMeta(c).label} selected={category === c} onPress={() => setCategory(category === c ? null : c)} />)}
          </ScrollView>
        )}

        {tx.loading && <ActivityIndicator color={colors.teal} style={{ marginTop: space.xl }} />}
        {tx.error && <AppText color={colors.danger} center>{tx.error}</AppText>}

        {!tx.loading && !tx.error && items.length === 0 && (
          <EmptyState
            mood="sleepy"
            title="Nothing here"
            body={category || type !== 'all' ? 'No transactions match this filter.' : 'No transactions this month. Add one or upload a statement.'}
            cta="Add transaction"
            onCta={() => openTx(undefined, type === 'income' ? 'income' : 'expense')}
          />
        )}

        {groups.map((g) => (
          <View key={g.day}>
            <AppText variant="caption" color={colors.inkMuted} style={{ marginBottom: space.xs }}>
              {formatDate(g.day, 'long').toUpperCase()}
            </AppText>
            <Card style={{ paddingVertical: space.sm }}>
              {g.items.map((t) => <TxRow key={t._id} tx={t} onPress={() => openTx(t._id)} />)}
            </Card>
          </View>
        ))}
      </ScrollView>
      <Fab onPress={() => openTx(undefined, type === 'income' ? 'income' : 'expense')} />
    </SafeAreaView>
  );
}

function Tile({ label, value, icon, tone }: { label: string; value: number; icon: 'arrow-down' | 'arrow-up'; tone: string }) {
  return (
    <Card style={{ flex: 1, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name={icon} size={14} color={tone} />
        <AppText variant="small" color={colors.inkSoft}>{label}</AppText>
      </View>
      <AppText variant="h3">{formatMoney(value)}</AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, paddingBottom: 120, gap: space.lg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tiles: { flexDirection: 'row', gap: space.md },
  segment: { flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, padding: 4 },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: space.sm, borderRadius: radius.pill },
  segOn: { backgroundColor: colors.surface },
});
