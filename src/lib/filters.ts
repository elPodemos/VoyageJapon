import type { Activity, Category, Priority } from '../types';
import { priorityOf } from '../types';

export interface Filters {
  query: string;
  categories: string[]; // vide = toutes
  priorities: Priority[]; // vide = toutes
  cities: string[]; // vide = toutes
  /** tri des idées non planifiées */
  sort: 'priority' | 'votes';
}

export const NO_FILTERS: Filters = { query: '', categories: [], priorities: [], cities: [], sort: 'priority' };

export function activeFilterCount(f: Filters) {
  return f.categories.length + f.priorities.length + f.cities.length + (f.query.trim() ? 1 : 0);
}

/** Filtres qui masquent les hébergements (ils n’ont ni catégorie, ni importance, ni ville) */
export function hidesHotels(f: Filters) {
  return f.categories.length > 0 || f.priorities.length > 0 || f.cities.length > 0;
}

export const NO_CITY = 'Autres lieux';
export function cityOf(a: { city?: string | null }) {
  return a.city?.trim() || NO_CITY;
}

/** minuscules, sans accents : « Temple » trouve « temple », « Kyôto » trouve « kyoto » */
export function normalize(s: string) {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

export function matchesFilters(a: Activity, f: Filters, categories: Map<string, Category>) {
  if (f.categories.length && !(a.category_id && f.categories.includes(a.category_id))) return false;
  if (f.priorities.length && !f.priorities.includes(priorityOf(a))) return false;
  if (f.cities.length && !f.cities.includes(cityOf(a))) return false;
  const q = normalize(f.query.trim());
  if (q) {
    const cat = a.category_id ? categories.get(a.category_id)?.name : '';
    const haystack = normalize([a.name, a.description, a.address, a.city, cat].filter(Boolean).join(' '));
    if (!q.split(/\s+/).every((word) => haystack.includes(word))) return false;
  }
  return true;
}
