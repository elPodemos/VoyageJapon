import { useEffect, useRef, useState } from 'react';
import { maplibregl } from '../lib/maplibre';
import { type Map as MLMap, type Marker } from 'maplibre-gl';
import type { Place } from '../types';
import { isUrl, placeFromGoogleMaps, searchAddress, type SearchResult } from '../lib/links';
import { applyMapTheme, MAP_STYLE_URL } from '../lib/mapStyle';

interface Props {
  value: Place | null;
  onChange: (p: Place) => void;
  onNameSuggestion?: (name: string) => void;
  mode: 'light' | 'dark';
}

export function LocationPicker({ value, onChange, onNameSuggestion, mode }: Props) {
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<SearchResult[]>([]);

  async function search() {
    const q = query.trim();
    if (!q) return;
    setBusy(true);
    setError(null);
    setResults([]);
    try {
      const res = isUrl(q) ? await placeFromGoogleMaps(q) : await searchAddress(q);
      if (res.length === 0) setError('Aucun résultat. Essaie une autre formulation ou un lien Google Maps.');
      else if (res.length === 1) pick(res[0]);
      else setResults(res);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function pick(r: SearchResult) {
    onChange({ lat: r.lat, lng: r.lng, address: r.address, google_maps_url: r.google_maps_url });
    if (r.suggestedName) onNameSuggestion?.(r.suggestedName);
    setResults([]);
    setQuery('');
  }

  return (
    <div className="location-picker">
      <div className="row gap-s">
        <input
          type="text"
          inputMode="search"
          placeholder="Adresse, nom du lieu ou lien Google Maps"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void search();
            }
          }}
        />
        <button type="button" className="btn-secondary" onClick={search} disabled={busy || !query.trim()}>
          {busy ? '…' : 'Chercher'}
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      {results.length > 0 && (
        <ul className="results">
          {results.map((r, i) => (
            <li key={i}>
              <button type="button" onClick={() => pick(r)}>
                {r.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      {value && (
        <>
          <MiniMap value={value} onMove={(lat, lng) => onChange({ ...value, lat, lng })} mode={mode} />
          <p className="hint">
            {value.address ?? `${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}`}
            <br />
            <span className="muted">Tu peux déplacer le pin pour ajuster la position.</span>
          </p>
        </>
      )}
    </div>
  );
}

function MiniMap({ value, onMove, mode }: { value: Place; onMove: (lat: number, lng: number) => void; mode: 'light' | 'dark' }) {
  const ref = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  useEffect(() => {
    const m = new maplibregl.Map({
      container: ref.current!,
      style: MAP_STYLE_URL,
      center: [value.lng, value.lat],
      zoom: 15,
      attributionControl: false,
      dragRotate: false,
    });
    m.on('load', () => applyMapTheme(m, mode));
    const mk = new maplibregl.Marker({ draggable: true, color: '#c8402f' }).setLngLat([value.lng, value.lat]).addTo(m);
    mk.on('dragend', () => {
      const p = mk.getLngLat();
      onMoveRef.current(p.lat, p.lng);
    });
    map.current = m;
    marker.current = mk;
    return () => m.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const cur = marker.current?.getLngLat();
    if (!cur || Math.abs(cur.lat - value.lat) > 1e-7 || Math.abs(cur.lng - value.lng) > 1e-7) {
      marker.current?.setLngLat([value.lng, value.lat]);
      map.current?.easeTo({ center: [value.lng, value.lat] });
    }
  }, [value.lat, value.lng]);

  return <div ref={ref} className="mini-map" />;
}
