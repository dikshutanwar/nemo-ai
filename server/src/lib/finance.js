import mongoose from 'mongoose';
import { Budget, Goal, IncomeSource, Profile, Transaction } from '../models/index.js';
import { DISCRETIONARY, MONTHLY_FACTOR, labelOf } from './constants.js';

export const monthKey = (d = new Date()) => d.toISOString().slice(0, 7);

export function monthRange(month) {
  const [y, m] = month.split('-').map(Number);
  return { start: new Date(Date.UTC(y, m - 1, 1)), end: new Date(Date.UTC(y, m, 1)) };
}

const round = (n) => Math.round(n * 100) / 100;

/**
 * Builds the user's financial picture for one month. Every headline figure
 * carries a `basis`: "actual" (from recorded transactions) or "estimate"
 * (from onboarding answers / recurring income). The dashboard and the AI both
 * read from here, so they never disagree and the AI never has to guess.
 */
export async function buildSummary(userId, month = monthKey()) {
  const { start, end } = monthRange(month);
  const [profile, sources, txns, budget, goals] = await Promise.all([
    Profile.findOne({ user: userId }).lean(),
    IncomeSource.find({ user: userId }).lean(),
    Transaction.find({ user: userId, date: { $gte: start, $lt: end } }).sort({ date: -1 }).lean(),
    Budget.findOne({ user: userId, month }).lean(),
    Goal.find({ user: userId }).sort({ createdAt: 1 }).lean(),
  ]);

  const expectedIncome = round(sources.reduce((s, x) => s + x.amount * (MONTHLY_FACTOR[x.frequency] ?? 1), 0));
  const actualIncome = round(txns.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0));

  const byCategory = {};
  for (const t of txns) if (t.type === 'expense') byCategory[t.category] = round((byCategory[t.category] || 0) + t.amount);
  const actualExpenses = round(Object.values(byCategory).reduce((s, v) => s + v, 0));

  const planned = Object.fromEntries(Object.entries(profile?.plannedExpenses || {}).filter(([, v]) => v > 0));
  // Fixed monthly commitments from onboarding count as planned spending too, so the
  // dashboard estimate matches the onboarding review: EMIs -> debt, the rest -> other.
  const debtRepayment = profile?.savings?.debtRepayment || 0;
  const otherCommitments = profile?.savings?.otherCommitments || 0;
  if (debtRepayment > 0 && !planned.debt) planned.debt = debtRepayment;
  if (otherCommitments > 0) planned.other = (planned.other || 0) + otherCommitments;
  const plannedExpenses = round(Object.values(planned).reduce((s, v) => s + v, 0));

  const income = actualIncome > 0
    ? { value: actualIncome, basis: 'actual' }
    : { value: expectedIncome, basis: 'estimate' };
  const expenses = actualExpenses > 0
    ? { value: actualExpenses, basis: 'actual' }
    : { value: plannedExpenses, basis: 'estimate' };
  const available = {
    value: round(income.value - expenses.value),
    basis: income.basis === 'actual' && expenses.basis === 'actual' ? 'actual' : 'estimate',
  };

  const budgetCats = budget ? Object.fromEntries(Object.entries(budget.categories || {})) : {};
  const budgetInfo = budget && budget.total > 0 ? {
    total: budget.total,
    spent: actualExpenses,
    remaining: round(budget.total - actualExpenses),
    categories: Object.entries(budgetCats).map(([category, limit]) => ({
      category, limit, spent: byCategory[category] || 0, remaining: round(limit - (byCategory[category] || 0)),
    })),
  } : null;

  const goalTotals = {
    target: goals.reduce((s, g) => s + g.target, 0),
    saved: goals.reduce((s, g) => s + g.saved, 0),
  };

  const breakdown = Object.entries(actualExpenses > 0 ? byCategory : planned)
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  const summary = {
    month,
    currency: profile?.currency || 'INR',
    income, expenses, available,
    expectedIncome, actualIncome, plannedExpenses, actualExpenses,
    savings: { current: profile?.savings?.current || 0, basis: 'estimate' },
    debt: { total: profile?.savings?.debt || 0, monthlyRepayment: debtRepayment },
    breakdown,
    breakdownBasis: actualExpenses > 0 ? 'actual' : 'estimate',
    planned,
    budget: budgetInfo,
    goals: goals.map((g) => ({ ...g, progress: Math.min(1, g.saved / g.target) })),
    goalTotals,
    incomeSources: sources,
    recentTransactions: txns.slice(0, 8),
    transactionCount: txns.length,
    onboardingCompleted: !!profile?.onboarding?.completed,
  };
  summary.insights = buildInsights(summary, txns);
  return summary;
}

/** Deterministic insights: every number comes from the summary, nothing is invented. */
export function buildInsights(s, txns = []) {
  const out = [];
  const fmt = (n) => `${s.currency === 'INR' ? '₹' : ''}${Math.round(n).toLocaleString('en-IN')}`;
  const top = s.breakdown[0];

  if (s.income.value === 0 && s.expenses.value === 0) {
    out.push({ id: 'empty', mood: 'curious', text: 'Add your income and a few expenses so I can start spotting patterns for you.' });
    return out;
  }
  if (top) {
    const share = s.expenses.value > 0 ? Math.round((top.amount / s.expenses.value) * 100) : 0;
    out.push({ id: 'top-category', mood: 'thinking', text: `Your largest expense is ${labelOf(top.category)} at ${fmt(top.amount)} (${share}% of spending).` });
  }
  if (s.income.value > 0 && s.expenses.value > s.income.value) {
    out.push({ id: 'overspend', mood: 'worried', text: `You're spending ${fmt(s.expenses.value - s.income.value)} more than you earn this month.` });
  } else if (s.available.value > 0) {
    out.push({ id: 'leftover', mood: 'happy', text: `You have ${fmt(s.available.value)} left after recorded expenses. Moving some into a goal keeps it safe.` });
  }
  for (const c of s.budget?.categories || []) {
    if (c.spent > c.limit) out.push({ id: `over-${c.category}`, mood: 'worried', text: `You're ${fmt(c.spent - c.limit)} over your ${labelOf(c.category)} budget.` });
  }
  const subs = txns.filter((t) => t.category === 'subscriptions');
  if (subs.length >= 2) {
    out.push({ id: 'subs', mood: 'thinking', text: `You have ${subs.length} subscription payments this month totalling ${fmt(subs.reduce((a, t) => a + t.amount, 0))}.` });
  }
  const discretionary = s.breakdown.filter((b) => DISCRETIONARY.includes(b.category)).reduce((a, b) => a + b.amount, 0);
  if (s.income.value > 0 && discretionary / s.income.value > 0.2) {
    out.push({ id: 'discretionary', mood: 'thinking', text: `Discretionary spending is ${fmt(discretionary)}. Trimming it by 20% would free up ${fmt(discretionary * 0.2)} a month.` });
  }
  const done = s.goals.find((g) => g.saved >= g.target);
  if (done) out.push({ id: `goal-${done._id}`, mood: 'celebrate', text: `You reached your "${done.name}" goal! 🎉` });
  return out;
}

/** Actual income vs expenses for the last `count` months ending at `month`. */
export async function buildTrend(userId, month = monthKey(), count = 6) {
  const [y, m] = month.split('-').map(Number);
  const months = Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (count - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
  const { start } = monthRange(months[0]);
  const { end } = monthRange(months.at(-1));
  const rows = await Transaction.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(String(userId)), date: { $gte: start, $lt: end } } },
    { $group: { _id: { month: { $dateToString: { format: '%Y-%m', date: '$date' } }, type: '$type' }, total: { $sum: '$amount' } } },
  ]);
  return months.map((mo) => ({
    month: mo,
    income: round(rows.find((r) => r._id.month === mo && r._id.type === 'income')?.total || 0),
    expenses: round(rows.find((r) => r._id.month === mo && r._id.type === 'expense')?.total || 0),
  }));
}
