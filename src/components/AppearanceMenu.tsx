import { useEffect, useRef, useState } from 'react';
import { THEMES, type ModePref, type ThemeName } from '../lib/theme';

interface Props {
  theme: ThemeName;
  setTheme: (t: ThemeName) => void;
  pref: ModePref;
  setPref: (p: ModePref) => void;
}

const MODES: { id: ModePref; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'light', label: 'Clair' },
  { id: 'dark', label: 'Sombre' },
];

/** Choix du thème (Washi / Sakura) et du mode clair / sombre, mémorisés sur l'appareil. */
export function AppearanceMenu({ theme, setTheme, pref, setPref }: Props) {
  const [open, setOpen] = useState(false);
  const icon = pref === 'auto' ? '◐' : pref === 'light' ? '☀' : '☾';
  const ref = useRef<HTMLDivElement>(null);

  // Ferme le menu au clic en dehors ou avec Échap
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="add-wrap" ref={ref}>
      <button className={'btn-tool' + (open ? ' active' : '')} onClick={() => setOpen(!open)} aria-expanded={open} title="Apparence">
        <span className="kanji">{icon}</span>
      </button>
      {open && (
        <div className="popover appearance" role="dialog" aria-label="Apparence">
            <div className="popover-title">Thème</div>
            <div className="theme-cards">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  className={'theme-card' + (t.id === theme ? ' active' : '')}
                  data-preview={t.id}
                  onClick={() => setTheme(t.id)}
                  aria-pressed={t.id === theme}
                >
                  <span className="theme-swatch" aria-hidden>
                    {t.kanji}
                  </span>
                  <span className="theme-name">{t.name}</span>
                  <span className="theme-desc">{t.description}</span>
                </button>
              ))}
            </div>
            <div className="popover-title">Mode</div>
            <div className="segmented full" role="group" aria-label="Mode">
              {MODES.map((m) => (
                <button key={m.id} className={m.id === pref ? 'active' : ''} onClick={() => setPref(m.id)}>
                  {m.label}
                </button>
              ))}
            </div>
        </div>
      )}
    </div>
  );
}
