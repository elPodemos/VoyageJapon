export interface Category {
  id: string;
  name: string;
  emoji: string;
  color: string;
  sort_order: number;
}

export type Priority = 1 | 2 | 3 | 4 | 5;

/** Du plus au moins important */
export const PRIORITIES: { value: Priority; label: string }[] = [
  { value: 5, label: 'Incontournable' },
  { value: 4, label: 'Très envie' },
  { value: 3, label: 'Envie' },
  { value: 2, label: 'Pourquoi pas' },
  { value: 1, label: 'Si on a le temps' },
];

export const DEFAULT_PRIORITY: Priority = 3;

export function priorityOf(a: { priority?: Priority | null }): Priority {
  return a.priority ?? DEFAULT_PRIORITY;
}

export function priorityLabel(p: Priority) {
  return PRIORITIES.find((x) => x.value === p)!.label;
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
  city?: string | null;
  /** 'pending' = suggestion d'un visiteur, en attente de validation */
  status?: 'approved' | 'pending';
  suggested_by?: string | null;
  /** 1 à 5 étoiles (5 = incontournable) ; absent avant la migration */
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
  city?: string | null;
}

export interface Profile {
  name: string;
  avatar_url: string | null;
  /** rôle « ami » donné par l'admin : peut proposer des activités */
  is_friend?: boolean;
}

export interface Vote {
  activity_id: string;
  user_id: string;
  profiles: Profile | null;
}

export interface Comment {
  id: string;
  activity_id: string;
  user_id: string;
  body: string;
  created_at: string;
  profiles: Profile | null;
}

export function isPending(a: { status?: string | null }) {
  return a.status === 'pending';
}
