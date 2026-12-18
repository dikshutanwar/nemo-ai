// Turns spoken answers ("about eighty thousand", "1.5 lakh a year", "rent 20k
// and groceries 8000") into structured values. Pure functions, no network.

const UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90, a: 1, an: 1,
};
const SCALES: Record<string, number> = {
  hundred: 100, thousand: 1e3, k: 1e3, grand: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5,
  lpa: 1e5, million: 1e6, crore: 1e7, crores: 1e7, cr: 1e7, hazaar: 1e3, hazar: 1e3,
};

/** Normalises "80k", "1.5 lakh", "eighty thousand", "₹80,000" to plain numbers. */
export function parseAmount(input: string): number | null {
  const text = input.toLowerCase().replace(/[₹$,]/g, '').replace(/rs\.?|rupees?|inr/g, ' ').replace(/(\d)\s*k\b/g, '$1 k');
  const tokens = text.match(/\d+(?:\.\d+)?|[a-z]+/g) || [];
  let total = 0;
  let current = 0;
  let seen = false;
  for (const tok of tokens) {
    if (/^\d/.test(tok)) { current += parseFloat(tok); seen = true; continue; }
    if (tok in UNITS && !(tok === 'a' || tok === 'an') ) { current += UNITS[tok]; seen = true; continue; }
    if ((tok === 'a' || tok === 'an') && !seen) { continue; }
    if (tok in SCALES) {
      const s = SCALES[tok];
      if (!seen) { current = 1; seen = true; }
      if (s === 100) current *= 100;
      else { total += current * s; current = 0; }
      continue;
    }
    if (tok === 'and' || tok === 'point') continue;
    // A new non-number word after a complete number ends the amount.
    if (seen && (total > 0 || current > 0) && !['about', 'around', 'roughly', 'nearly', 'per', 'a', 'month', 'monthly'].includes(tok)) break;
  }
  const value = total + current;
  return seen && value > 0 ? Math.round(value * 100) / 100 : seen && value === 0 ? 0 : null;
}

/** Detects "per year / annually / yearly" vs monthly. */
export function parsePeriod(input: string): 'monthly' | 'annual' | null {
  if (/\b(year|yearly|annual|annually|per annum|pa|lpa|ctc)\b/i.test(input)) return 'annual';
  if (/\b(month|monthly|per month|pm)\b/i.test(input)) return 'monthly';
  return null;
}

const NO_WORDS = /\b(no|none|nothing|nil|zero|don'?t have|do not have|not really|skip)\b/i;
export const saidNo = (input: string) => NO_WORDS.test(input);

export type Option = { value: string; label: string; keywords?: string[] };

/** Best option for a spoken answer, matched on label words and keywords. */
export function matchOption(input: string, options: Option[]): Option | null {
  const text = ` ${input.toLowerCase()} `;
  let best: { opt: Option; score: number } | null = null;
  for (const opt of options) {
    const words = [...opt.label.toLowerCase().split(/[^a-z0-9+]+/).filter((w) => w.length > 2), ...(opt.keywords || [])];
    let score = 0;
    for (const w of words) if (text.includes(w.toLowerCase())) score += w.length;
    // Age ranges: a spoken age like "27" falls inside "25-34".
    const range = opt.value.match(/^(\d+)-(\d+)$/) || opt.value.match(/^(\d+)\+$/);
    const age = text.match(/\b(\d{2})\b/);
    if (range && age) {
      const n = +age[1];
      if (n >= +range[1] && (range[2] ? n <= +range[2] : true)) score += 10;
    }
    if (score > 0 && (!best || score > best.score)) best = { opt, score };
  }
  return best?.opt ?? null;
}

export function matchOptions(input: string, options: Option[]): Option[] {
  return options.filter((o) => matchOption(input, [o]));
}

/** "rent 20000, groceries eight thousand and netflix 649" -> { housing: 20000, ... } */
export function parseKeyedAmounts(input: string, keys: { key: string; keywords: string[] }[]) {
  const text = input.toLowerCase();
  const hits: { key: string; index: number }[] = [];
  for (const k of keys) {
    for (const w of k.keywords) {
      const i = text.indexOf(w);
      if (i >= 0) { hits.push({ key: k.key, index: i }); break; }
    }
  }
  hits.sort((a, b) => a.index - b.index);
  const out: Record<string, number> = {};
  hits.forEach((h, i) => {
    const segment = text.slice(h.index, hits[i + 1]?.index ?? text.length);
    const n = parseAmount(segment);
    if (n != null) out[h.key] = n;
  });
  return out;
}

export const capitalize = (s: string) => s.trim().replace(/\b\w/g, (c) => c.toUpperCase());
