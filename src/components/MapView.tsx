import { useEffect, useRef } from 'react';
import { maplibregl } from '../lib/maplibre';
import { type Map as MLMap, type Marker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import Supercluster, { type ClusterProperties } from 'supercluster';
import { priorityOf, type Accommodation, type Activity, type Category } from '../types';
import { applyMapTheme, JAPAN_BOUNDS, MAP_STYLE_URL } from '../lib/mapStyle';
import type { ThemeName } from '../lib/theme';

export type Selection = { type: 'activity' | 'hotel'; id: string } | null;
export type Bounds = [number, number, number, number]; // w, s, e, n

export interface FocusRequest {
  lat: number;
  lng: number;
  key: number;
}

interface Props {
  /** activités affichées (filtrées) */
  activities: Activity[];
  /** toutes les activités, pour le tracé */
  routeActivities: Activity[];
  categories: Map<string, Category>;
  accommodations: Accommodation[];
  routeIds: string[];
  showRoute: boolean;
  selected: Selection;
  mode: 'light' | 'dark';
  theme: ThemeName;
  /** Espace occupé par le panneau (px), pour centrer correctement */
  inset: { left: number; bottom: number };
  focus: FocusRequest | null;
  onSelect: (sel: Selection) => void;
  onBoundsChange: (b: Bounds) => void;
}

type PointProps = { id: string };

export function MapView(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const loaded = useRef(false);
  const markers = useRef(new Map<string, { marker: Marker; sig: string }>());
  const hotelMarkers = useRef<Marker[]>([]);
  const index = useRef<Supercluster<PointProps> | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const fittedOnce = useRef(false);

  // ---------- Création de la carte ----------
  useEffect(() => {
    const map = new maplibregl.Map({
      container: container.current!,
      style: MAP_STYLE_URL,
      bounds: JAPAN_BOUNDS,
      fitBoundsOptions: { padding: 20 },
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    mapRef.current = map;

    map.on('load', () => {
      loaded.current = true;
      map.addSource('route', { type: 'geojson', data: emptyLine() });
      map.addLayer({
        id: 'route-casing',
        type: 'line',
        source: 'route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#f6efe1', 'line-width': 6, 'line-opacity': 0.8 },
      });
      map.addLayer({
        id: 'route',
        type: 'line',
        source: 'route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#c8402f', 'line-width': 3, 'line-dasharray': [2, 1.5] },
      });
      applyMapTheme(map);
      updateRoute();
      renderMarkers();
      emitBounds();
    });
    map.on('click', () => latest.current.onSelect(null));
    map.on('moveend', () => {
      renderMarkers();
      emitBounds();
    });

    return () => {
      map.remove();
      mapRef.current = null;
      loaded.current = false;
      markers.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function emitBounds() {
    const b = mapRef.current?.getBounds();
    if (b) latest.current.onBoundsChange([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
  }

  // ---------- Thème clair / sombre ----------
  useEffect(() => {
    const map = mapRef.current;
    if (map && loaded.current) applyMapTheme(map);
  }, [props.mode, props.theme]);

  // ---------- Index de regroupement ----------
  useEffect(() => {
    const sc = new Supercluster<PointProps>({ radius: 56, maxZoom: 15 });
    sc.load(
      props.activities.map((a) => ({
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [a.lng, a.lat] },
        properties: { id: a.id },
      })),
    );
    index.current = sc;
    renderMarkers();

    // Premier chargement : cadrer sur les activités
    const map = mapRef.current;
    if (map && !fittedOnce.current && props.activities.length > 0) {
      fittedOnce.current = true;
      const b = new maplibregl.LngLatBounds();
      props.activities.forEach((a) => b.extend([a.lng, a.lat]));
      props.accommodations.forEach((h) => b.extend([h.lng, h.lat]));
      const { inset } = latest.current;
      map.fitBounds(b, { padding: { top: 90, right: 50, bottom: 40 + inset.bottom, left: 40 + inset.left }, maxZoom: 13, duration: 0 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.activities]);

  useEffect(() => {
    renderMarkers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.categories, props.selected, props.showRoute, props.routeIds]);

  // ---------- Pins d'activités (et groupes) ----------
  function renderMarkers() {
    const map = mapRef.current;
    const sc = index.current;
    if (!map || !sc || !loaded.current) return;
    const { activities, categories, selected, showRoute, routeIds } = latest.current;
    const byId = new Map(activities.map((a) => [a.id, a]));
    const routeIndex = new Map(routeIds.map((id, i) => [id, i + 1]));

    const b = map.getBounds();
    const zoom = Math.round(map.getZoom());
    const clusters = sc.getClusters([b.getWest() - 1, b.getSouth() - 1, b.getEast() + 1, b.getNorth() + 1], zoom);

    const next = new Set<string>();
    for (const f of clusters) {
      const [lng, lat] = f.geometry.coordinates;
      const p = f.properties as ClusterProperties | PointProps;
      if ('cluster' in p && p.cluster) {
        const key = `c:${p.cluster_id}:${p.point_count}:${lng.toFixed(4)}`;
        next.add(key);
        if (!markers.current.has(key)) {
          const el = document.createElement('button');
          el.className = 'cluster-marker';
          el.textContent = String(p.point_count);
          el.setAttribute('aria-label', `${p.point_count} activités`);
          el.addEventListener('click', (e) => {
            e.stopPropagation();
            const z = sc.getClusterExpansionZoom(p.cluster_id);
            map.easeTo({ center: [lng, lat], zoom: Math.min(z, 17) });
          });
          const marker = new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(map);
          markers.current.set(key, { marker, sig: '' });
        }
      } else {
        const a = byId.get((p as PointProps).id);
        if (!a) continue;
        const cat = a.category_id ? categories.get(a.category_id) : undefined;
        const isSel = selected?.type === 'activity' && selected.id === a.id;
        const step = showRoute ? routeIndex.get(a.id) : undefined;
        const star = priorityOf(a) === 5;
        const sig = [cat?.emoji, cat?.color, isSel, step, star, a.name, a.lat, a.lng].join('|');
        const key = `a:${a.id}`;
        next.add(key);
        const existing = markers.current.get(key);
        if (existing && existing.sig === sig) continue;
        existing?.marker.remove();

        const el = document.createElement('button');
        el.className = 'pin' + (isSel ? ' is-selected' : '');
        el.style.setProperty('--pin-color', cat?.color ?? '#6b5e50');
        el.setAttribute('aria-label', a.name);
        el.innerHTML = `<span class="pin-emoji"></span>${step ? `<span class="pin-step">${step}</span>` : ''}${star ? '<span class="pin-star" title="Incontournable">★</span>' : ''}`;
        el.querySelector('.pin-emoji')!.textContent = cat?.emoji ?? '📍';
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          latest.current.onSelect({ type: 'activity', id: a.id });
        });
        const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([a.lng, a.lat]).addTo(map);
        if (isSel) marker.getElement().style.zIndex = '5';
        markers.current.set(key, { marker, sig });
      }
    }
    for (const [key, { marker }] of markers.current) {
      if (!next.has(key)) {
        marker.remove();
        markers.current.delete(key);
      }
    }
  }

  // ---------- Hébergements ----------
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    hotelMarkers.current.forEach((m) => m.remove());
    hotelMarkers.current = props.accommodations.map((h) => {
      const el = document.createElement('button');
      const isSel = props.selected?.type === 'hotel' && props.selected.id === h.id;
      el.className = 'hotel-pin' + (isSel ? ' is-selected' : '');
      el.setAttribute('aria-label', h.name);
      el.textContent = '🏨';
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        latest.current.onSelect({ type: 'hotel', id: h.id });
      });
      const m = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([h.lng, h.lat]).addTo(map);
      m.getElement().style.zIndex = '3';
      return m;
    });
  }, [props.accommodations, props.selected]);

  // ---------- Tracé ----------
  function updateRoute() {
    const map = mapRef.current;
    if (!map || !loaded.current) return;
    const { routeActivities, routeIds, showRoute } = latest.current;
    const byId = new Map(routeActivities.map((a) => [a.id, a]));
    const coords = routeIds.map((id) => byId.get(id)).filter(Boolean).map((a) => [a!.lng, a!.lat]);
    const src = map.getSource('route') as maplibregl.GeoJSONSource | undefined;
    src?.setData(
      showRoute && coords.length > 1
        ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } }
        : emptyLine(),
    );
  }
  useEffect(updateRoute, [props.routeIds, props.showRoute, props.routeActivities]);

  // ---------- Centrage demandé (clic dans la liste) ----------
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !props.focus) return;
    map.easeTo({
      center: [props.focus.lng, props.focus.lat],
      zoom: Math.max(map.getZoom(), 14),
      padding: { left: props.inset.left, bottom: props.inset.bottom, top: 60, right: 0 },
      duration: 700,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.focus]);

  return <div ref={container} className="map" />;
}

function emptyLine(): GeoJSON.FeatureCollection {
  return { type: 'FeatureCollection', features: [] };
}
