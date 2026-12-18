export type Basis = 'actual' | 'estimate';
export type Figure = { value: number; basis: Basis };

export type Transaction = {
  _id: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  description: string;
  date: string;
  origin: 'manual' | 'statement';
};

export type Goal = {
  _id: string;
  name: string;
  emoji: string;
  target: number;
  saved: number;
  deadline?: string | null;
  completedAt?: string | null;
  progress?: number;
};

export type IncomeSource = {
  _id: string;
  label: string;
  source: string;
  amount: number;
  frequency: 'weekly' | 'biweekly' | 'monthly' | 'annual' | 'one-time';
  isPrimary: boolean;
};

export type Insight = { id: string; mood: 'happy' | 'thinking' | 'worried' | 'celebrate' | 'curious'; text: string };

export type Summary = {
  month: string;
  currency: string;
  income: Figure;
  expenses: Figure;
  available: Figure;
  expectedIncome: number;
  actualIncome: number;
  plannedExpenses: number;
  actualExpenses: number;
  savings: { current: number; basis: Basis };
  debt: { total: number; monthlyRepayment: number };
  breakdown: { category: string; amount: number }[];
  breakdownBasis: Basis;
  planned: Record<string, number>;
  budget: null | {
    total: number;
    spent: number;
    remaining: number;
    categories: { category: string; limit: number; spent: number; remaining: number }[];
  };
  goals: Goal[];
  goalTotals: { target: number; saved: number };
  incomeSources: IncomeSource[];
  recentTransactions: Transaction[];
  transactionCount: number;
  insights: Insight[];
};

export type TrendPoint = { month: string; income: number; expenses: number };
