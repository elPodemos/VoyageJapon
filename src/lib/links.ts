import { getSupabase } from './supabase';
import type { Place, TikTokLink } from '../types';

export function isUrl(text: string) {
  return /^https?:\/\//i.test(text.trim());
}

function coordsFromText(text: string): { lat: number; lng: number } | null {
  const patterns = [
    /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
    /@(-?\d+\.\d+),(-?\d+\.\d+)/,
    /[?&](?:q|query|ll|destination)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return { lat: parseFloat(m[1]), lng: parseFloat(m[2]) };
  }
  return null;
}

function placeNameFromUrl(url: string): string | null {
  try {
    const u = new URL(url);
    const m = u.pathname.match(/\/maps\/place\/([^/]+)/);
    if (m) return decodeURIComponent(m[1].replace(/\+/g, ' '));
  } catch {
    /* ignore */
  }
  return null;
}

async function resolve(url: string, kind: 'maps' | 'tiktok') {
  const supabase = await getSupabase();
  const { data, error } = await supabase.functions.invoke('resolve-link', { body: { url, kind } });
  if (error) throw new Error("Impossible de résoudre le lien (fonction resolve-link déployée ?)");
  if (data?.error) throw new Error(data.error);
  return data as { finalUrl: string; lat?: number; lng?: number; name?: string | null; videoId?: string | null };
}

// ---------- Recherche d'adresse (Nominatim / OpenStreetMap) ----------

export interface SearchResult extends Place {
  label: string;
  suggestedName: string | null;
}

type OsmAddress = Record<string, string | undefined>;

/**
 * Ville à partir d'une adresse OpenStreetMap.
 * Les 23 arrondissements de Tokyo sont des « villes » dans OSM : on les regroupe sous « Tokyo ».
 */
export function cityFromOsm(a: OsmAddress | undefined): string | null {
  if (!a) return null;
  const pref = a.state ?? a.province ?? '';
  if (/tokyo|tōkyō|東京/i.test(pref) && !a.town && !a.village) return 'Tokyo';
  const raw = a.city ?? a.town ?? a.village ?? a.municipality ?? a.county ?? pref;
  if (!raw) return null;
  // « Kyoto-shi », « Hakone-machi »… -> « Kyoto », « Hakone »
  return raw.replace(/[-\s](shi|ku|machi|cho|chō|mura|son)$/i, '').trim() || null;
}

export async function searchAddress(query: string): Promise<SearchResult[]> {
  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    countrycodes: 'jp',
    'accept-language': 'fr',
    addressdetails: '1',
    limit: '6',
  });
  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
  if (!res.ok) throw new Error('La recherche d’adresse a échoué, réessaie dans un instant.');
  const rows = (await res.json()) as { lat: string; lon: string; display_name: string; name?: string; address?: OsmAddress }[];
  return rows.map((r) => ({
    lat: parseFloat(r.lat),
    lng: parseFloat(r.lon),
    address: r.display_name,
    city: cityFromOsm(r.address),
    google_maps_url: null,
    label: r.display_name,
    suggestedName: r.name || null,
  }));
}

/** Adresse lisible à partir de coordonnées (utilisé pour les liens Google Maps). */
export async function reverseGeocode(lat: number, lng: number): Promise<{ address: string | null; city: string | null }> {
  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lng),
      format: 'jsonv2',
      'accept-language': 'fr',
      addressdetails: '1',
      zoom: '17',
    });
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`);
    if (!res.ok) return { address: null, city: null };
    const r = await res.json();
    return { address: r.display_name ?? null, city: cityFromOsm(r.address) };
  } catch {
    return { address: null, city: null };
  }
}

/** Lien Google Maps (long ou court) -> lieu. */
export async function placeFromGoogleMaps(url: string): Promise<SearchResult[]> {
  url = url.trim();
  let coords = coordsFromText(url);
  let name = placeNameFromUrl(url);
  if (!coords) {
    const r = await resolve(url, 'maps');
    if (r.lat != null && r.lng != null) coords = { lat: r.lat, lng: r.lng };
    name = r.name ?? name;
  }
  if (coords) {
    const { address, city } = await reverseGeocode(coords.lat, coords.lng);
    return [
      {
        ...coords,
        address,
        city,
        google_maps_url: url,
        label: name ?? address ?? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`,
        suggestedName: name,
      },
    ];
  }
  if (name) {
    // Pas de coordonnées dans le lien : on cherche le nom du lieu
    const results = await searchAddress(name);
    return results.map((r) => ({ ...r, google_maps_url: url, suggestedName: name }));
  }
  throw new Error('Aucune position trouvée dans ce lien Google Maps.');
}

// ---------- TikTok ----------

function tiktokIdFromText(text: string): string | null {
  const m = text.match(/\/(?:video|photo)\/(\d{8,})/) ?? text.match(/\/v\/(\d{8,})/);
  return m ? m[1] : null;
}

export async function resolveTikTok(url: string): Promise<TikTokLink> {
  url = url.trim();
  if (!/tiktok\.com/i.test(url)) throw new Error(`Ce n’est pas un lien TikTok : ${url}`);
  let id = tiktokIdFromText(url);
  if (!id) {
    const r = await resolve(url, 'tiktok');
    id = r.videoId ?? null;
  }
  if (!id) throw new Error(`Vidéo TikTok introuvable : ${url}`);
  return { url, videoId: id };
}

export function tiktokEmbedUrl(videoId: string) {
  return `https://www.tiktok.com/player/v1/${videoId}?description=1&music_info=1&rel=0`;
}
