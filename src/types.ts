export interface Category {
  id: string;
  name: string;
  emoji: string;
  color: string;
  sort_order: number;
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
