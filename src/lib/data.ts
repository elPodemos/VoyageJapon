import { useCallback, useEffect, useState } from 'react';
import { supabase, supabaseConfigured } from './supabase';
import type { Accommodation, Activity, Category, Settings } from '../types';
import { DEMO_DATA } from './demo';

export interface AppData {
  settings: Settings | null;
  categories: Category[];
  activities: Activity[];
  accommodations: Accommodation[];
}

const EMPTY: AppData = { settings: null, categories: [], activities: [], accommodations: [] };

export function useAppData() {
  const [data, setData] = useState<AppData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!supabaseConfigured) {
      setData(DEMO_DATA);
      setError('Mode démo : Supabase n’est pas encore configuré (voir README).');
      setLoading(false);
      return;
    }
    const [s, c, a, h] = await Promise.all([
      supabase.from('settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('categories').select('*').order('sort_order'),
      supabase.from('activities').select('*').order('created_at'),
      supabase.from('accommodations').select('*').order('check_in', { nullsFirst: false }),
    ]);
    const err = s.error ?? c.error ?? a.error ?? h.error;
    if (err) setError(err.message);
    else {
      setError(null);
      setData({
        settings: s.data as Settings | null,
        categories: (c.data ?? []) as Category[],
        activities: (a.data ?? []) as Activity[],
        accommodations: (h.data ?? []) as Accommodation[],
      });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, loading, error, reload };
}

/** Lance une erreur lisible si Supabase répond une erreur. */
export function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}
