import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { ZodError } from 'zod';

if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET is required in production');
export const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me';

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// Wrap async route handlers so thrown errors reach the error middleware.
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, JWT_SECRET, { expiresIn: '30d' });
}

export function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Please log in to continue'));
  try {
    req.userId = jwt.verify(token, JWT_SECRET).sub;
    next();
  } catch {
    next(new HttpError(401, 'Your session has expired, please log in again'));
  }
}

export function validId(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Not found');
  return id;
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    return res.status(400).json({ error: `${issue.path.join('.') || 'input'}: ${issue.message}` });
  }
  if (err?.code === 11000) return res.status(409).json({ error: 'That already exists' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong on our side' : err.message });
}
