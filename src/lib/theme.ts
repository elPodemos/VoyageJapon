import { useEffect, useState } from 'react';

export type ModePref = 'auto' | 'light' | 'dark';
export type ThemeName = 'washi' | 'sakura';

export const THEMES: { id: ThemeName; name: string; kanji: string; description: string }[] = [
  { id: 'washi', name: 'Washi', kanji: '和紙', description: 'Papier, encre et vermillon' },
  { id: 'sakura', name: 'Sakura', kanji: '桜', description: 'Rose poudré, doux et pastel' },
];

const MODE_KEY = 'vj-mode';
const THEME_KEY = 'vj-theme';

const THEME_COLOR: Record<ThemeName, Record<'light' | 'dark', string>> = {
  washi: { light: '#f4ecdd', dark: '#1b1815' },
  sakura: { light: '#fbf6f4', dark: '#1f1a1d' },
};

export function useTheme() {
  const [pref, setPref] = useState<ModePref>(() => (localStorage.getItem(MODE_KEY) as ModePref) || 'auto');
  const [theme, setTheme] = useState<ThemeName>(() => (localStorage.getItem(THEME_KEY) === 'sakura' ? 'sakura' : 'washi'));
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const fn = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);

  const mode: 'light' | 'dark' = pref === 'auto' ? (systemDark ? 'dark' : 'light') : pref;

  // Appliqué pendant le rendu : la carte lit ces attributs dès sa création.
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.mode = mode;

  useEffect(() => {
    localStorage.setItem(MODE_KEY, pref);
    localStorage.setItem(THEME_KEY, theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme][mode]);
  }, [mode, pref, theme]);

  return { mode, pref, setPref, theme, setTheme };
}
