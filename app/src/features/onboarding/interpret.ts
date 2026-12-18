import { formatMoney } from '@/lib/format';
import { capitalize, matchOption, matchOptions, parseAmount, parseKeyedAmounts, parsePeriod, saidNo } from '@/lib/parse';
import { type Answers, type Question, setPath } from './questions';

export type VoiceResult =
  | { ok: true; answers: Answers; say: string }
  | { ok: false; say: string };

/** Applies a spoken answer to the current question. Returns what Nemo should say back. */
export function interpretVoice(q: Question, text: string, a: Answers): VoiceResult {
  const t = text.trim();
  if (!t) return { ok: false, say: "I didn't catch that. Could you say it again?" };

  switch (q.type) {
    case 'text': {
      if (q.optional && saidNo(t)) return { ok: true, answers: setPath(a, q.path, ''), say: 'No problem, skipping that.' };
      // "My name is Priya Verma" -> "Priya Verma"
      const cleaned = t.replace(/^(my name is|i am|i'm|it's|call me|i work as( an?)?|i'm an?|i am an?)\s+/i, '').replace(/[.!]+$/, '');
      return { ok: true, answers: setPath(a, q.path, capitalize(cleaned)), say: `Got it: ${capitalize(cleaned)}.` };
    }
    case 'single': {
      const opt = matchOption(t, q.options!);
      if (!opt) return { ok: false, say: `Hmm, I didn't match that. You can say ${q.options!.slice(0, 3).map((o) => o.label).join(', ')}…` };
      return { ok: true, answers: setPath(a, q.path, opt.value), say: `${opt.label}, got it.` };
    }
    case 'multi': {
      if (saidNo(t)) return { ok: true, answers: setPath(a, q.path, []), say: 'Okay, none of those.' };
      const opts = matchOptions(t, q.options!);
      if (!opts.length) return { ok: false, say: "I couldn't match that to any option. Try again, or tap the ones that fit." };
      return { ok: true, answers: setPath(a, q.path, opts.map((o) => o.value)), say: `Noted: ${opts.map((o) => o.label.toLowerCase()).join(', ')}.` };
    }
    case 'money': {
      const n = saidNo(t) ? 0 : parseAmount(t);
      if (n == null) return { ok: false, say: "I didn't hear an amount. Try something like “fifty thousand”." };
      let next = setPath(a, q.path, n);
      let suffix = '';
      if (q.withPeriod) {
        const period = parsePeriod(t) || 'monthly';
        next = setPath(next, 'income.period', period);
        suffix = period === 'annual' ? ' a year' : ' a month';
      }
      return { ok: true, answers: next, say: `${formatMoney(n)}${suffix}. Got it.` };
    }
    case 'moneyList': {
      const found = parseKeyedAmounts(t, q.items!.map((i) => ({ key: i.key, keywords: i.keywords })));
      const keys = Object.keys(found);
      if (!keys.length) return { ok: false, say: 'Tell me like this: “rent twenty thousand, groceries eight thousand”.' };
      let next = a;
      for (const k of keys) next = setPath(next, `expenses.${k}`, found[k]);
      const labels = keys.map((k) => q.items!.find((i) => i.key === k)!.label.toLowerCase());
      return { ok: true, answers: next, say: `Added ${labels.join(', ')}. Anything else, or say next.` };
    }
  }
}
