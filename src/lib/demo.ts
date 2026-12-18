// Données d'exemple affichées tant que Supabase n'est pas configuré (.env absent).
import type { AppData } from './data';
import type { Priority } from '../types';

const DEMO_CITY: Record<string, string> = { a1: 'Tokyo', a2: 'Tokyo', a3: 'Tokyo', a4: 'Tokyo', a5: 'Hakone', a6: 'Kyoto', a7: 'Kyoto', a8: 'Osaka', a9: 'Nara' };
const DEMO_PRIORITY: Record<string, Priority> = { a1: 5, a2: 5, a6: 5, a3: 4, a7: 4, a4: 1, a9: 2 };

const cats = [
  ['c1', 'Temple / sanctuaire', '⛩️', '#c8402f'],
  ['c3', 'Restaurant', '🍜', '#d9822b'],
  ['c8', 'Pop culture / anime', '🎮', '#2f6db5'],
  ['c10', 'Parc / jardin', '🌳', '#4f7f3a'],
  ['c13', 'Point de vue', '🌅', '#e06a4e'],
  ['c12', 'Onsen', '♨️', '#b5523b'],
  ['c15', 'Quartier à visiter', '🏮', '#3d5a80'],
] as const;

const act = (id: string, name: string, cat: string, lat: number, lng: number, route: number | null, description: string | null = null) => ({
  id,
  name,
  description,
  category_id: cat,
  lat,
  lng,
  address: null,
  google_maps_url: null,
  tiktoks: [],
  route_position: route,
  city: DEMO_CITY[id] ?? null,
  status: id === 'a9' ? ('pending' as const) : ('approved' as const),
  suggested_by: null,
  priority: DEMO_PRIORITY[id] ?? 3,
  created_at: '2026-12-18',
});

export const DEMO_DATA: AppData = {
  votes: [
    { activity_id: 'a1', user_id: 'u1', profiles: { name: 'Léa', avatar_url: null } },
    { activity_id: 'a1', user_id: 'u2', profiles: { name: 'Tom', avatar_url: null } },
    { activity_id: 'a6', user_id: 'u1', profiles: { name: 'Léa', avatar_url: null } },
  ],
  commentCounts: new Map([['a1', 2]]),
  profiles: new Map([
    ['u1', { name: 'Léa', avatar_url: null, is_friend: true }],
    ['u2', { name: 'Tom', avatar_url: null, is_friend: false }],
  ]),
  settings: { id: 1, trip_title: 'Voyage au Japon', trip_start: '2027-10-25', trip_end: '2027-11-14' },
  categories: cats.map(([id, name, emoji, color], i) => ({ id, name, emoji, color, sort_order: i })),
  activities: [
    act('a1', 'Senso-ji', 'c1', 35.7148, 139.7967, 1, 'Le plus vieux temple de Tokyo, à faire tôt le matin.'),
    act('a2', 'Shibuya Sky', 'c13', 35.6585, 139.7023, 2),
    act('a3', 'Akihabara', 'c8', 35.7023, 139.7745, 3),
    act('a4', 'Ichiran Shinjuku', 'c3', 35.6909, 139.7027, null),
    act('a5', 'Hakone Yuryo', 'c12', 35.2329, 139.1036, 4),
    act('a6', 'Fushimi Inari', 'c1', 34.9671, 135.7727, 5),
    act('a7', 'Arashiyama', 'c10', 35.0170, 135.6713, 6),
    act('a8', 'Dotonbori', 'c3', 34.6687, 135.5013, 7),
    act('a9', 'Nara Park', 'c10', 34.6851, 135.843, null),
  ],
  accommodations: [
    { id: 'h1', name: 'Hôtel Shinjuku', lat: 35.6938, lng: 139.7034, address: null, google_maps_url: null, check_in: '2027-10-25', check_out: '2027-10-30', booking_url: null, notes: null },
    { id: 'h2', name: 'Ryokan Kyoto', lat: 35.0037, lng: 135.7788, address: null, google_maps_url: null, check_in: '2027-11-01', check_out: '2027-11-06', booking_url: null, notes: null },
  ],
};
