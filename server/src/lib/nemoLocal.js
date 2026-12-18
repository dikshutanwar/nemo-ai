// Offline "brain" used when no ANTHROPIC_API_KEY is configured. It answers the
// common questions deterministically from the same data the dashboard uses,
// keeps a little context for follow-ups ("and last month?"), and asks for
// clarification instead of guessing.
import { Transaction } from '../models/index.js';
import { labelOf, DISCRETIONARY } from './constants.js';
import { buildSummary, buildTrend, monthKey, monthRange } from './finance.js';

const inr = (n) => `₹${Math.round(Math.abs(n)).toLocaleString('en-IN')}`;
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const monthName = (m) => { const [y, mm] = m.split('-').map(Number); return `${MONTHS[mm - 1][0].toUpperCase()}${MONTHS[mm - 1].slice(1)} ${y}`; };
const shift = (m, d) => { const [y, mm] = m.split('-').map(Number); const t = new Date(Date.UTC(y, mm - 1 + d, 1)); return t.toISOString().slice(0, 7); };
const pretty = (s) => (s && s === s.toUpperCase() && /[A-Z]{3}/.test(s) ? s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()) : s);
const est = (basis) => (basis === 'estimate' ? ' (estimated from your answers)' : '');

const CATEGORY_WORDS = {
  dining: /\b(food|dining|eat(ing)? out|restaurant|swiggy|zomato|coffee|starbucks|khana)\b/,
  groceries: /\b(grocer(y|ies)|bigbasket|blinkit|zepto|dmart|vegetables|sabzi|ration)\b/,
  housing: /\b(rent|housing|house|kiraya|maintenance)\b/,
  transport: /\b(transport|travel|uber|ola|cab|fuel|petrol|metro|auto)\b/,
  shopping: /\b(shopping|amazon|flipkart|myntra|clothes|kapde)\b/,
  subscriptions: /\b(subscriptions?|netflix|spotify|prime|hotstar|ott)\b/,
  utilities: /\b(bills?|utilit(y|ies)|electricity|bijli|internet|wifi|broadband|mobile recharge|recharge|gas)\b/,
  entertainment: /\b(entertainment|movies?|bookmyshow|games?|party)\b/,
  healthcare: /\b(health|healthcare|medical|medicine|doctor|pharmacy|hospital|dawai)\b/,
  debt: /\b(emi|loan|debt|credit card|karz)\b/,
};

function detectMonth(t, ctxMonth) {
  const now = monthKey();
  if (/\b(last|previous|pichhl?e|pichla) (month|mahin[ae])\b/.test(t)) return shift(now, -1);
  if (/\b(this|current|is) (month|mahin[ae])\b/.test(t)) return now;
  const i = MONTHS.findIndex((m) => new RegExp(`\\b${m.slice(0, 3)}(${m.slice(3)})?\\b`).test(t));
  if (i >= 0) {
    const y = Number(now.slice(0, 4));
    const cand = `${y}-${String(i + 1).padStart(2, '0')}`;
    return cand > now ? `${y - 1}-${cand.slice(5)}` : cand;
  }
  return ctxMonth || null;
}

const detectCategory = (t) => Object.entries(CATEGORY_WORDS).find(([, re]) => re.test(t))?.[0] || null;

function parseAmount(t) {
  const m = t.match(/(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|hazaar|lakh|lac|l)?\b/);
  if (!m) return null;
  let n = Number(m[1].replace(/,/g, ''));
  const u = m[2];
  if (u === 'k' || u === 'thousand' || u === 'hazaar') n *= 1e3;
  if (u === 'lakh' || u === 'lac' || u === 'l') n *= 1e5;
  return n > 0 ? n : null;
}

const INTENTS = [
  ['greet', /^(hi+|hello|hey|namaste|hola|yo|good (morning|evening|afternoon))\b/],
  ['thanks', /\b(thanks?|thank you|thx|shukriya|dhanyavaad)\b/],
  ['help', /\b(help|what can you do|kya kar sakte)\b/],
  ['afford', /\b(afford|can i (buy|get|spend)|should i buy|le sakt|khareed)\b/],
  ['subscriptions', /\b(subscriptions?|netflix|spotify|ott)\b/],
  ['budget', /\b(budget|limit)\b/],
  ['goals', /\b(goals?|target|emergency fund)\b/],
  ['save', /\b(save|saving|savings|bachat|bacha(na|o)|cut|reduce|kam kar)\b/],
  ['top', /\b(biggest|largest|most|highest|top|zyada)\b/],
  ['trend', /\b(compare|comparison|trend|vs|versus|over time|months)\b/],
  ['recent', /\b(recent|latest|last (few )?transactions?|history)\b/],
  ['income', /\b(income|earn|earned|earning|salary|kamai|aay)\b/],
  ['available', /\b(left|available|balance|remaining|bach(a|e)|spare)\b/],
  ['spend', /\b(spend|spent|spending|expenses?|kharch|kharcha|paid|pay)\b/],
];

export async function askLocal({ userId, userText, context = {} }) {
  const t = userText.toLowerCase().trim();
  let intent = INTENTS.find(([, re]) => re.test(t))?.[0] || null;
  const category = detectCategory(t);
  const explicitMonth = detectMonth(t, null);
  const month = explicitMonth || context.month || monthKey();

  // Follow-ups like "and last month?" / "what about food?" reuse the last topic.
  const isFollowUp = /^(and|what about|how about|aur|or|same for)\b/.test(t) || t.split(/\s+/).length <= 3;
  if (!intent && isFollowUp && context.intent && (explicitMonth || category)) intent = context.intent;
  if (category && (!intent || intent === 'spend' || intent === 'top' || (isFollowUp && context.intent === 'category'))) intent = 'category';

  const s = await buildSummary(userId, month);
  const next = { intent, month, category: category || context.category || null };
  const reply = (mood, text) => ({ mood, text, context: next });
  const isNow = month === monthKey();
  const when = isNow ? 'this month' : `in ${monthName(month)}`;

  switch (intent) {
    case 'greet':
      return reply('happy', `Hi! I'm Nemo. ${s.available.value >= 0 ? `You have ${inr(s.available.value)} available ${when}${est(s.available.basis)}.` : `Heads up: you're ${inr(s.available.value)} over ${when}.`} Ask me about your spending, budget or goals.`);
    case 'thanks':
      return reply('happy', 'Anytime! I\'m right here whenever you want to check on your money. 💚');
    case 'help':
      return reply('talking', 'I can tell you what you\'ve earned and spent, where your money goes, how your budget and goals are doing, compare months, and suggest where to save. Try "How much did I spend on food last month?"');

    case 'income': {
      const src = s.incomeSources.map((x) => `${x.label} ${inr(x.amount)}`).join(', ');
      if (s.income.value <= 0) return reply('curious', 'I don\'t have any income recorded yet. Add an income source in Plan, or upload a bank statement, and I\'ll keep track.');
      return reply('happy', `Your income ${when} is ${inr(s.income.value)}${est(s.income.basis)}.${src ? ` Sources: ${src}.` : ''}`);
    }
    case 'spend': {
      if (s.expenses.value <= 0) return reply('curious', `I don't see any spending ${when} yet. Add an expense or upload a statement and I'll break it down.`);
      const top = s.breakdown.slice(0, 3).map((b) => `${labelOf(b.category)} ${inr(b.amount)}`).join(', ');
      return reply('thinking', `You've spent ${inr(s.expenses.value)} ${when}${est(s.expenses.basis)}. Biggest areas: ${top}.`);
    }
    case 'available': {
      const v = s.available.value;
      if (v < 0) return reply('worried', `You're spending ${inr(v)} more than you earn ${when}${est(s.available.basis)}. Let's look at where to trim — ask me "where can I save?"`);
      return reply('happy', `You have ${inr(v)} left ${when}: ${inr(s.income.value)} in, ${inr(s.expenses.value)} out${est(s.available.basis)}.`);
    }
    case 'category': {
      const cat = category || context.category;
      const b = s.breakdown.find((x) => x.category === cat);
      const label = labelOf(cat);
      if (!b) return reply('curious', `I don't see any ${label} spending ${when}${s.breakdownBasis === 'estimate' ? ' in your plan' : ''}.`);
      let extra = '';
      if (s.breakdownBasis === 'actual') {
        const { start, end } = monthRange(month);
        const tx = await Transaction.find({ user: userId, category: cat, type: 'expense', date: { $gte: start, $lt: end } }).sort({ amount: -1 }).limit(3).lean();
        if (tx.length) extra = ` Largest: ${tx.map((x) => `${pretty(x.description) || label} ${inr(x.amount)}`).join(', ')}.`;
      }
      const cap = s.budget?.categories.find((c) => c.category === cat);
      const capText = cap ? (cap.spent > cap.limit ? ` That's ${inr(cap.spent - cap.limit)} over your ${inr(cap.limit)} limit.` : ` ${inr(cap.limit - cap.spent)} left in its budget.`) : '';
      return reply(cap && cap.spent > cap.limit ? 'worried' : 'thinking',
        `${label[0].toUpperCase() + label.slice(1)} ${when}: ${inr(b.amount)} (${pct(b.amount, s.expenses.value)}% of spending)${s.breakdownBasis === 'estimate' ? ', planned from your answers' : ''}.${capText}${extra}`);
    }
    case 'top': {
      const b = s.breakdown[0];
      if (!b) return reply('curious', `No spending recorded ${when} yet.`);
      return reply('thinking', `Your biggest expense ${when} is ${labelOf(b.category)} at ${inr(b.amount)} — ${pct(b.amount, s.expenses.value)}% of your spending${est(s.breakdownBasis)}.`);
    }
    case 'budget': {
      if (!s.budget) return reply('curious', `You haven't set a budget for ${monthName(month)}.${s.plannedExpenses ? ` Based on your plan, ${inr(s.plannedExpenses)} would be a good start.` : ''} You can set one in the Plan tab.`);
      const over = s.budget.categories.filter((c) => c.spent > c.limit);
      if (s.budget.remaining < 0) return reply('worried', `You're ${inr(s.budget.remaining)} over your ${inr(s.budget.total)} budget ${when}.${over.length ? ` Over in: ${over.map((c) => labelOf(c.category)).join(', ')}.` : ''}`);
      return reply(over.length ? 'thinking' : 'happy', `You've used ${inr(s.budget.spent)} of your ${inr(s.budget.total)} budget (${pct(s.budget.spent, s.budget.total)}%), so ${inr(s.budget.remaining)} is left.${over.length ? ` Watch out: ${over.map((c) => labelOf(c.category)).join(', ')} ${over.length > 1 ? 'are' : 'is'} over limit.` : ''}`);
    }
    case 'goals': {
      if (!s.goals.length) return reply('curious', 'You don\'t have any savings goals yet. Want to start one? An emergency fund of 3–6 months of expenses is a great first goal — add it in the Plan tab.');
      const lines = s.goals.map((g) => `${g.emoji || '🎯'} ${g.name}: ${inr(g.saved)} of ${inr(g.target)} (${Math.round(g.progress * 100)}%)`).join('\n');
      const done = s.goals.filter((g) => g.progress >= 1).length;
      return reply(done ? 'celebrate' : 'happy', `Here's how your goals are doing:\n${lines}`);
    }
    case 'save': {
      const disc = s.breakdown.filter((b) => DISCRETIONARY.includes(b.category));
      if (!disc.length) return reply('curious', `I need some spending data to spot savings. Add expenses or upload a statement and ask me again!`);
      const top = disc.slice(0, 2);
      const total = disc.reduce((a, b) => a + b.amount, 0);
      return reply('thinking', `Your flexible spending ${when} is ${inr(total)}${est(s.breakdownBasis)}. The quickest wins: ${top.map((b) => `${labelOf(b.category)} (${inr(b.amount)})`).join(' and ')}. Cutting these by 20% would free up about ${inr(top.reduce((a, b) => a + b.amount, 0) * 0.2)} a month.`);
    }
    case 'subscriptions': {
      const { start, end } = monthRange(month);
      const subs = await Transaction.find({ user: userId, category: 'subscriptions', date: { $gte: start, $lt: end } }).lean();
      if (!subs.length) return reply('curious', `I don't see any subscription payments ${when}.`);
      return reply('thinking', `You paid for ${subs.length} subscription${subs.length > 1 ? 's' : ''} ${when}, ${inr(subs.reduce((a, x) => a + x.amount, 0))} in total: ${subs.map((x) => `${pretty(x.description)} ${inr(x.amount)}`).join(', ')}. Any you no longer use?`);
    }
    case 'trend': {
      const tr = await buildTrend(userId, month, 3);
      const withData = tr.filter((x) => x.income || x.expenses);
      if (withData.length < 2) return reply('curious', 'I only have one month of recorded transactions so far, so there\'s nothing to compare yet. Upload another month\'s statement to see the trend!');
      return reply('thinking', `Here's the last few months:\n${tr.map((x) => `${monthName(x.month)}: in ${inr(x.income)}, out ${inr(x.expenses)}`).join('\n')}`);
    }
    case 'recent': {
      const tx = await Transaction.find({ user: userId }).sort({ date: -1 }).limit(5).lean();
      if (!tx.length) return reply('curious', 'No transactions yet. Add one with the + button or upload a statement.');
      return reply('talking', `Your latest transactions:\n${tx.map((x) => `${x.date.toISOString().slice(5, 10).split('-').reverse().join('/')} ${pretty(x.description) || labelOf(x.category)} ${x.type === 'income' ? '+' : '−'}${inr(x.amount)}`).join('\n')}`);
    }
    case 'afford': {
      const amt = parseAmount(t);
      if (!amt) return reply('curious', 'How much does it cost? Tell me the amount, like "Can I afford a ₹15,000 phone?"');
      const v = s.available.value;
      if (v <= 0) return reply('worried', `Right now you're already spending more than you earn ${when}, so ${inr(amt)} would come from savings. I'd wait, or save up for it as a goal.`);
      if (amt <= v * 0.5) return reply('happy', `Yes — ${inr(amt)} is ${pct(amt, v)}% of the ${inr(v)} you have left ${when}${est(s.available.basis)}. You'd still have ${inr(v - amt)}.`);
      if (amt <= v) return reply('thinking', `You could, but it would use ${pct(amt, v)}% of the ${inr(v)} you have left ${when}, leaving ${inr(v - amt)}. Maybe make it a goal and save over 2–3 months?`);
      return reply('worried', `${inr(amt)} is more than the ${inr(v)} you have left ${when}. Saving ${inr(Math.ceil(amt / 3))} a month would get you there in 3 months — want to set it up as a goal?`);
    }
    default:
      return { mood: 'curious', text: 'I\'m not sure I got that. You can ask me things like:\n• How much did I spend this month?\n• What\'s my biggest expense?\n• How is my budget doing?\n• Where can I save money?', context: { ...context } };
  }
}
