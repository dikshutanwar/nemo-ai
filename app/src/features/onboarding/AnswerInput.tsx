import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { AppText, Chip, Input, MoneyInput } from '@/components/ui';
import { formatMoney } from '@/lib/format';
import { colors, radius, space } from '@/theme';
import { type Answers, getPath, monthlyIncome, type Question, setPath } from './questions';

type Props = {
  q: Question;
  answers: Answers;
  onChange: (a: Answers) => void;
  onSubmit: () => void;   // keyboard "done" / single-choice auto advance
};

export function AnswerInput({ q, answers, onChange, onSubmit }: Props) {
  const value = getPath(answers, q.path);
  const set = (v: unknown) => onChange(setPath(answers, q.path, v));

  switch (q.type) {
    case 'text':
      return (
        <Input
          value={value || ''}
          onChangeText={set}
          placeholder={q.placeholder}
          autoCapitalize="words"
          returnKeyType="next"
          onSubmitEditing={onSubmit}
          style={{ fontSize: 18 }}
        />
      );

    case 'single':
      return (
        <View style={styles.wrap}>
          {q.options!.map((o) => (
            <Chip
              key={o.value}
              label={o.label}
              emoji={o.emoji}
              size="lg"
              selected={value === o.value}
              onPress={() => { set(o.value); setTimeout(onSubmit, 280); }}
            />
          ))}
        </View>
      );

    case 'multi': {
      const list: string[] = Array.isArray(value) ? value : [];
      return (
        <View style={styles.wrap}>
          {q.options!.map((o) => (
            <Chip
              key={o.value}
              label={o.label}
              emoji={o.emoji}
              size="lg"
              check
              selected={list.includes(o.value)}
              onPress={() => set(list.includes(o.value) ? list.filter((v) => v !== o.value) : [...list, o.value])}
            />
          ))}
        </View>
      );
    }

    case 'money': {
      const period = answers.income?.period || 'monthly';
      return (
        <View style={{ gap: space.lg, alignItems: 'center' }}>
          <MoneyInput size="hero" value={value} onChange={set} onSubmit={onSubmit} />
          {q.withPeriod && (
            <View style={styles.segment}>
              {(['monthly', 'annual'] as const).map((p) => (
                <Chip key={p} label={p === 'monthly' ? 'Per month' : 'Per year'} selected={period === p} onPress={() => onChange(setPath(answers, 'income.period', p))} />
              ))}
            </View>
          )}
          {!!q.quick?.length && (
            <View style={[styles.wrap, { justifyContent: 'center' }]}>
              {q.quick.map((n) => (
                <Chip key={n} label={n === 0 ? 'None' : formatMoney(n)} selected={value === n} onPress={() => set(n)} />
              ))}
            </View>
          )}
          {q.withPeriod && period === 'annual' && !!value && (
            <Animated.View entering={FadeIn}>
              <AppText variant="small" color={colors.inkSoft}>That’s about {formatMoney(value / 12)} a month</AppText>
            </Animated.View>
          )}
        </View>
      );
    }

    case 'moneyList': {
      const income = monthlyIncome(answers);
      const sectionTotal = q.items!.reduce((s, it) => s + (answers.expenses?.[it.key] || 0), 0);
      const allTotal = Object.values(answers.expenses || {}).reduce((s, v) => s + (v || 0), 0);
      return (
        <View style={{ gap: space.sm }}>
          {q.items!.map((it) => (
            <View key={it.key} style={styles.row}>
              <View style={styles.rowIcon}><Ionicons name={it.icon} size={18} color={colors.tealDark} /></View>
              <AppText variant="bodyStrong" style={{ flex: 1 }}>{it.label}</AppText>
              <MoneyInput
                value={answers.expenses?.[it.key]}
                onChange={(n) => onChange(setPath(answers, `expenses.${it.key}`, n ?? 0))}
              />
            </View>
          ))}
          <View style={styles.total}>
            <AppText variant="small" color={colors.inkSoft}>This group</AppText>
            <AppText variant="bodyStrong">{formatMoney(sectionTotal)} / month</AppText>
          </View>
          {income > 0 && allTotal > 0 && (
            <Animated.View entering={FadeIn} style={[styles.hintBox, allTotal > income && { backgroundColor: colors.dangerSoft }]}>
              <AppText variant="small" color={allTotal > income ? colors.danger : colors.tealDark}>
                {allTotal > income
                  ? `So far that’s ${formatMoney(allTotal - income)} more than you earn. We’ll work on it together.`
                  : `Spending so far is ${Math.round((allTotal / income) * 100)}% of your income, leaving ${formatMoney(income - allTotal)}.`}
              </AppText>
            </Animated.View>
          )}
        </View>
      );
    }
  }
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  segment: { flexDirection: 'row', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface, padding: space.sm, paddingLeft: space.md, borderRadius: radius.lg },
  rowIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.tealSoft, alignItems: 'center', justifyContent: 'center' },
  total: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.sm, paddingTop: space.sm },
  hintBox: { backgroundColor: colors.tealSoft, padding: space.md, borderRadius: radius.md },
});
