import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setAuthToken, setUnauthorizedHandler } from './api';
import { tokenStore } from './storage';

export type User = { id: string; email: string; name: string; onboardingCompleted: boolean };

type AuthState = {
  ready: boolean;          // finished restoring the saved session
  user: User | null;
  signIn: (email: string, password: string) => Promise<User>;
  signUp: (name: string, email: string, password: string) => Promise<User>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (u: User) => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  const signOut = useCallback(async () => {
    setAuthToken(null);
    setUser(null);
    await tokenStore.clear();
  }, []);

  // Restore session on launch.
  useEffect(() => {
    setUnauthorizedHandler(() => { signOut(); });
    (async () => {
      try {
        const token = await tokenStore.get();
        if (token) {
          setAuthToken(token);
          const { user } = await api<{ user: User }>('/auth/me');
          setUser(user);
        }
      } catch {
        // Expired token or offline: start logged out.
        setAuthToken(null);
      } finally {
        setReady(true);
      }
    })();
  }, [signOut]);

  const start = useCallback(async (res: { token: string; user: User }) => {
    setAuthToken(res.token);
    await tokenStore.set(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const value = useMemo<AuthState>(() => ({
    ready,
    user,
    signIn: async (email, password) => start(await api('/auth/login', { body: { email, password } })),
    signUp: async (name, email, password) => start(await api('/auth/signup', { body: { name, email, password } })),
    signOut,
    refresh: async () => setUser((await api<{ user: User }>('/auth/me')).user),
    setUser,
  }), [ready, user, start, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
