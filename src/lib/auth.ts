import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, supabaseConfigured } from './supabase';

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!supabaseConfigured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) {
      setIsAdmin(false);
      return;
    }
    supabase.rpc('is_admin').then(({ data }) => setIsAdmin(data === true));
    // Nettoie l'URL après le retour OAuth (?code=...)
    const url = new URL(window.location.href);
    if (url.searchParams.has('code')) {
      url.searchParams.delete('code');
      window.history.replaceState(null, '', url.toString());
    }
  }, [session]);

  const signIn = () =>
    supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + window.location.pathname },
    });
  const signOut = () => supabase.auth.signOut();

  // Aperçu de l'interface admin en local uniquement (npm run dev, URL ?demoadmin)
  const demoAdmin = import.meta.env.DEV && new URLSearchParams(window.location.search).has('demoadmin');

  return { session, isAdmin: isAdmin || demoAdmin, signIn, signOut };
}

/** Le bouton de connexion n'apparaît que via l'URL .../#admin */
export function wantsAdminLogin() {
  return window.location.hash === '#admin';
}
