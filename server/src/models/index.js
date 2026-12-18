import mongoose from 'mongoose';
import { EXPENSE_CATEGORIES, INCOME_SOURCES, PAY_FREQUENCIES } from '../lib/constants.js';

const { Schema, model } = mongoose;
const userRef = { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true };
const opts = { timestamps: true };

export const User = model('User', new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  name: { type: String, trim: true, default: '' },
}, opts));

// Everything collected during onboarding. Expense figures here are the user's
// *stated* monthly amounts (estimates), kept apart from real transactions.
export const Profile = model('Profile', new Schema({
  user: { ...userRef, unique: true },
  personal: {
    name: String,
    ageRange: String,
    employment: String,
    occupation: String,
  },
  income: {
    payFrequency: { type: String, enum: PAY_FREQUENCIES },
  },
  plannedExpenses: {
    type: Map,
    of: Number,
    default: {},
  },
  savings: {
    current: { type: Number, default: 0 },
    debt: { type: Number, default: 0 },
    debtRepayment: { type: Number, default: 0 },
    otherCommitments: { type: Number, default: 0 },
  },
  goals: [String],
  challenges: [String],
  currency: { type: String, default: 'INR' },
  onboarding: {
    completedSections: [String],
    answers: Schema.Types.Mixed, // raw onboarding answers, so every section can be re-opened and edited
    mode: { type: String, enum: ['manual', 'voice'], default: 'manual' },
    completed: { type: Boolean, default: false },
  },
  notifications: {
    budgetReminders: { type: Boolean, default: true },
    goalReminders: { type: Boolean, default: true },
    spendingAlerts: { type: Boolean, default: true },
    monthlySummary: { type: Boolean, default: true },
    pushToken: String,
  },
}, opts));

// Recurring income streams (salary, freelance, ...).
export const IncomeSource = model('IncomeSource', new Schema({
  user: userRef,
  label: { type: String, required: true, trim: true },
  source: { type: String, enum: INCOME_SOURCES, default: 'salary' },
  amount: { type: Number, required: true, min: 0 },
  frequency: { type: String, enum: PAY_FREQUENCIES, default: 'monthly' },
  isPrimary: { type: Boolean, default: false },
}, opts));

// Actual money movements: entered by hand or extracted from a bank statement.
export const Transaction = model('Transaction', new Schema({
  user: userRef,
  type: { type: String, enum: ['income', 'expense'], required: true },
  amount: { type: Number, required: true, min: 0 },
  category: { type: String, enum: [...EXPENSE_CATEGORIES, ...INCOME_SOURCES], default: 'other' },
  description: { type: String, trim: true, default: '' },
  date: { type: Date, required: true, index: true },
  origin: { type: String, enum: ['manual', 'statement'], default: 'manual' },
  statement: { type: Schema.Types.ObjectId, ref: 'Statement' },
}, opts));

export const Statement = model('Statement', new Schema({
  user: userRef,
  fileName: String,
  status: { type: String, enum: ['processing', 'review', 'confirmed', 'failed'], default: 'processing' },
  error: String,
  summary: Schema.Types.Mixed,
  extracted: Schema.Types.Mixed, // transactions awaiting user review
}, opts));

// One budget document per user per month ("2026-12").
export const Budget = model('Budget', new Schema({
  user: userRef,
  month: { type: String, required: true },
  total: { type: Number, default: 0 },
  categories: { type: Map, of: Number, default: {} },
}, opts).index({ user: 1, month: 1 }, { unique: true }));

export const Goal = model('Goal', new Schema({
  user: userRef,
  name: { type: String, required: true, trim: true },
  emoji: { type: String, default: '🎯' },
  target: { type: Number, required: true, min: 1 },
  saved: { type: Number, default: 0, min: 0 },
  deadline: Date,
  completedAt: Date,
}, opts));

export const Conversation = model('Conversation', new Schema({
  user: userRef,
  title: { type: String, default: 'New chat' },
  messages: [{
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    mood: String, // Nemo's expression for this reply
    createdAt: { type: Date, default: Date.now },
  }],
  // Exact Claude API message list (incl. tool calls and thinking blocks), kept
  // append-only so follow-up turns replay history unchanged.
  apiHistory: { type: [Schema.Types.Mixed], default: [], select: false },
  // Short-term memory for the offline brain (last topic, month, category).
  context: { type: Schema.Types.Mixed, default: {} },
}, opts));
