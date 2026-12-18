import type { SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '';
export const SUPABASE_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '';

export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

/**
 * Le client Supabase complet (connexion, écriture…) n'est chargé qu'à la demande :
 * les visiteurs lisent les données avec un simple fetch (voir restSelect) et ne
 * téléchargent jamais la librairie.
 */
let client: Promise<SupabaseClient> | null = null;
export function getSupabase(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true },
    }),
  );
  return client;
}

/** Une session admin a-t-elle été enregistrée sur cet appareil ? */
export function hasStoredSession() {
  try {
    return Object.keys(localStorage).some((k) => k.startsWith('sb-') && k.endsWith('-auth-token'));
  } catch {
    return false;
  }
}

/** Lecture publique via l'API REST de Supabase (PostgREST), sans la librairie. */
export async function restSelect<T>(table: string, query: string, accessToken?: string | null): Promise<T[]> {
  const headers: Record<string, string> = { apikey: SUPABASE_KEY, Accept: 'application/json' };
  // Connecté : on lit avec son identité (l'admin voit les suggestions, chacun voit les siennes)
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, { headers });
  if (!res.ok) {
    let message = `Erreur ${res.status}`;
    try {
      message = (await res.json()).message ?? message;
    } catch {
      /* corps non JSON */
    }
    throw new Error(message);
  }
  return res.json();
}
