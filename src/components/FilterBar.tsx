import { useState } from 'react';
import { PRIORITIES, type Category, type Priority } from '../types';
import { Stars } from './Stars';
import { activeFilterCount, type Filters } from '../lib/filters';

interface Props {
  filters: Filters;
  setFilters: (f: Filters) => void;
  categories: Category[];
  /** villes connues, avec leur nombre d'activités */
  cities: [string, number][];
}

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export function FilterBar({ filters, setFilters, categories, cities }: Props) {
  const [open, setOpen] = useState(false);
  const chipCount = filters.categories.length + filters.priorities.length + filters.cities.length;
  const any = activeFilterCount(filters) > 0;

  return (
    <div className="filter-bar">
      <div className="row gap-s">
        <div className="search">
          <span className="search-icon" aria-hidden>
            ⌕
          </span>
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            placeholder="Rechercher une activité…"
            value={filters.query}
            onChange={(e) => setFilters({ ...filters, query: e.target.value })}
            aria-label="Rechercher"
          />
          {filters.query && (
            <button className="search-clear" onClick={() => setFilters({ ...filters, query: '' })} aria-label="Effacer la recherche">
              ✕
            </button>
          )}
        </div>
        <button className={'btn-secondary filter-toggle' + (open || chipCount ? ' active' : '')} onClick={() => setOpen(!open)} aria-expanded={open}>
          Filtres{chipCount ? ` · ${chipCount}` : ''}
        </button>
      </div>

      {open && (
        <div className="filter-panel">
          <div className="filter-label">Trier les idées par</div>
          <div className="segmented full" role="group" aria-label="Tri">
            <button className={filters.sort === 'priority' ? 'active' : ''} onClick={() => setFilters({ ...filters, sort: 'priority' })}>
              ★ Importance
            </button>
            <button className={filters.sort === 'votes' ? 'active' : ''} onClick={() => setFilters({ ...filters, sort: 'votes' })}>
              ♥ Les plus votées
            </button>
          </div>
          {cities.length > 1 && (
            <>
              <div className="filter-label">Villes</div>
              <div className="chips">
                {cities.map(([city, n]) => (
                  <button
                    key={city}
                    className={'chip' + (filters.cities.includes(city) ? ' active' : '')}
                    onClick={() => setFilters({ ...filters, cities: toggle(filters.cities, city) })}
                  >
                    {city} <span className="muted">{n}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          <div className="filter-label">Importance</div>
          <div className="chips">
            {PRIORITIES.map((p) => (
              <button
                key={p.value}
                className={'chip priority-chip' + (filters.priorities.includes(p.value) ? ' active' : '')}
                onClick={() => setFilters({ ...filters, priorities: toggle<Priority>(filters.priorities, p.value) })}
              >
                <Stars value={p.value} size="s" /> {p.label}
              </button>
            ))}
          </div>
          <div className="filter-label">Catégories</div>
          <div className="chips">
            {categories.map((c) => (
              <button
                key={c.id}
                className={'chip' + (filters.categories.includes(c.id) ? ' active' : '')}
                style={{ ['--pin-color' as string]: c.color }}
                onClick={() => setFilters({ ...filters, categories: toggle(filters.categories, c.id) })}
              >
                <span>{c.emoji}</span> {c.name}
              </button>
            ))}
          </div>
          {any && (
            <button className="btn-ghost" onClick={() => setFilters({ ...filters, query: '', categories: [], priorities: [], cities: [] })}>
              Tout effacer
            </button>
          )}
        </div>
      )}
    </div>
  );
}
