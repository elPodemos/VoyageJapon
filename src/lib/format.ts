const DAY = 86_400_000;

/** 'YYYY-MM-DD' -> Date locale à minuit */
export function parseDate(d: string): Date {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day);
}

export function formatDate(d: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  return parseDate(d).toLocaleDateString('fr-FR', opts);
}

export function nights(checkIn: string, checkOut: string) {
  return Math.round((parseDate(checkOut).getTime() - parseDate(checkIn).getTime()) / DAY);
}

export function tripStatus(start: string, end: string, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const s = parseDate(start).getTime();
  const e = parseDate(end).getTime();
  const total = Math.round((e - s) / DAY) + 1;
  if (today < s) return { kind: 'before' as const, days: Math.round((s - today) / DAY), total };
  if (today <= e) return { kind: 'during' as const, day: Math.round((today - s) / DAY) + 1, total };
  return { kind: 'after' as const, total };
}

export function directionsUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}
