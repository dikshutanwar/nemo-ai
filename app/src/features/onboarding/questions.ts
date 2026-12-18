import type { Ionicons } from '@expo/vector-icons';
import type { Option } from '@/lib/parse';

export type Answers = {
  personal?: { name?: string; ageRange?: string; employment?: string; occupation?: string };
  income?: {
    amount?: number;
    period?: 'monthly' | 'annual';
    primarySource?: string;
    additional?: string[];
    additionalAmount?: number;
    payFrequency?: string;
  };
  expenses?: Record<string, number>;
  savings?: { current?: number; debt?: number; debtRepayment?: number; otherCommitments?: number };
  goals?: { goals?: string[]; challenges?: string[] };
};

export type SectionKey = 'personal' | 'income' | 'expenses' | 'savings' | 'goals';

type Icon = keyof typeof Ionicons.glyphMap;
export type ChoiceOption = Option & { emoji?: string };
export type MoneyItem = { key: string; label: string; icon: Icon; keywords: string[] };

export type Question = {
  id: string;
  path: string; // where the answer lives, e.g. "income.amount"
  type: 'text' | 'single' | 'multi' | 'money' | 'moneyList';
  prompt: (a: Answers) => string;
  hint?: string;
  placeholder?: string;
  options?: ChoiceOption[];
  items?: MoneyItem[];
  quick?: number[];
  withPeriod?: boolean;
  optional?: boolean;
  skip?: (a: Answers) => boolean;
};

export type Section = {
  key: SectionKey;
  title: string;
  blurb: string;
  icon: Icon;
  color: string;
  required: boolean;
  done: string; // Nemo's line when the section is finished
  questions: Question[];
};

const firstName = (a: Answers) => (a.personal?.name || '').split(' ')[0];

export const SECTIONS: Section[] = [
  {
    key: 'personal', title: 'About you', blurb: 'Name, age and work', icon: 'person', color: '#5B8DEF', required: true,
    done: 'Nice to meet you properly!',
    questions: [
      { id: 'name', path: 'personal.name', type: 'text', prompt: () => 'First things first. What should I call you?', placeholder: 'Your name' },
      {
        id: 'age', path: 'personal.ageRange', type: 'single', prompt: (a) => `Lovely, ${firstName(a)}! Which age group are you in?`,
        options: [
          { value: '18-24', label: '18–24' }, { value: '25-34', label: '25–34' }, { value: '35-44', label: '35–44' },
          { value: '45-54', label: '45–54' }, { value: '55+', label: '55+' },
        ],
      },
      {
        id: 'employment', path: 'personal.employment', type: 'single', prompt: () => 'What best describes your work right now?',
        options: [
          { value: 'salaried', label: 'Salaried', emoji: '💼', keywords: ['job', 'salary', 'employee', 'company', 'office'] },
          { value: 'self-employed', label: 'Self-employed', emoji: '🏪', keywords: ['own business', 'business', 'self'] },
          { value: 'freelancer', label: 'Freelancer', emoji: '💻', keywords: ['freelance', 'contract', 'gig'] },
          { value: 'student', label: 'Student', emoji: '🎓', keywords: ['college', 'study', 'studying', 'university'] },
          { value: 'between-jobs', label: 'Between jobs', emoji: '🔍', keywords: ['unemployed', 'looking', 'no job'] },
          { value: 'retired', label: 'Retired', emoji: '🌴', keywords: ['retire', 'pension'] },
        ],
      },
      {
        id: 'occupation', path: 'personal.occupation', type: 'text', optional: true,
        prompt: () => 'And what do you do? A job title is perfect.', placeholder: 'e.g. Product designer',
        skip: (a) => ['student', 'between-jobs', 'retired'].includes(a.personal?.employment || ''),
      },
    ],
  },
  {
    key: 'income', title: 'Income', blurb: 'What comes in each month', icon: 'wallet', color: '#1FA97A', required: true,
    done: 'Income sorted. That’s the big one!',
    questions: [
      {
        id: 'amount', path: 'income.amount', type: 'money', withPeriod: true,
        prompt: () => 'How much do you take home? A rough number is fine.',
        hint: 'After tax, what actually lands in your account.',
        quick: [25000, 50000, 75000, 100000, 150000],
      },
      {
        id: 'primary', path: 'income.primarySource', type: 'single', prompt: () => 'Where does most of it come from?',
        options: [
          { value: 'salary', label: 'Salary', emoji: '💼', keywords: ['job', 'company', 'employer'] },
          { value: 'business', label: 'Business', emoji: '🏪', keywords: ['shop', 'own'] },
          { value: 'freelance', label: 'Freelance', emoji: '💻', keywords: ['clients', 'projects', 'gig'] },
          { value: 'investments', label: 'Investments', emoji: '📈', keywords: ['interest', 'dividend', 'stocks'] },
          { value: 'rental', label: 'Rent from property', emoji: '🏠', keywords: ['rental', 'tenant'] },
          { value: 'other', label: 'Something else', emoji: '✨', keywords: ['pension', 'family', 'allowance', 'other'] },
        ],
      },
      {
        id: 'additional', path: 'income.additional', type: 'multi', optional: true,
        prompt: () => 'Any extra income on the side?', hint: 'Pick all that apply, or skip.',
        options: [
          { value: 'freelance', label: 'Side gigs', emoji: '💻', keywords: ['freelance', 'gig', 'side'] },
          { value: 'investments', label: 'Interest & dividends', emoji: '📈', keywords: ['interest', 'dividend', 'stocks', 'mutual'] },
          { value: 'rental', label: 'Rent', emoji: '🏠', keywords: ['rental', 'tenant', 'rent'] },
          { value: 'business', label: 'Small business', emoji: '🏪', keywords: ['business', 'shop'] },
          { value: 'other', label: 'Other', emoji: '✨', keywords: ['other', 'family', 'allowance'] },
        ],
      },
      {
        id: 'additionalAmount', path: 'income.additionalAmount', type: 'money', optional: true,
        prompt: () => 'Roughly how much does that add each month?', quick: [2000, 5000, 10000, 20000],
        skip: (a) => !(a.income?.additional?.length),
      },
      {
        id: 'frequency', path: 'income.payFrequency', type: 'single', prompt: () => 'How often do you get paid?',
        options: [
          { value: 'monthly', label: 'Monthly', emoji: '📅', keywords: ['month', 'once a month'] },
          { value: 'biweekly', label: 'Every 2 weeks', emoji: '🗓️', keywords: ['two weeks', 'fortnight', 'biweekly'] },
          { value: 'weekly', label: 'Weekly', emoji: '⏱️', keywords: ['week', 'weekly'] },
          { value: 'one-time', label: 'It varies', emoji: '🎲', keywords: ['varies', 'irregular', 'random', 'different'] },
        ],
      },
    ],
  },
  {
    key: 'expenses', title: 'Monthly spending', blurb: 'Rent, bills, food and fun', icon: 'receipt', color: '#F27A3D', required: true,
    done: 'Got it. Now I can see where it goes.',
    questions: [
      {
        id: 'essentials', path: 'expenses', type: 'moneyList',
        prompt: () => 'Let’s start with the essentials. Roughly what do these cost you a month?',
        hint: 'Leave anything that doesn’t apply at zero.',
        items: [
          { key: 'housing', label: 'Rent / housing', icon: 'home', keywords: ['rent', 'housing', 'home', 'emi on house'] },
          { key: 'groceries', label: 'Groceries', icon: 'basket', keywords: ['grocer', 'food at home', 'vegetables'] },
          { key: 'transport', label: 'Transport', icon: 'car', keywords: ['transport', 'travel', 'fuel', 'petrol', 'commute', 'uber', 'cab'] },
          { key: 'utilities', label: 'Bills & utilities', icon: 'flash', keywords: ['bill', 'utilit', 'electric', 'internet', 'phone', 'wifi'] },
          { key: 'healthcare', label: 'Healthcare', icon: 'medkit', keywords: ['health', 'medic', 'doctor', 'insurance'] },
        ],
      },
      {
        id: 'lifestyle', path: 'expenses', type: 'moneyList',
        prompt: () => 'And the fun stuff. No judgement, promise!',
        items: [
          { key: 'dining', label: 'Eating out & delivery', icon: 'restaurant', keywords: ['eating out', 'dining', 'restaurant', 'swiggy', 'zomato', 'delivery', 'takeout'] },
          { key: 'shopping', label: 'Shopping', icon: 'bag-handle', keywords: ['shopping', 'clothes', 'amazon'] },
          { key: 'entertainment', label: 'Entertainment', icon: 'film', keywords: ['entertain', 'movies', 'outing', 'party'] },
          { key: 'subscriptions', label: 'Subscriptions', icon: 'repeat', keywords: ['subscription', 'netflix', 'spotify', 'ott', 'prime'] },
          { key: 'other', label: 'Anything else regular', icon: 'ellipsis-horizontal', keywords: ['other', 'else', 'misc'] },
        ],
      },
    ],
  },
  {
    key: 'savings', title: 'Savings & debt', blurb: 'What you have and what you owe', icon: 'shield-checkmark', color: '#9B6BF2', required: false,
    done: 'Thanks for trusting me with that.',
    questions: [
      { id: 'current', path: 'savings.current', type: 'money', prompt: () => 'How much do you have saved up right now?', hint: 'Savings account, FDs, emergency fund. Rough is fine.', quick: [0, 25000, 100000, 500000] },
      { id: 'debt', path: 'savings.debt', type: 'money', prompt: () => 'Do you owe anything? Loans, credit card balance…', hint: 'Total outstanding. Zero if none.', quick: [0, 50000, 200000, 1000000] },
      {
        id: 'repayment', path: 'savings.debtRepayment', type: 'money', prompt: () => 'How much goes to repaying it each month?', quick: [2000, 5000, 10000, 25000],
        skip: (a) => !(a.savings?.debt && a.savings.debt > 0),
      },
      { id: 'commitments', path: 'savings.otherCommitments', type: 'money', optional: true, prompt: () => 'Any other fixed monthly commitments? SIPs, insurance, sending money home…', quick: [0, 2000, 5000, 10000] },
    ],
  },
  {
    key: 'goals', title: 'Goals', blurb: 'What you want your money to do', icon: 'flag', color: '#F5B21E', required: false,
    done: 'Love these goals. Let’s make them happen!',
    questions: [
      {
        id: 'goals', path: 'goals.goals', type: 'multi', prompt: () => 'What would you like to achieve with your money?',
        options: [
          { value: 'Build savings', label: 'Build savings', emoji: '🐷', keywords: ['save', 'saving'] },
          { value: 'Spend less on non-essentials', label: 'Cut unnecessary spending', emoji: '✂️', keywords: ['cut', 'reduce spending', 'unnecessary'] },
          { value: 'Manage monthly expenses', label: 'Manage monthly expenses', emoji: '📊', keywords: ['manage', 'track', 'budget'] },
          { value: 'Pay off debt', label: 'Pay off debt', emoji: '⛓️', keywords: ['debt', 'loan', 'pay off'] },
          { value: 'Save for a big purchase', label: 'Save for something big', emoji: '🏡', keywords: ['house', 'car', 'trip', 'wedding', 'big', 'purchase'] },
          { value: 'Improve financial wellness', label: 'Feel calmer about money', emoji: '🧘', keywords: ['wellness', 'stress', 'calm', 'overall'] },
        ],
      },
      {
        id: 'challenges', path: 'goals.challenges', type: 'multi', optional: true, prompt: () => 'What makes money tricky for you right now?',
        options: [
          { value: 'Hard to save', label: 'Saving is hard', emoji: '😮‍💨', keywords: ['save', 'saving'] },
          { value: 'Overspending', label: 'I spend more than planned', emoji: '💸', keywords: ['overspend', 'spend more', 'spending'] },
          { value: 'Paycheck allocation', label: 'Not sure how to split my pay', emoji: '🧩', keywords: ['split', 'allocate', 'paycheck', 'divide'] },
          { value: 'Tracking expenses', label: 'Keeping track of expenses', emoji: '🧾', keywords: ['track', 'expenses', 'manage'] },
          { value: 'No plan', label: 'I don’t have a plan', emoji: '🗺️', keywords: ['plan', 'no plan', 'clear'] },
        ],
      },
    ],
  },
];

export const sectionByKey = (k: string) => SECTIONS.find((s) => s.key === k);

export function getPath(a: Answers, path: string): any {
  return path.split('.').reduce<any>((o, k) => (o == null ? undefined : o[k]), a);
}

export function setPath(a: Answers, path: string, value: unknown): Answers {
  const keys = path.split('.');
  const next: any = { ...a };
  let cur = next;
  keys.forEach((k, i) => {
    if (i === keys.length - 1) cur[k] = value;
    else { cur[k] = { ...(cur[k] || {}) }; cur = cur[k]; }
  });
  return next;
}

/** Whether a question has a usable answer. */
export function isAnswered(q: Question, a: Answers) {
  const v = getPath(a, q.path);
  if (q.type === 'moneyList') return q.items!.some((it) => (a.expenses?.[it.key] ?? 0) > 0) || q.items!.every((it) => a.expenses?.[it.key] === 0);
  if (q.type === 'multi') return Array.isArray(v) && v.length > 0;
  if (q.type === 'money') return typeof v === 'number' && v >= 0;
  return typeof v === 'string' && v.trim().length > 0;
}

/** Monthly take-home income implied by the answers. */
export function monthlyIncome(a: Answers) {
  const base = a.income?.amount ?? 0;
  return (a.income?.period === 'annual' ? base / 12 : base) + (a.income?.additionalAmount ?? 0);
}

export const totalExpenses = (a: Answers) => Object.values(a.expenses || {}).reduce((s, v) => s + (v || 0), 0);
