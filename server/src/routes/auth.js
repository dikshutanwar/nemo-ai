import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { Conversation, Goal, IncomeSource, Profile, Statement, Transaction, Budget, User } from '../models/index.js';
import { ah, HttpError, requireAuth, signToken } from '../lib/http.js';

const r = Router();

const credentials = z.object({
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const publicUser = (u, profile) => ({
  id: u._id, email: u.email, name: u.name,
  onboardingCompleted: !!profile?.onboarding?.completed,
});

r.post('/signup', ah(async (req, res) => {
  const { email, password } = credentials.parse(req.body);
  const name = z.string().trim().max(60).optional().parse(req.body.name) || '';
  if (await User.exists({ email: email.toLowerCase() })) throw new HttpError(409, 'An account with this email already exists');
  const user = await User.create({ email, name, passwordHash: await bcrypt.hash(password, 10) });
  const profile = await Profile.create({ user: user._id, personal: { name } });
  res.status(201).json({ token: signToken(user._id), user: publicUser(user, profile) });
}));

r.post('/login', ah(async (req, res) => {
  const { email, password } = credentials.parse(req.body);
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'Email or password is incorrect');
  }
  const profile = await Profile.findOne({ user: user._id }).lean();
  res.json({ token: signToken(user._id), user: publicUser(user, profile) });
}));

r.get('/me', requireAuth, ah(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) throw new HttpError(401, 'Account not found');
  const profile = await Profile.findOne({ user: user._id }).lean();
  res.json({ user: publicUser(user, profile) });
}));

r.patch('/me', requireAuth, ah(async (req, res) => {
  const body = z.object({
    name: z.string().trim().max(60).optional(),
    currentPassword: z.string().optional(),
    newPassword: z.string().min(6).optional(),
  }).parse(req.body);
  const user = await User.findById(req.userId);
  if (body.name !== undefined) user.name = body.name;
  if (body.newPassword) {
    if (!body.currentPassword || !(await bcrypt.compare(body.currentPassword, user.passwordHash))) {
      throw new HttpError(400, 'Current password is incorrect');
    }
    user.passwordHash = await bcrypt.hash(body.newPassword, 10);
  }
  await user.save();
  res.json({ user: publicUser(user, await Profile.findOne({ user: user._id }).lean()) });
}));

// Permanently deletes the account and all of its data.
r.delete('/me', requireAuth, ah(async (req, res) => {
  const user = req.userId;
  await Promise.all([Profile, IncomeSource, Transaction, Statement, Budget, Goal, Conversation].map((M) => M.deleteMany({ user })));
  await User.deleteOne({ _id: user });
  res.json({ ok: true });
}));

export default r;
