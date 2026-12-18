import { useEffect, useState } from 'react';

export type ModePref = 'auto' | 'light' | 'dark';
export type ThemeName = 'washi';

const KEY = 'vj-mode';

export function useTheme() {
  const [pref, setPref] = useState<ModePref>(() => (localStorage.getItem(KEY) as ModePref) || 'auto');
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const fn = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);

  const mode: 'light' | 'dark' = pref === 'auto' ? (systemDark ? 'dark' : 'light') : pref;
  const theme: ThemeName = 'washi';

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.mode = mode;
    localStorage.setItem(KEY, pref);
    const meta = document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute('content', mode === 'dark' ? '#1b1815' : '#f4ecdd');
  }, [mode, pref, theme]);

  const cycle = () => setPref((p) => (p === 'auto' ? 'light' : p === 'light' ? 'dark' : 'auto'));
  return { mode, pref, cycle, theme };
}
