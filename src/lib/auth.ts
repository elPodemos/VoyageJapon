import { useEffect, useState } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { getSupabase, hasStoredSession, supabaseConfigured } from './supabase';

export function useAuth() {
  const [client, setClient] = useState<SupabaseClient | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  // On ne charge la librairie Supabase que si une session existe ou si on revient de Google
  useEffect(() => {
    if (!supabaseConfigured) return;
    const returningFromOAuth = new URL(window.location.href).searchParams.has('code');
    if (hasStoredSession() || returningFromOAuth) void getSupabase().then(setClient);
  }, []);

  useEffect(() => {
    if (!client) return;
    client.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = client.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [client]);

  useEffect(() => {
    if (!client || !session) {
      setIsAdmin(false);
      return;
    }
    client.rpc('is_admin').then(({ data }) => setIsAdmin(data === true));
    // Nettoie l'URL après le retour OAuth (?code=...)
    const url = new URL(window.location.href);
    if (url.searchParams.has('code')) {
      url.searchParams.delete('code');
      window.history.replaceState(null, '', url.toString());
    }
  }, [client, session]);

  const signIn = async () => {
    const c = await getSupabase();
    await c.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + window.location.pathname },
    });
  };
  const signOut = async () => {
    const c = await getSupabase();
    await c.auth.signOut();
  };

  // Aperçu de l'interface admin en local uniquement (npm run dev, URL ?demoadmin)
  const demoAdmin = import.meta.env.DEV && new URLSearchParams(window.location.search).has('demoadmin');

  const demoSession = demoAdmin
    ? ({ user: { email: 'demo@exemple.fr', user_metadata: { full_name: 'Démo Admin' } } } as unknown as Session)
    : null;

  return { session: session ?? demoSession, isAdmin: isAdmin || demoAdmin, signIn, signOut };
}
