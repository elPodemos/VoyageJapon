export interface Category {
  id: string;
  name: string;
  emoji: string;
  color: string;
  sort_order: number;
}

export type Priority = 1 | 2 | 3;

export const PRIORITIES: { value: Priority; label: string; stars: string }[] = [
  { value: 3, label: 'Incontournable', stars: '★★★' },
  { value: 2, label: 'Envie', stars: '★★' },
  { value: 1, label: 'Si on a le temps', stars: '★' },
];

export function priorityOf(a: { priority?: Priority | null }): Priority {
  return a.priority ?? 2;
}

export interface TikTokLink {
  url: string;
  videoId: string;
}

export interface Activity {
  id: string;
  name: string;
  description: string | null;
  category_id: string | null;
  lat: number;
  lng: number;
  address: string | null;
  google_maps_url: string | null;
  tiktoks: TikTokLink[];
  route_position: number | null;
  /** 3 = incontournable, 2 = envie, 1 = si on a le temps (absent avant la migration) */
  priority?: Priority;
  created_at: string;
}

export interface Accommodation {
  id: string;
  name: string;
  lat: number;
  lng: number;
  address: string | null;
  google_maps_url: string | null;
  check_in: string | null;
  check_out: string | null;
  booking_url: string | null;
  notes: string | null;
}

export interface Settings {
  id: 1;
  trip_title: string;
  trip_start: string;
  trip_end: string;
}

export interface Place {
  lat: number;
  lng: number;
  address: string | null;
  google_maps_url: string | null;
}
