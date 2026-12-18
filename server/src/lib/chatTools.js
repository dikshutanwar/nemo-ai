import { z } from 'zod';
import { Transaction } from '../models/index.js';
import { EXPENSE_CATEGORIES, INCOME_SOURCES } from './constants.js';
import { buildSummary, buildTrend, monthKey, monthRange } from './finance.js';

// Read-only data tools Nemo can call. Every figure Nemo states must come from
// one of these, so answers always match what the dashboard shows.

const monthSchema = z.string().regex(/^\d{4}-\d{2}$/).optional();

export const TOOLS = [
  {
    name: 'get_financial_summary',
    description: 'Get the user\'s money picture for one month: income, expenses and available balance (each marked "actual" from recorded transactions or "estimate" from their onboarding answers), spending by category, budget status, savings goals, income sources, savings and debt. Call this first for almost any money question.',
    input_schema: {
      type: 'object',
      properties: { month: { type: 'string', description: 'Month as YYYY-MM. Defaults to the current month.' } },
    },
  },
  {
    name: 'get_transactions',
    description: 'List the user\'s individual transactions, newest first. Use to answer questions about specific purchases, merchants, or to explain a category total.',
    input_schema: {
      type: 'object',
      properties: {
        month: { type: 'string', description: 'YYYY-MM. Omit to search across all months.' },
        type: { type: 'string', enum: ['income', 'expense'] },
        category: { type: 'string', enum: [...new Set([...EXPENSE_CATEGORIES, ...INCOME_SOURCES])] },
        search: { type: 'string', description: 'Case-insensitive text to match in the description, e.g. a merchant name.' },
        limit: { type: 'integer', minimum: 1, maximum: 100, description: 'Default 30.' },
      },
    },
  },
  {
    name: 'get_monthly_trend',
    description: 'Actual recorded income and expense totals per month, for comparing months or spotting trends.',
    input_schema: {
      type: 'object',
      properties: {
        end_month: { type: 'string', description: 'Last month to include, YYYY-MM. Defaults to the current month.' },
        months: { type: 'integer', minimum: 2, maximum: 12, description: 'How many months back. Default 6.' },
      },
    },
  },
];

const inputs = {
  get_financial_summary: z.object({ month: monthSchema }),
  get_transactions: z.object({
    month: monthSchema,
    type: z.enum(['income', 'expense']).optional(),
    category: z.string().optional(),
    search: z.string().max(60).optional(),
    limit: z.number().int().min(1).max(100).optional(),
  }),
  get_monthly_trend: z.object({ end_month: monthSchema, months: z.number().int().min(2).max(12).optional() }),
};

/** Summary trimmed to what the model needs (no Mongo internals). */
export function compactSummary(s) {
  return {
    month: s.month,
    currency: s.currency,
    income: s.income,
    expenses: s.expenses,
    available: s.available,
    expectedMonthlyIncome: s.expectedIncome,
    plannedMonthlyExpenses: s.plannedExpenses,
    spendingByCategory: { basis: s.breakdownBasis, items: s.breakdown },
    budget: s.budget,
    goals: s.goals.map((g) => ({ name: g.name, target: g.target, saved: g.saved, progressPct: Math.round(g.progress * 100), deadline: g.deadline || null })),
    incomeSources: s.incomeSources.map((x) => ({ label: x.label, type: x.source, amount: x.amount, frequency: x.frequency })),
    savingsBalance: s.savings.current,
    debt: s.debt,
    transactionCount: s.transactionCount,
  };
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function runTool(userId, name, rawInput) {
  const schema = inputs[name];
  if (!schema) return { error: `Unknown tool ${name}` };
  const parsed = schema.safeParse(rawInput ?? {});
  if (!parsed.success) return { error: `Invalid input: ${parsed.error.issues.map((i) => i.message).join('; ')}` };
  const p = parsed.data;

  if (name === 'get_financial_summary') return compactSummary(await buildSummary(userId, p.month || monthKey()));

  if (name === 'get_transactions') {
    const filter = { user: userId };
    if (p.month) { const { start, end } = monthRange(p.month); filter.date = { $gte: start, $lt: end }; }
    if (p.type) filter.type = p.type;
    if (p.category) filter.category = p.category;
    if (p.search) filter.description = { $regex: escapeRe(p.search), $options: 'i' };
    const items = await Transaction.find(filter).sort({ date: -1 }).limit(p.limit || 30).lean();
    return {
      count: items.length,
      total: Math.round(items.reduce((a, t) => a + t.amount, 0) * 100) / 100,
      items: items.map((t) => ({ date: t.date.toISOString().slice(0, 10), type: t.type, amount: t.amount, category: t.category, description: t.description })),
    };
  }

  if (name === 'get_monthly_trend') return { items: await buildTrend(userId, p.end_month || monthKey(), p.months || 6) };
  return { error: 'Unhandled tool' };
}
