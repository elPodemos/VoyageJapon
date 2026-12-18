import { useEffect, useRef, useState, type ReactNode } from 'react';

export type Snap = 'peek' | 'half' | 'full';

/**
 * Mobile : panneau qui monte du bas (3 positions, glisser la poignée).
 * Desktop (≥ 900px) : barre latérale fixe.
 */
export function Sheet({ snap, setSnap, isDesktop, children }: { snap: Snap; setSnap: (s: Snap) => void; isDesktop: boolean; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const drag = useRef<{ startY: number; startOffset: number; moved: boolean } | null>(null);
  const [dragOffset, setDragOffset] = useState<number | null>(null);

  const offsets = () => {
    const h = ref.current?.offsetHeight ?? window.innerHeight;
    return { full: 0, half: h - window.innerHeight * 0.5, peek: h - 96 } as Record<Snap, number>;
  };

  useEffect(() => {
    if (isDesktop) setDragOffset(null);
  }, [isDesktop]);

  if (isDesktop) return <aside className="panel desktop">{children}</aside>;

  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { startY: e.clientY, startOffset: offsets()[snap], moved: false };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.startY;
    if (Math.abs(dy) > 4) d.moved = true;
    const o = offsets();
    setDragOffset(Math.max(o.full, Math.min(o.peek, d.startOffset + dy)));
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) {
      // simple tap sur la poignée : on alterne
      setSnap(snap === 'peek' ? 'half' : snap === 'half' ? 'full' : 'peek');
    } else if (dragOffset != null) {
      const o = offsets();
      const nearest = (Object.keys(o) as Snap[]).reduce((best, k) => (Math.abs(o[k] - dragOffset) < Math.abs(o[best] - dragOffset) ? k : best), snap);
      setSnap(nearest);
    }
    setDragOffset(null);
  };

  return (
    <aside
      ref={ref}
      className={`panel sheet snap-${snap}${dragOffset != null ? ' dragging' : ''}`}
      style={dragOffset != null ? { transform: `translateY(${dragOffset}px)` } : undefined}
    >
      <div className="sheet-handle" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
        <span />
      </div>
      <div className="sheet-content">{children}</div>
    </aside>
  );
}

export function useIsDesktop() {
  const q = '(min-width: 900px)';
  const [v, setV] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const fn = (e: MediaQueryListEvent) => setV(e.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);
  return v;
}
