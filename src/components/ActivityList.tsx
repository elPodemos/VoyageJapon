import type { ReactNode } from 'react';
import { isPending, priorityOf, type Accommodation, type Activity, type Category } from '../types';
import { activeFilterCount, cityOf, hidesHotels, NO_CITY, normalize, type Filters } from '../lib/filters';
import type { Bounds } from './MapView';
import { formatDate } from '../lib/format';
import { Stars } from './Stars';

interface Props {
  /** activités déjà filtrées (recherche, catégories, importance, villes) */
  activities: Activity[];
  totalCount: number;
  filters: Filters;
  filterBar: ReactNode;
  accommodations: Accommodation[];
  categories: Map<string, Category>;
  routeIds: string[];
  voteCounts: Map<string, number>;
  commentCounts: Map<string, number>;
  /** villes connues (toutes activités), pour la rangée « aller à » */
  cities: [string, number][];
  bounds: Bounds | null;
  onlyVisible: boolean;
  setOnlyVisible: (v: boolean) => void;
  onSelectActivity: (a: Activity) => void;
  onSelectHotel: (h: Accommodation) => void;
  onZoomCity: (city: string) => void;
}

function inBounds(lat: number, lng: number, b: Bounds | null) {
  if (!b) return true;
  return lng >= b[0] && lng <= b[2] && lat >= b[1] && lat <= b[3];
}

export function ActivityList(p: Props) {
  const visible = (lat: number, lng: number) => !p.onlyVisible || inBounds(lat, lng, p.bounds);
  const votes = (a: Activity) => p.voteCounts.get(a.id) ?? 0;
  const byId = new Map(p.activities.map((a) => [a.id, a]));

  const pending = p.activities.filter((a) => isPending(a) && visible(a.lat, a.lng));
  const planned = p.routeIds.map((id, i) => ({ a: byId.get(id)!, step: i + 1 })).filter((x) => x.a && visible(x.a.lat, x.a.lng));
  const ideas = p.activities
    .filter((a) => !isPending(a) && a.route_position == null && visible(a.lat, a.lng))
    .sort((x, y) =>
      p.filters.sort === 'votes'
        ? votes(y) - votes(x) || priorityOf(y) - priorityOf(x) || x.name.localeCompare(y.name, 'fr')
        : priorityOf(y) - priorityOf(x) || votes(y) - votes(x) || x.name.localeCompare(y.name, 'fr'),
    );

  // Idées regroupées par ville (la plus fournie d'abord, « Autres lieux » à la fin)
  const groups = new Map<string, Activity[]>();
  ideas.forEach((a) => groups.set(cityOf(a), [...(groups.get(cityOf(a)) ?? []), a]));
  const cityGroups = [...groups.entries()].sort(
    ([a, xs], [b, ys]) => Number(a === NO_CITY) - Number(b === NO_CITY) || ys.length - xs.length || a.localeCompare(b, 'fr'),
  );
  const showCityHeaders = cityGroups.length > 1 || (cityGroups.length === 1 && cityGroups[0][0] !== NO_CITY);

  const q = normalize(p.filters.query.trim());
  const hotels = hidesHotels(p.filters) ? [] : p.accommodations.filter((h) => visible(h.lat, h.lng) && (!q || normalize(h.name).includes(q)));
  const total = planned.length + ideas.length;
  const filtering = activeFilterCount(p.filters) > 0;

  const item = (a: Activity, step?: number) => (
    <Item
      key={a.id}
      a={a}
      cat={a.category_id ? p.categories.get(a.category_id) : undefined}
      step={step}
      votes={votes(a)}
      comments={p.commentCounts.get(a.id) ?? 0}
      onClick={() => p.onSelectActivity(a)}
    />
  );

  return (
    <div className="list">
      {p.filterBar}

      {p.cities.length > 1 && (
        <div className="city-row" role="group" aria-label="Aller à une ville">
          {p.cities.map(([city, n]) => (
            <button key={city} className="city-chip" onClick={() => p.onZoomCity(city)}>
              {city} <span className="muted">{n}</span>
            </button>
          ))}
        </div>
      )}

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
      {p.activities.length > 0 && total === 0 && pending.length === 0 && hotels.length === 0 && (
        <p className="empty">Rien dans cette zone. Dézoome la carte ou choisis « Tout ».</p>
      )}

      {pending.length > 0 && (
        <>
          <h3 className="section-title pending-title">
            <span>提案 · Suggestions en attente</span>
            <span className="muted">{pending.length}</span>
          </h3>
          <ul>{pending.map((a) => item(a))}</ul>
        </>
      )}

      {planned.length > 0 && (
        <>
          <h3 className="section-title">
            <span>行程 · Itinéraire</span>
          </h3>
          <ul>{planned.map(({ a, step }) => item(a, step))}</ul>
        </>
      )}

      {ideas.length > 0 && (
        <>
          <h3 className="section-title">
            <span>{planned.length > 0 ? 'アイデア · Idées non planifiées' : 'アイデア · Activités'}</span>
          </h3>
          {cityGroups.map(([city, list]) => (
            <div key={city} className="city-group">
              {showCityHeaders && (
                <h4 className="city-title">
                  {city} <span className="muted">{list.length}</span>
                </h4>
              )}
              <ul>{list.map((a) => item(a))}</ul>
            </div>
          ))}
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

function Item({ a, cat, step, votes, comments, onClick }: { a: Activity; cat?: Category; step?: number; votes: number; comments: number; onClick: () => void }) {
  const pending = isPending(a);
  return (
    <li>
      <button className={'item' + (pending ? ' is-pending' : '')} onClick={onClick}>
        <span className="item-emoji" style={{ ['--pin-color' as string]: cat?.color ?? '#6b5e50' }}>
          {cat?.emoji ?? '📍'}
        </span>
        <span className="item-body">
          <span className="item-name">{a.name}</span>
          <span className="item-sub">
            <Stars value={priorityOf(a)} size="s" /> {cat?.name ?? 'Sans catégorie'}
            {pending && <span className="pending-chip">En attente</span>}
          </span>
        </span>
        {(votes > 0 || comments > 0) && (
          <span className="item-social">
            {votes > 0 && <span title={`${votes} vote(s)`}>♥ {votes}</span>}
            {comments > 0 && <span title={`${comments} commentaire(s)`}>💬 {comments}</span>}
          </span>
        )}
        {step && <span className="item-step">{step}</span>}
      </button>
    </li>
  );
}
