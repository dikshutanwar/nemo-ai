import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { type Answers, type SectionKey, SECTIONS } from './questions';

export type Mode = 'manual' | 'voice';

type Profile = {
  personal?: Answers['personal'];
  plannedExpenses?: Record<string, number>;
  savings?: Answers['savings'];
  goals?: string[];
  challenges?: string[];
  incomeSources?: { label: string; source: string; amount: number; frequency: string; isPrimary: boolean }[];
  income?: { payFrequency?: string };
  onboarding?: { answers?: Answers; completedSections?: string[]; mode?: Mode; completed?: boolean };
};

type Ctx = {
  loading: boolean;
  error: string | null;
  answers: Answers;
  completed: string[];
  mode: Mode;
  setMode: (m: Mode) => void;
  setAnswers: (fn: (a: Answers) => Answers) => void;
  saveSection: (key: SectionKey) => Promise<void>;
  reload: () => Promise<void>;
  finish: () => Promise<void>;
};

const OnboardingContext = createContext<Ctx | null>(null);

/** Builds answers from what the server knows, so statement data pre-fills the questions. */
function hydrate(p: Profile, fallbackName: string): Answers {
  const a: Answers = structuredClone(p.onboarding?.answers || {});
  a.personal = { name: fallbackName, ...p.personal, ...a.personal };
  const planned = p.plannedExpenses || {};
  // Statement-derived amounts fill gaps; anything the user typed (even 0) wins.
  a.expenses = { ...planned, ...a.expenses };
  if (a.income?.amount == null && p.incomeSources?.length) {
    const primary = p.incomeSources.find((s) => s.isPrimary) || p.incomeSources[0];
    const extra = p.incomeSources.filter((s) => s !== primary).reduce((sum, s) => sum + s.amount, 0);
    a.income = {
      ...a.income,
      amount: primary.amount,
      period: primary.frequency === 'annual' ? 'annual' : 'monthly',
      primarySource: primary.source,
      ...(extra > 0 ? { additional: [...new Set(p.incomeSources.filter((s) => s !== primary).map((s) => s.source))], additionalAmount: extra } : {}),
    };
  }
  return a;
}

/** Converts one section's answers into the server profile shape. */
function sectionPatch(key: SectionKey, a: Answers) {
  switch (key) {
    case 'personal':
      return { personal: a.personal };
    case 'income': {
      const i = a.income || {};
      const sources = [];
      if (i.amount) {
        sources.push({
          label: 'Main income', source: i.primarySource || 'salary', amount: i.amount,
          frequency: i.period === 'annual' ? 'annual' : 'monthly', isPrimary: true,
        });
      }
      if (i.additional?.length && i.additionalAmount) {
        sources.push({ label: 'Side income', source: i.additional[0], amount: i.additionalAmount, frequency: 'monthly', isPrimary: false });
      }
      return { income: { ...(i.payFrequency ? { payFrequency: i.payFrequency } : {}), sources } };
    }
    case 'expenses':
      return { plannedExpenses: a.expenses || {} };
    case 'savings':
      return { savings: a.savings || {} };
    case 'goals':
      return { goals: a.goals?.goals || [], challenges: a.goals?.challenges || [] };
  }
}

export function OnboardingProvider({ children, userName }: { children: React.ReactNode; userName: string }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswersState] = useState<Answers>({});
  const [completed, setCompleted] = useState<string[]>([]);
  const [mode, setMode] = useState<Mode>('manual');

  const apply = useCallback((profile: Profile) => {
    setError(null);
    setAnswersState(hydrate(profile, userName));
    setCompleted(profile.onboarding?.completedSections || []);
    if (profile.onboarding?.mode) setMode(profile.onboarding.mode);
  }, [userName]);

  const reload = useCallback(async () => {
    try {
      apply((await api<{ profile: Profile }>('/profile')).profile);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [apply]);

  useEffect(() => {
    let alive = true;
    api<{ profile: Profile }>('/profile')
      .then(({ profile }) => { if (alive) apply(profile); })
      .catch((e) => { if (alive) setError(e.message); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [apply]);

  const setAnswers = useCallback((fn: (a: Answers) => Answers) => setAnswersState((a) => fn(a)), []);

  const saveSection = useCallback(async (key: SectionKey) => {
    const done = [...new Set([...completed, key])];
    await api('/profile', {
      method: 'PATCH',
      body: { ...sectionPatch(key, answers), onboarding: { answers, completedSections: done, mode } },
    });
    setCompleted(done);
  }, [answers, completed, mode]);

  const finish = useCallback(async () => {
    await api('/profile', { method: 'PATCH', body: { onboarding: { answers, completed: true, mode } } });
  }, [answers, mode]);

  const value = useMemo(() => ({ loading, error, answers, completed, mode, setMode, setAnswers, saveSection, reload, finish }),
    [loading, error, answers, completed, mode, setAnswers, saveSection, reload, finish]);

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding() {
  const ctx = useContext(OnboardingContext);
  if (!ctx) throw new Error('useOnboarding must be inside OnboardingProvider');
  return ctx;
}

export const requiredDone = (completed: string[]) =>
  SECTIONS.filter((s) => s.required).every((s) => completed.includes(s.key));
