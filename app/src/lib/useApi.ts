import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { api } from './api';

/**
 * Fetches `path` and refetches whenever the screen regains focus (e.g. after a
 * modal that edited data closes), so every figure stays in sync.
 */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!path);
  const pathRef = useRef(path);
  useEffect(() => { pathRef.current = path; }, [path]);

  const load = useCallback(async (p: string | null) => {
    if (!p) return;
    try {
      const res = await api<T>(p);
      if (pathRef.current === p) { setData(res); setError(null); }
    } catch (e: any) {
      if (pathRef.current === p) setError(e.message);
    } finally {
      if (pathRef.current === p) setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(path); }, [load, path]));

  const refresh = useCallback(() => load(pathRef.current), [load]);
  return { data, error, loading: loading && !data, refresh };
}
