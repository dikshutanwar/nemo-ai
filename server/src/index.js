import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { connectDb } from './db.js';
import { errorHandler, requireAuth } from './lib/http.js';
import authRoutes from './routes/auth.js';
import profileRoutes from './routes/profile.js';
import financeRoutes from './routes/finance.js';
import statementRoutes from './routes/statements.js';
import chatRoutes from './routes/chat.js';
import { aiEnabled, AI_MODEL } from './lib/statement.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

app.get('/health', (_req, res) => res.json({ ok: true, service: 'nemo-api', ai: aiEnabled() ? AI_MODEL : null }));
app.use('/auth', authRoutes);
app.use('/profile', requireAuth, profileRoutes);
app.use('/finance', requireAuth, financeRoutes);
app.use('/statements', requireAuth, statementRoutes);
app.use('/chat', requireAuth, chatRoutes);

app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));
app.use(errorHandler);

const port = Number(process.env.PORT) || 4000;
await connectDb();
app.listen(port, '0.0.0.0', () => console.log(`[api] listening on http://localhost:${port}`));
