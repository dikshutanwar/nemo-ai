import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { IncomeSource, Profile, Statement, Transaction } from '../models/index.js';
import { ah, HttpError, validId } from '../lib/http.js';
import { EXPENSE_CATEGORIES, INCOME_SOURCES } from '../lib/constants.js';
import { processStatement, StatementError, summarize } from '../lib/statement.js';

const r = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const isPdf = file.mimetype === 'application/pdf' || /\.pdf$/i.test(file.originalname);
    cb(isPdf ? null : new HttpError(400, 'Please upload a PDF file'), isPdf);
  },
});

const withUpload = (req, res, next) =>
  upload.single('file')(req, res, (err) => {
    if (err?.code === 'LIMIT_FILE_SIZE') return next(new HttpError(400, 'That file is too large. The limit is 15 MB.'));
    next(err);
  });

const publicStatement = (s) => ({
  id: s._id, fileName: s.fileName, status: s.status, error: s.error,
  summary: s.summary, transactions: s.extracted?.transactions || [],
  pages: s.extracted?.pages, preview: s.extracted?.preview, method: s.extracted?.method,
  createdAt: s.createdAt,
});

// Upload + process in one request. The app shows staged progress while it waits.
r.post('/', withUpload, ah(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'No file received. Please choose a PDF.');
  const statement = await Statement.create({ user: req.userId, fileName: req.file.originalname, status: 'processing' });
  try {
    const result = await processStatement(req.file.buffer);
    statement.set({ status: 'review', extracted: result, summary: result.summary });
  } catch (err) {
    const message = err instanceof StatementError ? err.message : 'Something went wrong while reading this statement. Please try again.';
    if (!(err instanceof StatementError)) console.error('[statement]', err);
    statement.set({ status: 'failed', error: message });
  }
  await statement.save();
  res.status(statement.status === 'failed' ? 422 : 201).json({ statement: publicStatement(statement), error: statement.error });
}));

r.get('/', ah(async (req, res) => {
  const items = await Statement.find({ user: req.userId }).sort({ createdAt: -1 }).limit(20);
  res.json({ items: items.map(publicStatement) });
}));

r.get('/:id', ah(async (req, res) => {
  const s = await Statement.findOne({ _id: validId(req.params.id), user: req.userId });
  if (!s) throw new HttpError(404, 'Statement not found');
  res.json({ statement: publicStatement(s) });
}));

const reviewed = z.object({
  transactions: z.array(z.object({
    date: z.coerce.date(),
    description: z.string().trim().max(120).default(''),
    amount: z.coerce.number().positive(),
    type: z.enum(['income', 'expense']),
    category: z.enum([...new Set([...EXPENSE_CATEGORIES, ...INCOME_SOURCES])]),
  })).min(1, 'Keep at least one transaction').max(2000),
});

/**
 * Saves the user-reviewed transactions and folds the statement into the profile:
 * fills income (if none was given) and any monthly expense the user left blank.
 */
r.post('/:id/confirm', ah(async (req, res) => {
  const s = await Statement.findOne({ _id: validId(req.params.id), user: req.userId });
  if (!s) throw new HttpError(404, 'Statement not found');
  if (s.status === 'failed') throw new HttpError(400, 'This statement could not be processed');
  const { transactions } = reviewed.parse(req.body);

  // Re-confirming replaces the earlier import instead of duplicating it.
  await Transaction.deleteMany({ user: req.userId, statement: s._id });
  await Transaction.insertMany(transactions.map((t) => ({ ...t, user: req.userId, origin: 'statement', statement: s._id })));

  const dates = transactions.map((t) => t.date.toISOString().slice(0, 10)).sort();
  const summary = summarize(
    transactions.map((t) => ({ ...t, date: t.date.toISOString().slice(0, 10) })),
    s.summary?.periodStart || dates[0], s.summary?.periodEnd || dates.at(-1),
  );

  const profile = await Profile.findOne({ user: req.userId });
  const applied = { income: false, expenses: [] };

  if (!(await IncomeSource.exists({ user: req.userId }))) {
    const bySource = {};
    for (const t of transactions) if (t.type === 'income') bySource[t.category] = (bySource[t.category] || 0) + t.amount;
    const entries = Object.entries(bySource).sort((a, b) => b[1] - a[1]);
    if (entries.length) {
      await IncomeSource.insertMany(entries.map(([source, total], i) => ({
        user: req.userId,
        label: `${source[0].toUpperCase()}${source.slice(1)} (from statement)`,
        source: INCOME_SOURCES.includes(source) ? source : 'other',
        amount: Math.round(total / summary.months),
        frequency: 'monthly',
        isPrimary: i === 0,
      })));
      applied.income = true;
    }
  }

  const planned = profile.plannedExpenses || new Map();
  for (const { category, amount } of summary.byCategory) {
    if (!(planned.get(category) > 0)) {
      planned.set(category, Math.round(amount / summary.months));
      applied.expenses.push(category);
    }
  }
  profile.plannedExpenses = planned;
  if (!profile.onboarding.completedSections.includes('statement')) profile.onboarding.completedSections.push('statement');
  await profile.save();

  s.set({ status: 'confirmed', summary });
  await s.save();
  res.json({ statement: publicStatement(s), applied });
}));

export default r;
