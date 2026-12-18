import type { ReactNode } from 'react';
import { PRIORITIES, priorityOf, type Accommodation, type Activity, type Category } from '../types';
import { activeFilterCount, normalize, type Filters } from '../lib/filters';
import type { Bounds } from './MapView';
import { formatDate } from '../lib/format';

interface Props {
  /** activités déjà filtrées (recherche, catégories, importance) */
  activities: Activity[];
  totalCount: number;
  filters: Filters;
  filterBar: ReactNode;
  accommodations: Accommodation[];
  categories: Map<string, Category>;
  routeIds: string[];
  bounds: Bounds | null;
  onlyVisible: boolean;
  setOnlyVisible: (v: boolean) => void;
  onSelectActivity: (a: Activity) => void;
  onSelectHotel: (h: Accommodation) => void;
}

function inBounds(lat: number, lng: number, b: Bounds | null) {
  if (!b) return true;
  return lng >= b[0] && lng <= b[2] && lat >= b[1] && lat <= b[3];
}

export function ActivityList(p: Props) {
  const visible = (lat: number, lng: number) => !p.onlyVisible || inBounds(lat, lng, p.bounds);
  const byId = new Map(p.activities.map((a) => [a.id, a]));
  const planned = p.routeIds.map((id, i) => ({ a: byId.get(id)!, step: i + 1 })).filter((x) => x.a && visible(x.a.lat, x.a.lng));
  const ideas = p.activities
    .filter((a) => a.route_position == null && visible(a.lat, a.lng))
    .sort((x, y) => priorityOf(y) - priorityOf(x) || x.name.localeCompare(y.name, 'fr'));
  // Hébergements : masqués si on filtre par catégorie / importance, filtrés par la recherche
  const q = normalize(p.filters.query.trim());
  const hideHotels = p.filters.categories.length > 0 || p.filters.priorities.length > 0;
  const hotels = hideHotels ? [] : p.accommodations.filter((h) => visible(h.lat, h.lng) && (!q || normalize(h.name).includes(q)));
  const total = planned.length + ideas.length;
  const filtering = activeFilterCount(p.filters) > 0;

  return (
    <div className="list">
      {p.filterBar}
      <div className="list-toolbar">
        <span className="count">
          <strong>{total}</strong> activité{total > 1 ? 's' : ''}
          {p.onlyVisible ? ' dans la zone' : ''}
          {filtering && <span className="muted"> · sur {p.totalCount}</span>}
        </span>
        <div className="segmented" role="group" aria-label="Filtre de zone">
          <button className={p.onlyVisible ? 'active' : ''} onClick={() => p.setOnlyVisible(true)}>
            Zone visible
          </button>
          <button className={!p.onlyVisible ? 'active' : ''} onClick={() => p.setOnlyVisible(false)}>
            Tout
          </button>
        </div>
      </div>

      {p.totalCount === 0 && <p className="empty">Aucune activité pour l’instant.</p>}
      {p.totalCount > 0 && filtering && p.activities.length === 0 && <p className="empty">Aucune activité ne correspond à ces filtres.</p>}
      {p.activities.length > 0 && total === 0 && hotels.length === 0 && (
        <p className="empty">Rien dans cette zone. Dézoome la carte ou choisis « Tout ».</p>
      )}

      {planned.length > 0 && (
        <>
          <h3 className="section-title">
            <span>行程 · Itinéraire</span>
          </h3>
          <ul>
            {planned.map(({ a, step }) => (
              <Item key={a.id} a={a} cat={a.category_id ? p.categories.get(a.category_id) : undefined} step={step} onClick={() => p.onSelectActivity(a)} />
            ))}
          </ul>
        </>
      )}

      {ideas.length > 0 && (
        <>
          <h3 className="section-title">
            <span>{planned.length > 0 ? 'アイデア · Idées non planifiées' : 'アイデア · Activités'}</span>
          </h3>
          <ul>
            {ideas.map((a) => (
              <Item key={a.id} a={a} cat={a.category_id ? p.categories.get(a.category_id) : undefined} onClick={() => p.onSelectActivity(a)} />
            ))}
          </ul>
        </>
      )}

      {hotels.length > 0 && (
        <>
          <h3 className="section-title">
            <span>宿 · Hébergements</span>
          </h3>
          <ul>
            {hotels.map((h) => (
              <li key={h.id}>
                <button className="item" onClick={() => p.onSelectHotel(h)}>
                  <span className="item-emoji hotel">🏨</span>
                  <span className="item-body">
                    <span className="item-name">{h.name}</span>
                    <span className="item-sub">
                      {h.check_in && h.check_out ? `${formatDate(h.check_in)} → ${formatDate(h.check_out)}` : 'Dates à définir'}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Item({ a, cat, step, onClick }: { a: Activity; cat?: Category; step?: number; onClick: () => void }) {
  return (
    <li>
      <button className="item" onClick={onClick}>
        <span className="item-emoji" style={{ ['--pin-color' as string]: cat?.color ?? '#6b5e50' }}>
          {cat?.emoji ?? '📍'}
        </span>
        <span className="item-body">
          <span className="item-name">{a.name}</span>
          <span className="item-sub">
            <span className={`stars p${priorityOf(a)}`} title={PRIORITIES.find((x) => x.value === priorityOf(a))!.label}>
              {PRIORITIES.find((x) => x.value === priorityOf(a))!.stars}
            </span>{' '}
            {cat?.name ?? 'Sans catégorie'}
            {a.tiktoks?.length ? ` · ${a.tiktoks.length} vidéo${a.tiktoks.length > 1 ? 's' : ''}` : ''}
          </span>
        </span>
        {step && <span className="item-step">{step}</span>}
      </button>
    </li>
  );
}
