import { useRef, useState } from 'react';
import type { TikTokLink } from '../types';
import { tiktokEmbedUrl } from '../lib/links';

export function TikTokCarousel({ items }: { items: TikTokLink[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  if (items.length === 0) return null;

  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    const idx = Math.max(0, Math.min(items.length - 1, i));
    el.scrollTo({ left: idx * el.clientWidth, behavior: 'smooth' });
  };

  return (
    <section className="tiktoks">
      <div className="section-title">
        <span>動画 · Vidéos</span>
        {items.length > 1 && (
          <span className="muted">
            {current + 1} / {items.length}
          </span>
        )}
      </div>
      <div
        className="carousel"
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setCurrent(Math.round(el.scrollLeft / el.clientWidth));
        }}
      >
        {items.map((t, i) => (
          <div className="slide" key={t.videoId + i}>
            {Math.abs(i - current) <= 1 ? (
              <iframe
                src={tiktokEmbedUrl(t.videoId)}
                title={`TikTok ${i + 1}`}
                allow="encrypted-media; fullscreen; picture-in-picture"
                allowFullScreen
                loading="lazy"
              />
            ) : (
              <div className="slide-placeholder" />
            )}
            <a className="slide-link" href={t.url} target="_blank" rel="noreferrer">
              Ouvrir dans TikTok ↗
            </a>
          </div>
        ))}
      </div>
      {items.length > 1 && (
        <div className="carousel-nav">
          <button className="btn-icon" onClick={() => go(current - 1)} disabled={current === 0} aria-label="Précédente">
            ‹
          </button>
          <div className="dots">
            {items.map((_, i) => (
              <button key={i} className={'dot' + (i === current ? ' active' : '')} onClick={() => go(i)} aria-label={`Vidéo ${i + 1}`} />
            ))}
          </div>
          <button className="btn-icon" onClick={() => go(current + 1)} disabled={current === items.length - 1} aria-label="Suivante">
            ›
          </button>
        </div>
      )}
    </section>
  );
}
