import { useCallback, useEffect, useState } from 'react';
import { restSelect, supabaseConfigured } from './supabase';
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
    try {
      const [s, c, a, h] = await Promise.all([
        restSelect<Settings>('settings', 'select=*&id=eq.1'),
        restSelect<Category>('categories', 'select=*&order=sort_order.asc'),
        restSelect<Activity>('activities', 'select=*&order=created_at.asc'),
        restSelect<Accommodation>('accommodations', 'select=*&order=check_in.asc.nullslast'),
      ]);
      setError(null);
      setData({ settings: s[0] ?? null, categories: c, activities: a, accommodations: h });
    } catch (e) {
      setError((e as Error).message);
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
