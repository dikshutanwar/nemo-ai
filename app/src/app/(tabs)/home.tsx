import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Nemo } from '@/components/nemo/Nemo';
import { SegmentBar } from '@/components/charts/SegmentBar';
import { BasisBadge, EmptyState, Fab, MonthSwitcher, SectionHeader, TxRow, openTx } from '@/components/finance/bits';
import { AppText, Button, Card, ProgressBar } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { catMeta, formatCompact, formatMoney, greeting, monthKey, OTHER_COLOR } from '@/lib/format';
import type { Summary } from '@/lib/types';
import { useApi } from '@/lib/useApi';
import { colors, radius, shadow, space } from '@/theme';

const LEGEND_ROWS = 5;

export default function Dashboard() {
  const { user } = useAuth();
  const [month, setMonth] = useState(monthKey());
  const { data: s, error, loading, refresh } = useApi<Summary>(`/finance/summary?month=${month}`);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => { setRefreshing(true); await refresh(); setRefreshing(false); };
  const firstName = (user?.name || '').split(' ')[0];

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.teal} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <AppText variant="small" color={colors.inkSoft}>{greeting()},</AppText>
            <AppText variant="h1" numberOfLines={1}>{firstName || 'there'} 👋</AppText>
          </View>
          <Pressable onPress={() => router.push('/profile')} accessibilityLabel="Profile" style={styles.avatar}>
            <AppText variant="h3" color={colors.tealDark}>{(firstName[0] || 'N').toUpperCase()}</AppText>
          </Pressable>
        </View>

        <MonthSwitcher month={month} onChange={setMonth} />

        {loading && <ActivityIndicator color={colors.teal} style={{ marginTop: space.xxxl }} />}
        {error && !s && (
          <EmptyState mood="worried" title="Couldn't load your dashboard" body={error} cta="Try again" onCta={refresh} />
        )}

        {s && (
          <>
            <Hero s={s} />
            <Insights s={s} />
            <BudgetCard s={s} />
            <Breakdown s={s} />
            <Goals s={s} />
            <Recent s={s} />
          </>
        )}
      </ScrollView>
      <Fab onPress={() => openTx()} />
    </SafeAreaView>
  );
}

function Hero({ s }: { s: Summary }) {
  const negative = s.available.value < 0;
  const estimate = s.available.basis === 'estimate';
  return (
    <Animated.View entering={FadeInDown.duration(400)}>
      <LinearGradient colors={['#14796A', '#0E5E52']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, shadow.card]}>
        <View style={styles.heroTop}>
          <AppText variant="small" color="#CFF3EA">{negative ? 'Overspent this month' : 'Available this month'}</AppText>
          <BasisBadge basis={s.available.basis} dark />
        </View>
        <AppText variant="display" color={colors.white} style={{ fontSize: 40, lineHeight: 48 }}>
          {negative ? '−' : ''}{formatMoney(Math.abs(s.available.value))}
        </AppText>
        <View style={styles.heroRow}>
          <HeroStat icon="arrow-down" label="Money in" value={s.income.value} basis={s.income.basis} />
          <View style={styles.heroDivider} />
          <HeroStat icon="arrow-up" label="Money out" value={s.expenses.value} basis={s.expenses.basis} />
        </View>
        {estimate && (
          <Pressable onPress={() => openTx()} style={styles.heroNote}>
            <Ionicons name="information-circle" size={15} color="#CFF3EA" />
            <AppText variant="small" color="#CFF3EA" style={{ flex: 1 }}>
              {s.transactionCount === 0
                ? 'Estimated from your answers. Add transactions or upload a statement to see actual figures.'
                : 'Partly estimated. Income or spending for this month is still based on your plan.'}
            </AppText>
          </Pressable>
        )}
      </LinearGradient>
    </Animated.View>
  );
}

function HeroStat({ icon, label, value, basis }: { icon: 'arrow-down' | 'arrow-up'; label: string; value: number; basis: Summary['income']['basis'] }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <View style={styles.heroIcon}><Ionicons name={icon} size={12} color={colors.tealDark} /></View>
        <AppText variant="small" color="#CFF3EA">{label}</AppText>
      </View>
      <AppText variant="h3" color={colors.white}>{formatMoney(value)}</AppText>
      <AppText variant="caption" color="#9ADFD1" style={{ fontSize: 10 }}>{basis === 'actual' ? 'RECORDED' : 'ESTIMATED'}</AppText>
    </View>
  );
}

function Insights({ s }: { s: Summary }) {
  if (!s.insights.length) return null;
  return (
    <View>
      <SectionHeader title="Nemo noticed" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md, paddingRight: space.lg }} style={{ marginHorizontal: -space.lg, paddingLeft: space.lg }}>
        {s.insights.map((i, idx) => (
          <Animated.View key={i.id} entering={FadeInDown.delay(80 * idx)}>
            <Card style={styles.insight}>
              <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
                <Nemo mood={i.mood} size={46} />
                <AppText variant="body" style={{ flex: 1 }}>{i.text}</AppText>
              </View>
              <Pressable
                onPress={() => router.push({ pathname: '/nemo', params: { q: `Tell me more: ${i.text}`, t: String(Date.now()) } })}
                style={styles.askLink}
                accessibilityRole="button"
              >
                <AppText variant="bodyStrong" color={colors.tealDeep}>Ask Nemo</AppText>
                <Ionicons name="arrow-forward" size={14} color={colors.tealDeep} />
              </Pressable>
            </Card>
          </Animated.View>
        ))}
      </ScrollView>
    </View>
  );
}

function BudgetCard({ s }: { s: Summary }) {
  const b = s.budget;
  if (!b) {
    return (
      <Card style={{ gap: space.md }}>
        <View style={styles.ctaCard}>
        <View style={[styles.ctaIcon, { backgroundColor: colors.goldSoft }]}><Ionicons name="pie-chart" size={22} color="#9A6B00" /></View>
        <View style={{ flex: 1 }}>
          <AppText variant="bodyStrong">No budget for this month</AppText>
          <AppText variant="small" color={colors.inkSoft}>
            {s.plannedExpenses > 0 ? `Your plan suggests ${formatMoney(s.plannedExpenses)}. Set it up in one tap.` : 'Set a spending limit and Nemo will keep an eye on it.'}
          </AppText>
        </View>
        </View>
        <Button title="Set a budget" size="md" variant="secondary" onPress={() => router.push({ pathname: '/budget', params: { month: s.month } })} />
      </Card>
    );
  }
  const ratio = b.total > 0 ? b.spent / b.total : 0;
  const over = b.remaining < 0;
  const tone = over ? colors.danger : ratio > 0.85 ? colors.warning : colors.teal;
  const overCats = b.categories.filter((c) => c.spent > c.limit);
  return (
    <Card onPress={() => router.push({ pathname: '/budget', params: { month: s.month } })}>
      <View style={styles.rowBetween}>
        <AppText variant="h3">Monthly budget</AppText>
        <AppText variant="small" color={colors.inkSoft}>{Math.round(ratio * 100)}% used</AppText>
      </View>
      <ProgressBar value={Math.min(1, ratio)} color={tone} height={10} style={{ marginVertical: space.md }} />
      <View style={styles.rowBetween}>
        <AppText variant="small" color={colors.inkSoft}>Spent {formatMoney(b.spent)} of {formatMoney(b.total)}</AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Ionicons name={over ? 'alert-circle' : 'checkmark-circle'} size={14} color={over ? colors.danger : colors.success} />
          <AppText variant="bodyStrong" color={over ? colors.danger : colors.ink}>
            {over ? `${formatMoney(-b.remaining)} over` : `${formatMoney(b.remaining)} left`}
          </AppText>
        </View>
      </View>
      {overCats.length > 0 && (
        <View style={styles.warnBox}>
          <Ionicons name="warning" size={14} color={colors.danger} />
          <AppText variant="small" color={colors.danger} style={{ flex: 1 }}>
            Over in {overCats.map((c) => catMeta(c.category).label).join(', ')}
          </AppText>
        </View>
      )}
    </Card>
  );
}

function Breakdown({ s }: { s: Summary }) {
  const total = s.breakdown.reduce((a, b) => a + b.amount, 0);
  if (total <= 0) {
    return (
      <Card>
        <AppText variant="h3">Where your money goes</AppText>
        <EmptyState mood="curious" title="Nothing to break down yet" body="Add an expense or upload a bank statement." cta="Add expense" onCta={() => openTx(undefined, 'expense')} />
      </Card>
    );
  }
  // Long tail folds into "Other" so the chart never needs more than the 8 palette slots.
  const head = s.breakdown.slice(0, LEGEND_ROWS);
  const tail = s.breakdown.slice(LEGEND_ROWS).reduce((a, b) => a + b.amount, 0);
  const rows = [
    ...head.map((b) => ({ key: b.category, label: catMeta(b.category).label, value: b.amount, color: catMeta(b.category).color })),
    ...(tail > 0 ? [{ key: 'rest', label: `${s.breakdown.length - LEGEND_ROWS} more`, value: tail, color: OTHER_COLOR }] : []),
  ];
  return (
    <Card onPress={() => router.push('/money')}>
      <View style={styles.rowBetween}>
        <AppText variant="h3">Where your money goes</AppText>
        <BasisBadge basis={s.breakdownBasis} />
      </View>
      <AppText variant="small" color={colors.inkSoft} style={{ marginTop: 2, marginBottom: space.md }}>
        {formatMoney(total)} {s.breakdownBasis === 'actual' ? 'spent' : 'planned'} across {s.breakdown.length} categories
      </AppText>
      <SegmentBar segments={rows.map((r) => ({ key: r.label, value: r.value, color: r.color }))} />
      <View style={{ marginTop: space.md, gap: space.sm }}>
        {rows.map((r) => (
          <View key={r.key} style={styles.legendRow}>
            <View style={[styles.swatch, { backgroundColor: r.color }]} />
            <AppText variant="body" style={{ flex: 1 }} numberOfLines={1}>{r.label}</AppText>
            <AppText variant="small" color={colors.inkMuted} style={{ width: 40, textAlign: 'right' }}>{Math.round((r.value / total) * 100)}%</AppText>
            <AppText variant="bodyStrong" style={{ width: 86, textAlign: 'right' }}>{formatMoney(r.value)}</AppText>
          </View>
        ))}
      </View>
    </Card>
  );
}

function Goals({ s }: { s: Summary }) {
  return (
    <View>
      <SectionHeader title="Savings goals" action={s.goals.length ? 'See all' : undefined} onAction={() => router.push('/plan')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md, paddingRight: space.lg }} style={{ marginHorizontal: -space.lg, paddingLeft: space.lg }}>
        {s.goals.map((g) => {
          const p = Math.min(1, g.saved / g.target);
          return (
            <Card key={g._id} style={styles.goal} onPress={() => router.push({ pathname: '/goal', params: { id: g._id } })}>
              <AppText style={{ fontSize: 26 }}>{g.emoji || '🎯'}</AppText>
              <AppText variant="bodyStrong" numberOfLines={2}>{g.name}</AppText>
              <AppText variant="small" color={colors.inkSoft}>{formatCompact(g.saved)} of {formatCompact(g.target)}</AppText>
              <ProgressBar value={p} color={p >= 1 ? colors.success : colors.teal} style={{ marginTop: space.sm }} />
              <AppText variant="caption" color={p >= 1 ? colors.success : colors.inkMuted} style={{ marginTop: 4 }}>
                {p >= 1 ? 'REACHED 🎉' : `${Math.round(p * 100)}%`}
              </AppText>
            </Card>
          );
        })}
        <Pressable onPress={() => router.push('/goal')} style={[styles.goal, styles.addGoal]} accessibilityRole="button" accessibilityLabel="New goal">
          <Ionicons name="add-circle" size={30} color={colors.tealDeep} />
          <AppText variant="bodyStrong" color={colors.tealDeep}>New goal</AppText>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function Recent({ s }: { s: Summary }) {
  return (
    <Card>
      <SectionHeader title="Recent activity" action={s.transactionCount ? 'See all' : undefined} onAction={() => router.push('/money')} />
      {s.recentTransactions.length === 0 ? (
        <AppText variant="small" color={colors.inkMuted}>No transactions this month yet.</AppText>
      ) : (
        s.recentTransactions.slice(0, 5).map((t) => <TxRow key={t._id} tx={t} onPress={() => openTx(t._id)} />)
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, paddingBottom: 120, gap: space.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.tealSoft, alignItems: 'center', justifyContent: 'center' },
  hero: { borderRadius: radius.xl, padding: space.xl, gap: space.sm },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroRow: { flexDirection: 'row', marginTop: space.md, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: radius.lg, padding: space.md, gap: space.md },
  heroDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.15)' },
  heroIcon: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#CFF3EA', alignItems: 'center', justifyContent: 'center' },
  heroNote: { flexDirection: 'row', gap: 6, marginTop: space.sm, alignItems: 'flex-start' },
  insight: { width: 280, gap: space.md, justifyContent: 'space-between', minHeight: 128 },
  askLink: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-end' },
  ctaCard: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  ctaIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  warnBox: { flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: space.md, backgroundColor: colors.dangerSoft, padding: space.sm, borderRadius: radius.sm },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  goal: { width: 150, gap: 2 },
  addGoal: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.teal, borderRadius: radius.lg, backgroundColor: colors.tealSoft, gap: space.xs, minHeight: 150 },
});
