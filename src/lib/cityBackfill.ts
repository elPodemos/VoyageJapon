import { useEffect, useRef, useState } from 'react';
import type { Activity } from '../types';
import { reverseGeocode } from './links';
import { getSupabase } from './supabase';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Admin uniquement : complète la ville des activités qui n'en ont pas
 * (activités créées avant l'ajout de la colonne). 1 requête / seconde,
 * comme le demande Nominatim. Une seule passe par session.
 */
export function useCityBackfill(enabled: boolean, activities: Activity[], onDone: () => void) {
  const started = useRef(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (!enabled || started.current) return;
    // `city === undefined` : colonne absente (migration pas encore lancée) -> on ne fait rien
    const todo = activities.filter((a) => a.city === null);
    if (todo.length === 0) return;
    started.current = true;

    void (async () => {
      const supabase = await getSupabase();
      let updated = 0;
      for (let i = 0; i < todo.length; i++) {
        setProgress({ done: i, total: todo.length });
        const a = todo[i];
        const { city } = await reverseGeocode(a.lat, a.lng);
        if (city) {
          const { error } = await supabase.from('activities').update({ city }).eq('id', a.id);
          if (!error) updated++;
        }
        await sleep(1100);
      }
      setProgress(null);
      if (updated) onDoneRef.current();
    })();
  }, [enabled, activities]);

  return progress;
}
