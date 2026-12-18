import type { Ionicons } from '@expo/vector-icons';

export function formatMoney(n: number | null | undefined, opts: { currency?: string; decimals?: boolean } = {}) {
  const value = Number(n) || 0;
  const symbol = (opts.currency || 'INR') === 'INR' ? '₹' : opts.currency === 'USD' ? '$' : '';
  const abs = Math.abs(value).toLocaleString('en-IN', {
    minimumFractionDigits: opts.decimals ? 2 : 0,
    maximumFractionDigits: opts.decimals ? 2 : 0,
  });
  return `${value < 0 ? '−' : ''}${symbol}${abs}`;
}

/** Compact form for tight spaces: ₹1.2L, ₹45K. */
export function formatCompact(n: number) {
  const v = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  if (v >= 1e7) return `${sign}₹${(v / 1e7).toFixed(1).replace(/\.0$/, '')}Cr`;
  if (v >= 1e5) return `${sign}₹${(v / 1e5).toFixed(1).replace(/\.0$/, '')}L`;
  if (v >= 1e3) return `${sign}₹${(v / 1e3).toFixed(1).replace(/\.0$/, '')}K`;
  return `${sign}₹${Math.round(v)}`;
}

type Icon = keyof typeof Ionicons.glyphMap;

// Chart colours: the validated 8-slot categorical palette (dataviz reference
// instance), one fixed slot per category so a category keeps its colour
// everywhere. Categories beyond 8 share the neutral "Other" grey.
export const OTHER_COLOR = '#98A2A0';
const INCOME_COLOR = '#1FA97A';

export const CATEGORY_META: Record<string, { label: string; icon: Icon; color: string }> = {
  housing: { label: 'Rent & housing', icon: 'home', color: '#257de0' },
  dining: { label: 'Food & dining', icon: 'restaurant', color: '#f47230' },
  groceries: { label: 'Groceries', icon: 'basket', color: '#00b894' },
  transport: { label: 'Transport', icon: 'car', color: '#f2a600' },
  shopping: { label: 'Shopping', icon: 'bag-handle', color: '#ee7fac' },
  subscriptions: { label: 'Subscriptions', icon: 'repeat', color: '#008a17' },
  utilities: { label: 'Bills & utilities', icon: 'flash', color: '#6a4ce2' },
  debt: { label: 'Loans & EMIs', icon: 'card', color: '#ec4647' },
  healthcare: { label: 'Healthcare', icon: 'medkit', color: OTHER_COLOR },
  entertainment: { label: 'Entertainment', icon: 'film', color: OTHER_COLOR },
  other: { label: 'Other', icon: 'ellipsis-horizontal', color: OTHER_COLOR },
  salary: { label: 'Salary', icon: 'briefcase', color: INCOME_COLOR },
  freelance: { label: 'Freelance', icon: 'laptop', color: INCOME_COLOR },
  business: { label: 'Business', icon: 'storefront', color: INCOME_COLOR },
  rental: { label: 'Rental income', icon: 'key', color: INCOME_COLOR },
  investments: { label: 'Investments', icon: 'trending-up', color: INCOME_COLOR },
};

export const catMeta = (c: string) => CATEGORY_META[c] || CATEGORY_META.other;

export const EXPENSE_CATEGORIES = ['housing', 'groceries', 'transport', 'utilities', 'shopping', 'entertainment', 'subscriptions', 'healthcare', 'dining', 'debt', 'other'] as const;
export const INCOME_CATEGORIES = ['salary', 'freelance', 'business', 'rental', 'investments', 'other'] as const;

export function formatDate(iso: string | Date, style: 'short' | 'long' = 'short') {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', style === 'short' ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
}

export const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split('-').map(Number);
  return monthKey(new Date(y, m - 1 + delta, 1));
}

export function monthLabel(month: string, style: 'long' | 'short' = 'long') {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', style === 'long' ? { month: 'long', year: 'numeric' } : { month: 'short' });
}

export function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** Bank descriptions arrive SHOUTING ("SWIGGY ORDER"); show them in title case. */
export function prettyText(s: string) {
  if (!s || s !== s.toUpperCase() || !/[A-Z]{3}/.test(s)) return s;
  return s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
}
