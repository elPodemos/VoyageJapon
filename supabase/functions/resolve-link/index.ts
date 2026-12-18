// Supabase Edge Function : résout les liens courts Google Maps / TikTok.
// Le navigateur ne peut pas suivre ces redirections (CORS), d'où ce petit relais.
// Réservé à l'admin et aux amis, et limité aux domaines Google / TikTok (pas un proxy ouvert).
import { createClient } from 'jsr:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

function isAllowedHost(host: string): boolean {
  host = host.toLowerCase();
  return (
    host === 'goo.gl' ||
    host === 'maps.app.goo.gl' ||
    /(^|\.)google\.[a-z.]{2,6}$/.test(host) ||
    host === 'tiktok.com' ||
    host.endsWith('.tiktok.com')
  );
}

function coordsFromText(text: string): { lat: number; lng: number } | null {
  const patterns = [
    /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, // coordonnées exactes du lieu
    /@(-?\d+\.\d+),(-?\d+\.\d+)/, // centre de la vue
    /[?&](?:q|query|ll|destination)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i,
    /center=(-?\d+\.\d+)(?:,|%2C)(-?\d+\.\d+)/i,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) {
      const lat = parseFloat(m[1]);
      const lng = parseFloat(m[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
    }
  }
  return null;
}

function placeName(url: URL): string | null {
  const m = url.pathname.match(/\/maps\/place\/([^/]+)/);
  if (m) return decodeURIComponent(m[1].replace(/\+/g, ' '));
  const q = url.searchParams.get('q') ?? url.searchParams.get('query');
  if (q && !/^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(q)) return q;
  return null;
}

function tiktokId(text: string): string | null {
  const m = text.match(/\/(?:video|photo)\/(\d{8,})/) ?? text.match(/\/v\/(\d{8,})/);
  return m ? m[1] : null;
}

/** Suit les redirections une par une, en vérifiant chaque domaine. */
async function follow(start: string, stop: (u: string) => boolean): Promise<string> {
  let current = start;
  for (let i = 0; i < 8; i++) {
    if (stop(current)) return current;
    let url = new URL(current);
    // Page de consentement Google (IP européennes) : la vraie URL est dans ?continue=
    if (url.hostname.startsWith('consent.') && url.searchParams.get('continue')) {
      current = url.searchParams.get('continue')!;
      url = new URL(current);
      continue;
    }
    if (!isAllowedHost(url.hostname)) throw new Error('domaine non autorisé');
    const res = await fetch(current, {
      redirect: 'manual',
      headers: { 'User-Agent': UA, 'Accept-Language': 'fr' },
    });
    await res.body?.cancel();
    const loc = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && loc) {
      current = new URL(loc, current).toString();
    } else {
      return current;
    }
  }
  return current;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST uniquement' }, 405);

  // Vérifie que l'appelant est l'admin ou un ami (les seuls à pouvoir ajouter / proposer)
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: allowed } = await supabase.rpc('can_suggest');
  if (allowed !== true) return json({ error: 'réservé à l’organisateur et aux amis' }, 403);

  let body: { url?: string; kind?: 'maps' | 'tiktok' };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'JSON invalide' }, 400);
  }
  const raw = (body.url ?? '').trim();
  let start: URL;
  try {
    start = new URL(raw);
  } catch {
    return json({ error: 'URL invalide' }, 400);
  }
  if (!isAllowedHost(start.hostname)) return json({ error: 'domaine non autorisé' }, 400);

  try {
    if (body.kind === 'tiktok') {
      const finalUrl = await follow(raw, (u) => tiktokId(u) !== null);
      return json({ finalUrl, videoId: tiktokId(finalUrl) });
    }

    // Google Maps
    const finalUrl = await follow(raw, (u) => coordsFromText(u) !== null);
    const final = new URL(finalUrl);
    let coords = coordsFromText(finalUrl);
    if (!coords && isAllowedHost(final.hostname)) {
      // Dernier recours : chercher les coordonnées dans la page
      const res = await fetch(finalUrl, {
        headers: { 'User-Agent': UA, 'Accept-Language': 'fr', Cookie: 'CONSENT=YES+' },
      });
      const html = (await res.text()).slice(0, 2_000_000);
      coords = coordsFromText(html);
      if (!coords) {
        const m = html.match(/\[null,null,(-?\d+\.\d+),(-?\d+\.\d+)\]/);
        if (m) coords = { lat: parseFloat(m[1]), lng: parseFloat(m[2]) };
      }
    }
    return json({ finalUrl, name: placeName(final), ...(coords ?? {}) });
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 502);
  }
});
