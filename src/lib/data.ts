import { useCallback, useEffect, useState } from 'react';
import { restSelect, supabaseConfigured } from './supabase';
import type { Accommodation, Activity, Category, Profile, Settings, Vote } from '../types';
import { DEMO_DATA } from './demo';

export interface AppData {
  settings: Settings | null;
  categories: Category[];
  activities: Activity[];
  accommodations: Accommodation[];
  votes: Vote[];
  /** nombre de commentaires par activité */
  commentCounts: Map<string, number>;
  profiles: Map<string, Profile>;
}

const EMPTY: AppData = { settings: null, categories: [], activities: [], accommodations: [], votes: [], commentCounts: new Map(), profiles: new Map() };

/** Les tables sociales peuvent ne pas encore exister (migration non lancée) : on ignore l'erreur. */
async function optional<T>(p: Promise<T[]>): Promise<T[]> {
  try {
    return await p;
  } catch {
    return [];
  }
}

export function useAppData(accessToken: string | null) {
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
      const t = accessToken;
      const [s, c, a, h, v, cm, pr] = await Promise.all([
        restSelect<Settings>('settings', 'select=*&id=eq.1', t),
        restSelect<Category>('categories', 'select=*&order=sort_order.asc', t),
        restSelect<Activity>('activities', 'select=*&order=created_at.asc', t),
        restSelect<Accommodation>('accommodations', 'select=*&order=check_in.asc.nullslast', t),
        optional(restSelect<Vote>('activity_votes', 'select=activity_id,user_id,profiles(name,avatar_url)&order=created_at.asc', t)),
        optional(restSelect<{ activity_id: string }>('activity_comments', 'select=activity_id', t)),
        optional(restSelect<Profile & { id: string }>('profiles', 'select=id,name,avatar_url,is_friend&order=name.asc', t)),
      ]);
      const counts = new Map<string, number>();
      cm.forEach((x) => counts.set(x.activity_id, (counts.get(x.activity_id) ?? 0) + 1));
      setError(null);
      setData({ settings: s[0] ?? null, categories: c, activities: a, accommodations: h, votes: v, commentCounts: counts, profiles: new Map(pr.map((p) => [p.id, p])) });
    } catch (e) {
      setError((e as Error).message);
    }
    setLoading(false);
  }, [accessToken]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, loading, error, reload, setData };
}

/** Lance une erreur lisible si Supabase répond une erreur. */
export function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}
