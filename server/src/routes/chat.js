import { Router } from 'express';
import { z } from 'zod';
import { Conversation } from '../models/index.js';
import { ah, HttpError, validId } from '../lib/http.js';
import { aiEnabled, aiProvider } from '../lib/statement.js';
import { askClaude, ChatError, historyFromMessages, parseMood, SYSTEM } from '../lib/nemoAI.js';
import { askGemini } from '../lib/gemini.js';
import { askLocal } from '../lib/nemoLocal.js';
import { buildSummary, monthKey } from '../lib/finance.js';

const r = Router();
const contentBody = z.object({ content: z.string().trim().min(1, 'Type a message').max(1000) });

const own = async (id, user, withHistory = false) => {
  validId(id);
  const q = Conversation.findOne({ _id: id, user });
  const doc = await (withHistory ? q.select('+apiHistory') : q);
  if (!doc) throw new HttpError(404, 'Conversation not found');
  return doc;
};

const titleFrom = (text) => {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length > 42 ? `${t.slice(0, 40).trim()}…` : t;
};

/** Runs one turn (AI if configured, offline brain otherwise) and persists it. */
async function converse(convo, userId, content) {
  const now = new Date();
  convo.messages.push({ role: 'user', content, createdAt: now });
  if (convo.title === 'New chat') convo.title = titleFrom(content);

  let reply;
  if (aiProvider() === 'gemini') {
    try {
      const out = await askGemini({ system: SYSTEM, userId, history: convo.messages.slice(0, -1).slice(-20), userText: content, today: now.toISOString().slice(0, 10), month: monthKey() });
      if (out.blocked) reply = { mood: 'worried', text: "Sorry, I can't help with that one. Ask me anything about your money, budget or goals!" };
      else if (out.tooManySteps) throw new HttpError(502, 'That took too many steps. Could you ask in a simpler way?');
      else reply = parseMood(out.text || "Hmm, I'm not sure. Could you rephrase that?");
      convo.context = { ...convo.context, apiSynced: -1 };
    } catch (e) {
      if (e instanceof HttpError) throw e;
      console.error('[chat] Gemini error, answering offline:', e.message);
      const local = await askLocal({ userId, userText: content, context: convo.context });
      reply = { mood: local.mood, text: local.text };
      convo.context = { ...local.context, apiSynced: -1 };
    }
  } else if (aiEnabled()) {
    // Replay the exact stored API history; rebuild from text if it is out of
    // sync (e.g. some turns were answered offline).
    const synced = convo.context?.apiSynced === convo.messages.length - 1;
    const history = synced ? convo.apiHistory : historyFromMessages(convo.messages.slice(0, -1));
    try {
      const out = await askClaude({ userId, history, userText: content, today: now.toISOString().slice(0, 10), month: monthKey() });
      reply = out.reply;
      convo.apiHistory = [...history, ...out.newMessages];
      convo.context = { ...convo.context, apiSynced: convo.messages.length + 1 };
    } catch (e) {
      if (e instanceof ChatError) throw new HttpError(502, e.message);
      console.error('[chat] Claude error, answering offline:', e.message);
      const local = await askLocal({ userId, userText: content, context: convo.context });
      reply = { mood: local.mood, text: local.text };
    }
  } else {
    const local = await askLocal({ userId, userText: content, context: convo.context });
    reply = { mood: local.mood, text: local.text };
    convo.context = { ...local.context, apiSynced: -1 };
  }
  convo.markModified('context');
  convo.messages.push({ role: 'assistant', content: reply.text, mood: reply.mood, createdAt: new Date() });
  await convo.save();
  const msgs = convo.messages;
  return { conversation: publicConvo(convo), userMessage: msgs.at(-2), reply: msgs.at(-1) };
}

const publicConvo = (c) => ({ _id: c._id, title: c.title, createdAt: c.createdAt, updatedAt: c.updatedAt, messages: c.messages });

r.get('/', ah(async (req, res) => {
  const items = await Conversation.find({ user: req.userId }).sort({ updatedAt: -1 }).limit(100).lean();
  res.json({
    items: items.map((c) => ({
      _id: c._id, title: c.title, updatedAt: c.updatedAt, count: c.messages.length,
      preview: c.messages.at(-1)?.content.slice(0, 90) || '',
    })),
  });
}));

// Starter questions tailored to what data the user has.
r.get('/suggestions', ah(async (req, res) => {
  const s = await buildSummary(req.userId, monthKey());
  const out = ['How much have I spent this month?'];
  if (s.breakdown[0]) out.push('What\'s my biggest expense?');
  out.push(s.budget ? 'How is my budget doing?' : 'Help me set a budget');
  out.push('Where can I save money?');
  if (s.goals.length) out.push('How are my goals going?'); else out.push('Can I afford a ₹20,000 phone?');
  out.push('Compare my last few months');
  res.json({ items: out, ai: aiEnabled() });
}));

r.get('/:id', ah(async (req, res) => {
  res.json({ conversation: publicConvo(await own(req.params.id, req.userId)) });
}));

r.post('/', ah(async (req, res) => {
  const body = z.object({ content: z.string().trim().max(1000).optional() }).parse(req.body ?? {});
  const convo = new Conversation({ user: req.userId });
  if (!body.content) { await convo.save(); return res.status(201).json({ conversation: publicConvo(convo) }); }
  res.status(201).json(await converse(convo, req.userId, body.content));
}));

r.post('/:id/messages', ah(async (req, res) => {
  const { content } = contentBody.parse(req.body);
  res.json(await converse(await own(req.params.id, req.userId, true), req.userId, content));
}));

r.patch('/:id', ah(async (req, res) => {
  const { title } = z.object({ title: z.string().trim().min(1).max(60) }).parse(req.body);
  const c = await own(req.params.id, req.userId);
  c.title = title;
  res.json({ conversation: publicConvo(await c.save()) });
}));

r.delete('/:id', ah(async (req, res) => {
  await (await own(req.params.id, req.userId)).deleteOne();
  res.json({ ok: true });
}));

r.delete('/', ah(async (req, res) => {
  const { deletedCount } = await Conversation.deleteMany({ user: req.userId });
  res.json({ ok: true, deleted: deletedCount });
}));

export default r;
