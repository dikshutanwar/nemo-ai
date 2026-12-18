import { TOOLS, runTool } from './chatTools.js';

// Google Gemini (free tier) as an alternative AI provider, used when
// GEMINI_API_KEY is set and no Anthropic key is. Plain REST, no SDK.

export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const MAX_TOOL_ROUNDS = 6;

export class GeminiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || 'gemini-flash-latest';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Calls Gemini; on overload or timeout retries once, then tries the fallback model. */
export async function generate(body, opts = {}) {
  const attempts = [GEMINI_MODEL, GEMINI_MODEL, FALLBACK_MODEL];
  for (let i = 0; ; i++) {
    try {
      return await generateOnce(attempts[i], body, opts);
    } catch (e) {
      const retryable = e.status === 429 || e.status >= 500 || e.name === 'TimeoutError';
      if (!retryable || i === attempts.length - 1) throw e;
      if (i === 0) await sleep(1200);
    }
  }
}

async function generateOnce(model, body, { timeoutMs = 25000 } = {}) {
  const res = await fetch(`${BASE}/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new GeminiError(data?.error?.message || `Gemini HTTP ${res.status}`, res.status);
  return data;
}

const functionDeclarations = TOOLS.map((t) => ({ name: t.name, description: t.description, parameters: t.input_schema }));

const textOf = (parts = []) => parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('').trim();

/**
 * One conversational turn with Gemini. `history` is the plain stored chat
 * ({role, content, mood}); tool calls live only inside this turn.
 * Returns the raw reply text (with its mood tag) or { blocked: true }.
 */
export async function askGemini({ system, userId, history, userText, today, month }) {
  const contents = history.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.role === 'assistant' ? `<mood>${m.mood || 'happy'}</mood>${m.content}` : m.content }],
  }));
  contents.push({ role: 'user', parts: [{ text: `[Today is ${today}; current month ${month}]\n${userText}` }] });

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const data = await generate({
      systemInstruction: { parts: [{ text: system }] },
      contents,
      tools: [{ functionDeclarations }],
      generationConfig: { maxOutputTokens: 4096 },
    });
    if (data.promptFeedback?.blockReason) return { blocked: true };
    const cand = data.candidates?.[0];
    if (!cand) throw new GeminiError('Empty Gemini response');
    if (['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII'].includes(cand.finishReason)) return { blocked: true };

    const parts = cand.content?.parts || [];
    const calls = parts.filter((p) => p.functionCall);
    if (!calls.length) return { text: textOf(parts) };

    // Echo the model turn verbatim (keeps thought signatures), then answer each call.
    contents.push(cand.content);
    const responses = [];
    for (const { functionCall: fc } of calls) {
      let out;
      try { out = await runTool(userId, fc.name, fc.args); } catch (e) { out = { error: e.message }; }
      responses.push({ functionResponse: { name: fc.name, ...(fc.id ? { id: fc.id } : {}), response: { result: out } } });
    }
    contents.push({ role: 'user', parts: responses });
  }
  return { tooManySteps: true };
}

/** Bank-statement PDF -> JSON matching `schema`, via Gemini's native PDF reading. */
export async function extractWithGemini(buffer, instructions, schema) {
  const data = await generate({
    contents: [{
      role: 'user',
      parts: [
        { inlineData: { mimeType: 'application/pdf', data: buffer.toString('base64') } },
        { text: instructions },
      ],
    }],
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema, maxOutputTokens: 65536 },
  }, { timeoutMs: 180000 });
  const cand = data.candidates?.[0];
  if (!cand || cand.finishReason === 'MAX_TOKENS') throw new GeminiError(cand ? 'too long' : 'Empty Gemini response');
  return JSON.parse(textOf(cand.content?.parts));
}
