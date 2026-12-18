import { Router } from 'express';
import { z } from 'zod';
import { Budget, Goal, IncomeSource, Transaction } from '../models/index.js';
import { ah, HttpError, validId } from '../lib/http.js';
import { EXPENSE_CATEGORIES, INCOME_SOURCES, PAY_FREQUENCIES } from '../lib/constants.js';
import { buildSummary, buildTrend, monthKey, monthRange } from '../lib/finance.js';

const r = Router();
const money = z.coerce.number().min(0).max(1e10);
const monthParam = z.string().regex(/^\d{4}-\d{2}$/, 'Use YYYY-MM').optional();

async function ownOr404(Model, id, user) {
  const doc = await Model.findOne({ _id: validId(id), user });
  if (!doc) throw new HttpError(404, 'Not found');
  return doc;
}

// ---- Dashboard summary -------------------------------------------------------
r.get('/summary', ah(async (req, res) => {
  res.json(await buildSummary(req.userId, monthParam.parse(req.query.month) || monthKey()));
}));

r.get('/trend', ah(async (req, res) => {
  res.json({ items: await buildTrend(req.userId, monthParam.parse(req.query.month) || monthKey(), 6) });
}));

// ---- Income sources ------------------------------------------------------------
const incomeBody = z.object({
  label: z.string().trim().min(1).max(60),
  source: z.enum(INCOME_SOURCES).default('salary'),
  amount: money,
  frequency: z.enum(PAY_FREQUENCIES).default('monthly'),
  isPrimary: z.boolean().optional(),
});

r.get('/income', ah(async (req, res) => {
  res.json({ items: await IncomeSource.find({ user: req.userId }).sort({ isPrimary: -1, createdAt: 1 }) });
}));
r.post('/income', ah(async (req, res) => {
  res.status(201).json({ item: await IncomeSource.create({ ...incomeBody.parse(req.body), user: req.userId }) });
}));
r.get('/income/:id', ah(async (req, res) => res.json({ item: await ownOr404(IncomeSource, req.params.id, req.userId) })));
r.patch('/income/:id', ah(async (req, res) => {
  const doc = await ownOr404(IncomeSource, req.params.id, req.userId);
  doc.set(incomeBody.partial().parse(req.body));
  res.json({ item: await doc.save() });
}));
r.delete('/income/:id', ah(async (req, res) => {
  await (await ownOr404(IncomeSource, req.params.id, req.userId)).deleteOne();
  res.json({ ok: true });
}));

// ---- Transactions (income + expenses) -----------------------------------------
const txBody = z.object({
  type: z.enum(['income', 'expense']).default('expense'),
  amount: money.refine((n) => n > 0, 'Amount must be more than 0'),
  category: z.enum([...EXPENSE_CATEGORIES, ...INCOME_SOURCES]).default('other'),
  description: z.string().trim().max(120).default(''),
  date: z.coerce.date().default(() => new Date()),
});

r.get('/transactions', ah(async (req, res) => {
  const q = z.object({
    month: monthParam,
    type: z.enum(['income', 'expense']).optional(),
    category: z.string().optional(),
    limit: z.coerce.number().min(1).max(500).default(200),
  }).parse(req.query);
  const filter = { user: req.userId };
  if (q.month) { const { start, end } = monthRange(q.month); filter.date = { $gte: start, $lt: end }; }
  if (q.type) filter.type = q.type;
  if (q.category) filter.category = q.category;
  res.json({ items: await Transaction.find(filter).sort({ date: -1, createdAt: -1 }).limit(q.limit) });
}));
r.post('/transactions', ah(async (req, res) => {
  res.status(201).json({ item: await Transaction.create({ ...txBody.parse(req.body), user: req.userId }) });
}));
r.get('/transactions/:id', ah(async (req, res) => res.json({ item: await ownOr404(Transaction, req.params.id, req.userId) })));
r.patch('/transactions/:id', ah(async (req, res) => {
  const doc = await ownOr404(Transaction, req.params.id, req.userId);
  doc.set(txBody.partial().parse(req.body));
  res.json({ item: await doc.save() });
}));
r.delete('/transactions/:id', ah(async (req, res) => {
  await (await ownOr404(Transaction, req.params.id, req.userId)).deleteOne();
  res.json({ ok: true });
}));

// ---- Budgets --------------------------------------------------------------------
r.get('/budget', ah(async (req, res) => {
  const month = monthParam.parse(req.query.month) || monthKey();
  res.json({ budget: await Budget.findOne({ user: req.userId, month }) || { month, total: 0, categories: {} } });
}));
r.put('/budget', ah(async (req, res) => {
  const body = z.object({
    month: monthParam,
    total: money.default(0),
    categories: z.partialRecord(z.enum(EXPENSE_CATEGORIES), money).default({}),
  }).parse(req.body);
  const month = body.month || monthKey();
  const budget = await Budget.findOneAndUpdate(
    { user: req.userId, month },
    { total: body.total, categories: body.categories },
    { upsert: true, new: true, runValidators: true },
  );
  res.json({ budget });
}));

// ---- Savings goals --------------------------------------------------------------
const goalBody = z.object({
  name: z.string().trim().min(1).max(60),
  emoji: z.string().max(8).optional(),
  target: money.refine((n) => n > 0, 'Target must be more than 0'),
  saved: money.default(0),
  deadline: z.coerce.date().nullable().optional(),
});

r.get('/goals', ah(async (req, res) => {
  res.json({ items: await Goal.find({ user: req.userId }).sort({ createdAt: 1 }) });
}));
r.post('/goals', ah(async (req, res) => {
  res.status(201).json({ item: await Goal.create({ ...goalBody.parse(req.body), user: req.userId }) });
}));
r.get('/goals/:id', ah(async (req, res) => res.json({ item: await ownOr404(Goal, req.params.id, req.userId) })));
r.patch('/goals/:id', ah(async (req, res) => {
  const doc = await ownOr404(Goal, req.params.id, req.userId);
  const wasComplete = doc.saved >= doc.target;
  doc.set(goalBody.partial().parse(req.body));
  const isComplete = doc.saved >= doc.target;
  if (isComplete && !wasComplete) doc.completedAt = new Date();
  if (!isComplete) doc.completedAt = undefined;
  // justCompleted lets the app trigger Nemo's celebration.
  res.json({ item: await doc.save(), justCompleted: isComplete && !wasComplete });
}));
// Add (or withdraw, with a negative amount) money toward a goal.
r.post('/goals/:id/contribute', ah(async (req, res) => {
  const { amount } = z.object({ amount: z.coerce.number().refine((n) => n !== 0) }).parse(req.body);
  const doc = await ownOr404(Goal, req.params.id, req.userId);
  const wasComplete = doc.saved >= doc.target;
  doc.saved = Math.max(0, doc.saved + amount);
  const justCompleted = doc.saved >= doc.target && !wasComplete;
  if (justCompleted) doc.completedAt = new Date();
  res.json({ item: await doc.save(), justCompleted });
}));
r.delete('/goals/:id', ah(async (req, res) => {
  await (await ownOr404(Goal, req.params.id, req.userId)).deleteOne();
  res.json({ ok: true });
}));

export default r;
