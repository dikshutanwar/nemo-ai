import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { EmptyState, SectionHeader } from '@/components/finance/bits';
import { AppText, Card, ProgressBar } from '@/components/ui';
import { catMeta, formatDate, formatMoney, monthKey, monthLabel } from '@/lib/format';
import type { Summary } from '@/lib/types';
import { useApi } from '@/lib/useApi';
import { colors, radius, space } from '@/theme';

const FREQ: Record<string, string> = { weekly: '/ week', biweekly: '/ 2 weeks', monthly: '/ month', annual: '/ year', 'one-time': 'one-time' };

export default function Plan() {
  const month = monthKey();
  const { data: s, loading, error, refresh } = useApi<Summary>(`/finance/summary?month=${month}`);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <AppText variant="h1">Your plan</AppText>
        {loading && <ActivityIndicator color={colors.teal} />}
        {error && !s && <EmptyState mood="worried" title="Couldn't load your plan" body={error} cta="Try again" onCta={refresh} />}
        {s && (
          <>
            {/* Budget */}
            <View>
              <SectionHeader title={`Budget · ${monthLabel(month)}`} action={s.budget ? 'Edit' : 'Set up'} onAction={() => router.push({ pathname: '/budget', params: { month } })} />
              {s.budget ? (
                <Card style={{ gap: space.md }}>
                  <View style={styles.rowBetween}>
                    <AppText variant="bodyStrong">Total</AppText>
                    <AppText variant="small" color={colors.inkSoft}>{formatMoney(s.budget.spent)} / {formatMoney(s.budget.total)}</AppText>
                  </View>
                  <Meter spent={s.budget.spent} limit={s.budget.total} />
                  {s.budget.categories.length > 0 && <View style={styles.divider} />}
                  {s.budget.categories.map((c) => (
                    <View key={c.category} style={{ gap: 6 }}>
                      <View style={styles.rowBetween}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Ionicons name={catMeta(c.category).icon} size={14} color={colors.inkSoft} />
                          <AppText variant="body">{catMeta(c.category).label}</AppText>
                        </View>
                        <AppText variant="small" color={c.spent > c.limit ? colors.danger : colors.inkSoft}>
                          {formatMoney(c.spent)} / {formatMoney(c.limit)}{c.spent > c.limit ? ' · over' : ''}
                        </AppText>
                      </View>
                      <Meter spent={c.spent} limit={c.limit} thin />
                    </View>
                  ))}
                </Card>
              ) : (
                <Card onPress={() => router.push({ pathname: '/budget', params: { month } })} style={styles.cta}>
                  <Ionicons name="pie-chart-outline" size={22} color={colors.tealDeep} />
                  <AppText variant="body" style={{ flex: 1 }}>
                    Set a monthly limit{s.plannedExpenses > 0 ? ` (your plan says ${formatMoney(s.plannedExpenses)})` : ''} and per-category caps.
                  </AppText>
                  <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
                </Card>
              )}
            </View>

            {/* Goals */}
            <View>
              <SectionHeader title="Savings goals" action="+ New" onAction={() => router.push('/goal')} />
              {s.goals.length === 0 ? (
                <Card><EmptyState mood="curious" title="No goals yet" body="An emergency fund, a trip, a new phone — give your savings a purpose." cta="Create a goal" onCta={() => router.push('/goal')} /></Card>
              ) : (
                <View style={{ gap: space.md }}>
                  {s.goals.map((g) => {
                    const p = Math.min(1, g.saved / g.target);
                    return (
                      <Card key={g._id} onPress={() => router.push({ pathname: '/goal', params: { id: g._id } })} style={{ gap: space.sm }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                          <View style={styles.emoji}><AppText style={{ fontSize: 24 }}>{g.emoji || '🎯'}</AppText></View>
                          <View style={{ flex: 1 }}>
                            <AppText variant="bodyStrong">{g.name}</AppText>
                            <AppText variant="small" color={colors.inkSoft}>
                              {formatMoney(g.saved)} of {formatMoney(g.target)}{g.deadline ? ` · by ${formatDate(g.deadline, 'long')}` : ''}
                            </AppText>
                          </View>
                          <AppText variant="bodyStrong" color={p >= 1 ? colors.success : colors.ink}>{Math.round(p * 100)}%</AppText>
                        </View>
                        <ProgressBar value={p} color={p >= 1 ? colors.success : colors.teal} />
                      </Card>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Income */}
            <View>
              <SectionHeader title="Income sources" action="+ Add" onAction={() => router.push('/income-source')} />
              <Card style={{ paddingVertical: space.sm }}>
                {s.incomeSources.length === 0 && <AppText variant="small" color={colors.inkMuted} style={{ paddingVertical: space.sm }}>No income sources yet.</AppText>}
                {s.incomeSources.map((src) => (
                  <Pressable key={src._id} onPress={() => router.push({ pathname: '/income-source', params: { id: src._id } })} style={styles.incomeRow}>
                    <View style={[styles.incomeIcon]}><Ionicons name={catMeta(src.source).icon} size={18} color={colors.success} /></View>
                    <View style={{ flex: 1 }}>
                      <AppText variant="bodyStrong">{src.label}</AppText>
                      <AppText variant="small" color={colors.inkMuted}>{catMeta(src.source).label}{src.isPrimary ? ' · Primary' : ''}</AppText>
                    </View>
                    <AppText variant="bodyStrong">{formatMoney(src.amount)} <AppText variant="small" color={colors.inkMuted}>{FREQ[src.frequency]}</AppText></AppText>
                  </Pressable>
                ))}
                {s.incomeSources.length > 0 && (
                  <View style={[styles.rowBetween, styles.incomeTotal]}>
                    <AppText variant="small" color={colors.inkSoft}>Expected per month</AppText>
                    <AppText variant="bodyStrong">{formatMoney(s.expectedIncome)}</AppText>
                  </View>
                )}
              </Card>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Spent vs limit on one track; turns amber past 85% and red (with "over" text) past 100%. */
function Meter({ spent, limit, thin }: { spent: number; limit: number; thin?: boolean }) {
  const r = limit > 0 ? spent / limit : 0;
  return <ProgressBar value={Math.min(1, r)} height={thin ? 6 : 10} color={r > 1 ? colors.danger : r > 0.85 ? colors.warning : colors.teal} />;
}

const styles = StyleSheet.create({
  content: { padding: space.lg, paddingBottom: 120, gap: space.xl },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  divider: { height: 1, backgroundColor: colors.border },
  cta: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  emoji: { width: 46, height: 46, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  incomeRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  incomeIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#1FA97A1F', alignItems: 'center', justifyContent: 'center' },
  incomeTotal: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md, marginTop: space.xs, paddingBottom: space.xs },
});
