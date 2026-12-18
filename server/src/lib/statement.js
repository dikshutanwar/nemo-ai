import Anthropic from '@anthropic-ai/sdk';
import { extractText, getDocumentProxy } from 'unpdf';
import { categorize } from './categorize.js';
import { EXPENSE_CATEGORIES, INCOME_SOURCES } from './constants.js';
import { extractWithGemini, GEMINI_MODEL } from './gemini.js';

export class StatementError extends Error {}

export const AI_MODEL = process.env.AI_MODEL || 'claude-opus-5-5';
/** 'claude' if an Anthropic key is set, else 'gemini' if a Gemini key is, else null (offline). */
export const aiProvider = () => (process.env.ANTHROPIC_API_KEY ? 'claude' : process.env.GEMINI_API_KEY ? 'gemini' : null);
export const aiEnabled = () => !!aiProvider();
export const aiModelName = () => ({ claude: AI_MODEL, gemini: GEMINI_MODEL })[aiProvider()] ?? null;

/** Opens the PDF and returns its text. Throws a user-facing StatementError on bad files. */
export async function readPdf(buffer) {
  let pdf;
  try {
    pdf = await getDocumentProxy(new Uint8Array(buffer));
  } catch (err) {
    if (err?.name === 'PasswordException') {
      throw new StatementError('This PDF is password protected. Please upload an unlocked copy of the statement.');
    }
    throw new StatementError("This file doesn't look like a valid PDF. Please pick the statement PDF your bank provided.");
  }
  const { totalPages, text } = await extractText(pdf, { mergePages: false });
  return { pages: totalPages, text: text.join('\n') };
}

// ---------------------------------------------------------------------------
// AI extraction (primary path)
// ---------------------------------------------------------------------------

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['isBankStatement', 'currency', 'periodStart', 'periodEnd', 'transactions'],
  properties: {
    isBankStatement: { type: 'boolean' },
    currency: { type: 'string', description: 'ISO 4217 code, e.g. INR' },
    periodStart: { type: 'string', description: 'YYYY-MM-DD, or empty if unknown' },
    periodEnd: { type: 'string', description: 'YYYY-MM-DD, or empty if unknown' },
    transactions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['date', 'description', 'amount', 'type', 'category'],
        properties: {
          date: { type: 'string', description: 'YYYY-MM-DD' },
          description: { type: 'string' },
          amount: { type: 'number', description: 'Positive number' },
          type: { type: 'string', enum: ['income', 'expense'] },
          category: { type: 'string', enum: [...new Set([...EXPENSE_CATEGORIES, ...INCOME_SOURCES])] },
        },
      },
    },
  },
};

const INSTRUCTIONS = `You are reading a bank account statement for a personal finance app.
Extract every transaction row exactly as printed. Do not invent, merge or skip rows, and ignore opening/closing balance lines and running balances.
- amount: the transaction amount as a positive number (no currency symbols).
- type: "income" for money coming in (credits, deposits), "expense" for money going out (debits, withdrawals).
- category: for expenses one of ${EXPENSE_CATEGORIES.join(', ')}; for income one of ${INCOME_SOURCES.join(', ')}. Use "debt" for EMIs/loan/credit-card payments. Use "other" when unsure.
- description: a short clean merchant or payee name (e.g. "Swiggy", "Salary - Acme Corp"), not the raw reference string.
If the document is not a bank or card statement, set isBankStatement to false and return no transactions.`;

async function extractWithClaude(buffer) {
  const client = new Anthropic();
  const stream = client.beta.messages.stream({
    model: AI_MODEL,
    max_tokens: 64000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{
      role: 'user',
      content: [
        { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: buffer.toString('base64') } },
        { type: 'text', text: INSTRUCTIONS },
      ],
    }],
  });
  const msg = await stream.finalMessage();
  if (msg.stop_reason === 'refusal') throw new StatementError("Nemo couldn't process this document. Please try a different statement.");
  if (msg.stop_reason === 'max_tokens') throw new StatementError('This statement is too long to process at once. Please upload one month at a time.');
  const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  return JSON.parse(text);
}

// ---------------------------------------------------------------------------
// Offline extraction (fallback when no API key is configured)
// ---------------------------------------------------------------------------

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const DATE_RES = [
  /\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/,                         // 05/12/2026
  /\b(\d{1,2})[\s-]([A-Za-z]{3})[a-z]*[\s-,]+(\d{2,4})\b/,            // 05 Dec 2026, 05-Dec-26
  /\b(\d{4})-(\d{2})-(\d{2})\b/,                                     // 2026-12-05
];
const AMOUNT_RE = /(?<![\d/])(\d{1,3}(?:,\d{2,3})*(?:\.\d{2})|\d+\.\d{2})(?:\s*(Cr|Dr|CR|DR))?\b/g;

function parseDate(line) {
  for (const [i, re] of DATE_RES.entries()) {
    const m = line.match(re);
    if (!m) continue;
    let d, mo, y;
    if (i === 0) [d, mo, y] = [+m[1], +m[2], +m[3]];
    else if (i === 1) [d, mo, y] = [+m[1], MONTHS[m[2].toLowerCase().slice(0, 3)], +m[3]];
    else [y, mo, d] = [+m[1], +m[2], +m[3]];
    if (!mo || mo > 12 || d > 31) continue;
    if (y < 100) y += 2000;
    return { iso: `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`, raw: m[0] };
  }
  return null;
}

export function extractHeuristic(text) {
  const out = [];
  let prevBalance = null;
  for (const rawLine of text.split(/\n/)) {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    const date = parseDate(line);
    if (!date) continue;
    if (/opening balance|closing balance|balance b\/f|brought forward/i.test(line)) {
      const nums = [...line.matchAll(AMOUNT_RE)];
      if (nums.length) prevBalance = Number(nums.at(-1)[1].replace(/,/g, ''));
      continue;
    }
    const amounts = [...line.matchAll(AMOUNT_RE)].map((m) => ({ value: Number(m[1].replace(/,/g, '')), flag: m[2]?.toLowerCase(), index: m.index }));
    if (!amounts.length) continue;

    const amount = amounts[0];
    const balance = amounts.length >= 2 ? amounts.at(-1).value : null;
    let type;
    if (amount.flag) type = amount.flag === 'cr' ? 'income' : 'expense';
    else if (balance != null && prevBalance != null) type = balance > prevBalance ? 'income' : 'expense';
    else type = /\b(salary|credit|cr|refund|interest|deposit|received)\b/i.test(line) ? 'income' : 'expense';
    if (balance != null) prevBalance = balance;

    const description = line
      .slice(0, amount.index)
      .replace(date.raw, '')
      .replace(/\b(UPI|NEFT|IMPS|RTGS|POS|ACH|NACH|CR|DR)\b[/-]?/gi, ' ')
      .replace(/[/\\|*#]+/g, ' ')
      .replace(/\b(?=[A-Z0-9]*\d)[A-Z0-9]{8,}\b/g, ' ') // reference numbers only (contain digits)
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 60) || 'Transaction';

    out.push({ date: date.iso, description, amount: amount.value, type, category: categorize(description, type) });
  }
  const dates = out.map((t) => t.date).sort();
  return {
    isBankStatement: out.length > 0,
    currency: /\$|USD/.test(text) ? 'USD' : 'INR',
    periodStart: dates[0] || '',
    periodEnd: dates.at(-1) || '',
    transactions: out,
  };
}

// ---------------------------------------------------------------------------

export function summarize(transactions, periodStart, periodEnd) {
  const income = transactions.filter((t) => t.type === 'income');
  const expenses = transactions.filter((t) => t.type === 'expense');
  const sum = (arr) => Math.round(arr.reduce((s, t) => s + t.amount, 0) * 100) / 100;
  const byCategory = {};
  for (const t of expenses) byCategory[t.category] = Math.round(((byCategory[t.category] || 0) + t.amount) * 100) / 100;
  const days = periodStart && periodEnd ? Math.max(1, (new Date(periodEnd) - new Date(periodStart)) / 86400000 + 1) : 30;
  const months = Math.max(1, Math.round(days / 30));
  return {
    periodStart, periodEnd, months,
    totalIncome: sum(income),
    totalExpenses: sum(expenses),
    net: Math.round((sum(income) - sum(expenses)) * 100) / 100,
    transactionCount: transactions.length,
    byCategory: Object.entries(byCategory).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount),
  };
}

/** Full pipeline: PDF buffer -> validated transactions + summary. */
export async function processStatement(buffer) {
  const { pages, text } = await readPdf(buffer);
  const preview = text.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 6).join('\n');

  let result;
  let method;
  if (aiEnabled()) {
    try {
      result = aiProvider() === 'claude' ? await extractWithClaude(buffer) : await extractWithGemini(buffer, INSTRUCTIONS, SCHEMA);
      method = 'ai';
    } catch (err) {
      if (err instanceof StatementError) throw err;
      console.error('[statement] AI extraction failed, falling back to parser:', err.message);
    }
  }
  if (!result) {
    if (text.replace(/\s/g, '').length < 40) {
      throw new StatementError("This looks like a scanned statement and I couldn't read any text from it. Please upload the PDF downloaded from your bank's website or app.");
    }
    result = extractHeuristic(text);
    method = 'parser';
  }

  if (!result.isBankStatement || !result.transactions.length) {
    throw new StatementError("I couldn't find any transactions in this document. Make sure it's a bank statement PDF.");
  }

  const allowed = new Set([...EXPENSE_CATEGORIES, ...INCOME_SOURCES]);
  const transactions = result.transactions
    .filter((t) => t.amount > 0 && !Number.isNaN(new Date(t.date).getTime()))
    .map((t, i) => ({
      id: String(i),
      date: t.date,
      description: String(t.description).slice(0, 120),
      amount: Math.round(Math.abs(t.amount) * 100) / 100,
      type: t.type === 'income' ? 'income' : 'expense',
      category: allowed.has(t.category) ? t.category : categorize(t.description, t.type),
    }));

  return {
    pages, preview, method,
    currency: result.currency || 'INR',
    transactions,
    summary: summarize(transactions, result.periodStart, result.periodEnd),
  };
}
