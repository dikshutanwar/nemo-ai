import { Router } from 'express';
import { z } from 'zod';
import { IncomeSource, Profile, User } from '../models/index.js';
import { ah } from '../lib/http.js';
import { EXPENSE_CATEGORIES, INCOME_SOURCES, PAY_FREQUENCIES } from '../lib/constants.js';

const r = Router();
const money = z.coerce.number().min(0).max(1e10);

// Every section is optional, so onboarding can be saved one step at a time and
// the user can come back to unfinished sections later.
const profilePatch = z.object({
  personal: z.object({
    name: z.string().trim().max(60).optional(),
    ageRange: z.string().max(20).optional(),
    employment: z.string().max(40).optional(),
    occupation: z.string().max(60).optional(),
  }).optional(),
  income: z.object({
    payFrequency: z.enum(PAY_FREQUENCIES).optional(),
    // Convenience for onboarding: replaces the user's income sources in one call.
    sources: z.array(z.object({
      label: z.string().trim().min(1).max(60),
      source: z.enum(INCOME_SOURCES).default('other'),
      amount: money,
      frequency: z.enum(PAY_FREQUENCIES).default('monthly'),
      isPrimary: z.boolean().default(false),
    })).max(10).optional(),
  }).optional(),
  plannedExpenses: z.partialRecord(z.enum(EXPENSE_CATEGORIES), money).optional(),
  savings: z.object({
    current: money.optional(),
    debt: money.optional(),
    debtRepayment: money.optional(),
    otherCommitments: money.optional(),
  }).optional(),
  goals: z.array(z.string().max(60)).max(10).optional(),
  challenges: z.array(z.string().max(60)).max(10).optional(),
  currency: z.string().length(3).optional(),
  onboarding: z.object({
    completedSections: z.array(z.string().max(30)).optional(),
    answers: z.record(z.string(), z.unknown()).optional(),
    mode: z.enum(['manual', 'voice']).optional(),
    completed: z.boolean().optional(),
  }).optional(),
  notifications: z.object({
    budgetReminders: z.boolean().optional(),
    goalReminders: z.boolean().optional(),
    spendingAlerts: z.boolean().optional(),
    monthlySummary: z.boolean().optional(),
    pushToken: z.string().max(200).optional(),
  }).optional(),
});

async function loadProfile(userId) {
  const [profile, sources] = await Promise.all([
    Profile.findOneAndUpdate({ user: userId }, { $setOnInsert: { user: userId } }, { upsert: true, new: true }).lean(),
    IncomeSource.find({ user: userId }).sort({ isPrimary: -1, createdAt: 1 }).lean(),
  ]);
  return { ...profile, incomeSources: sources };
}

r.get('/', ah(async (req, res) => res.json({ profile: await loadProfile(req.userId) })));

r.patch('/', ah(async (req, res) => {
  const body = profilePatch.parse(req.body);
  const $set = {};
  // Flatten nested objects into dotted paths so partial updates don't wipe siblings.
  for (const key of ['personal', 'savings', 'onboarding', 'notifications']) {
    for (const [k, v] of Object.entries(body[key] || {})) $set[`${key}.${k}`] = v;
  }
  for (const [k, v] of Object.entries(body.plannedExpenses || {})) $set[`plannedExpenses.${k}`] = v;
  if (body.income?.payFrequency) $set['income.payFrequency'] = body.income.payFrequency;
  for (const key of ['goals', 'challenges', 'currency']) if (body[key] !== undefined) $set[key] = body[key];

  await Profile.updateOne({ user: req.userId }, { $set }, { upsert: true });

  if (body.income?.sources) {
    await IncomeSource.deleteMany({ user: req.userId });
    await IncomeSource.insertMany(body.income.sources.map((s) => ({ ...s, user: req.userId })));
  }
  if (body.personal?.name) await User.updateOne({ _id: req.userId }, { name: body.personal.name });

  res.json({ profile: await loadProfile(req.userId) });
}));

export default r;
