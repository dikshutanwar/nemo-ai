export const EXPENSE_CATEGORIES = [
  'housing', 'groceries', 'transport', 'utilities', 'shopping',
  'entertainment', 'subscriptions', 'healthcare', 'dining', 'debt', 'other',
];

export const INCOME_SOURCES = ['salary', 'freelance', 'business', 'rental', 'investments', 'other'];

export const PAY_FREQUENCIES = ['weekly', 'biweekly', 'monthly', 'annual', 'one-time'];

// Multiplier to convert an amount at a given frequency into a monthly figure.
export const MONTHLY_FACTOR = {
  weekly: 52 / 12,
  biweekly: 26 / 12,
  monthly: 1,
  annual: 1 / 12,
  'one-time': 0,
};

// Categories users can usually cut back on.
export const DISCRETIONARY = ['shopping', 'entertainment', 'dining', 'subscriptions'];

export const CATEGORY_LABELS = {
  housing: 'rent & housing', groceries: 'groceries', transport: 'transport', utilities: 'bills & utilities',
  shopping: 'shopping', entertainment: 'entertainment', subscriptions: 'subscriptions', healthcare: 'healthcare',
  dining: 'food & dining', debt: 'loans & EMIs', other: 'other',
};
export const labelOf = (c) => CATEGORY_LABELS[c] || c;
