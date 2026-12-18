import { useState } from 'react';
import { DEFAULT_PRIORITY, priorityOf, type Accommodation, type Activity, type Category, type Place, type Priority, type TikTokLink } from '../types';
import { getSupabase } from '../lib/supabase';
import { check } from '../lib/data';
import { resolveTikTok } from '../lib/links';
import { Modal } from './Modal';
import { LocationPicker } from './LocationPicker';
import { StarPicker } from './Stars';

// ======================= Activité =======================

interface ActivityFormProps {
  initial: Activity | null;
  categories: Category[];
  maxRoutePosition: number;
  /** Mode visiteur : l'activité est envoyée comme suggestion, en attente de validation */
  suggestBy?: string | null;
  onClose: () => void;
  onSaved: (id: string) => void;
}

export function ActivityForm({ initial, categories, maxRoutePosition, suggestBy, onClose, onSaved }: ActivityFormProps) {
  const suggest = Boolean(suggestBy) && !initial;
  const [name, setName] = useState(initial?.name ?? '');
  const [categoryId, setCategoryId] = useState<string | null>(initial?.category_id ?? categories[0]?.id ?? null);
  const [place, setPlace] = useState<Place | null>(
    initial ? { lat: initial.lat, lng: initial.lng, address: initial.address, google_maps_url: initial.google_maps_url } : null,
  );
  const [city, setCity] = useState(initial?.city ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [tiktokUrls, setTiktokUrls] = useState<string[]>(initial?.tiktoks.length ? initial.tiktoks.map((t) => t.url) : ['']);
  const [priority, setPriority] = useState<Priority>(initial ? priorityOf(initial) : DEFAULT_PRIORITY);
  const [inRoute, setInRoute] = useState(initial ? initial.route_position != null : false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!name.trim()) return setError('Donne un nom à l’activité.');
    if (!place) return setError('Choisis un lieu (adresse ou lien Google Maps).');
    setSaving(true);
    setError(null);
    try {
      const supabase = await getSupabase();
      const known = new Map((initial?.tiktoks ?? []).map((t) => [t.url, t]));
      const urls = tiktokUrls.map((u) => u.trim()).filter(Boolean);
      const tiktoks: TikTokLink[] = await Promise.all(urls.map((u) => known.get(u) ?? resolveTikTok(u)));

      const row = {
        name: name.trim(),
        description: description.trim() || null,
        category_id: categoryId,
        lat: place.lat,
        lng: place.lng,
        address: place.address,
        google_maps_url: place.google_maps_url,
        city: city.trim() || null,
        tiktoks,
        priority,
        route_position: !suggest && inRoute ? (initial?.route_position ?? maxRoutePosition + 1) : null,
        ...(suggest ? { status: 'pending' as const, suggested_by: suggestBy } : {}),
      };
      const saved = initial
        ? check(await supabase.from('activities').update(row).eq('id', initial.id).select('id').single())
        : check(await supabase.from('activities').insert(row).select('id').single());
      onSaved(saved!.id);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <Modal
      title={initial ? 'Modifier l’activité' : suggest ? 'Proposer une activité' : 'Nouvelle activité'}
      onClose={onClose}
      footer={
        <>
          {error && <p className="error">{error}</p>}
          <div className="row gap-s end">
            <button className="btn-ghost" onClick={onClose}>
              Annuler
            </button>
            <button className="btn-primary" onClick={save} disabled={saving}>
              {saving ? 'Enregistrement…' : suggest ? 'Envoyer' : 'Enregistrer'}
            </button>
          </div>
        </>
      }
    >
      <label className="field">
        <span>Nom *</span>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="ex. Fushimi Inari" />
      </label>

      <div className="field">
        <span>Catégorie</span>
        <div className="chips">
          {categories.map((c) => (
            <button
              type="button"
              key={c.id}
              className={'chip' + (c.id === categoryId ? ' active' : '')}
              style={{ ['--pin-color' as string]: c.color }}
              onClick={() => setCategoryId(c.id)}
            >
              <span>{c.emoji}</span> {c.name}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <span>Lieu *</span>
        <LocationPicker
          value={place}
          onChange={(p) => {
            setPlace(p);
            if (p.city) setCity(p.city); // nouvelle recherche : ville déduite (reste modifiable)
          }}
          onNameSuggestion={(n) => !name.trim() && setName(n)}
        />
      </div>

      <label className="field">
        <span>Ville</span>
        <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Remplie automatiquement avec le lieu" />
      </label>

      <div className="field">
        <span>Importance</span>
        <StarPicker value={priority} onChange={setPriority} />
      </div>

      <label className="field">
        <span>Description</span>
        <textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Facultatif" />
      </label>

      <div className="field">
        <span>Liens TikTok</span>
        {tiktokUrls.map((u, i) => (
          <div className="row gap-s" key={i}>
            <input
              type="url"
              inputMode="url"
              value={u}
              placeholder="https://vm.tiktok.com/…"
              onChange={(e) => setTiktokUrls(tiktokUrls.map((x, j) => (j === i ? e.target.value : x)))}
            />
            <button
              type="button"
              className="btn-icon"
              aria-label="Retirer ce lien"
              onClick={() => setTiktokUrls(tiktokUrls.length > 1 ? tiktokUrls.filter((_, j) => j !== i) : [''])}
            >
              ✕
            </button>
          </div>
        ))}
        <button type="button" className="btn-ghost" onClick={() => setTiktokUrls([...tiktokUrls, ''])}>
          + Ajouter un lien
        </button>
      </div>

      {suggest ? (
        <p className="hint">Ta suggestion sera visible par tous une fois validée par l’organisateur.</p>
      ) : (
        <label className="check">
          <input type="checkbox" checked={inRoute} onChange={(e) => setInRoute(e.target.checked)} />
          <span>Inclure dans le tracé de l’itinéraire</span>
        </label>
      )}
    </Modal>
  );
}

// ======================= Hébergement =======================

interface HotelFormProps {
  initial: Accommodation | null;
  onClose: () => void;
  onSaved: (id: string) => void;
}

export function HotelForm({ initial, onClose, onSaved }: HotelFormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [place, setPlace] = useState<Place | null>(
    initial ? { lat: initial.lat, lng: initial.lng, address: initial.address, google_maps_url: initial.google_maps_url } : null,
  );
  const [checkIn, setCheckIn] = useState(initial?.check_in ?? '');
  const [checkOut, setCheckOut] = useState(initial?.check_out ?? '');
  const [bookingUrl, setBookingUrl] = useState(initial?.booking_url ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!name.trim()) return setError('Donne un nom à l’hébergement.');
    if (!place) return setError('Choisis un lieu.');
    if (checkIn && checkOut && checkOut < checkIn) return setError('La date de départ est avant la date d’arrivée.');
    setSaving(true);
    setError(null);
    try {
      const supabase = await getSupabase();
      const row = {
        name: name.trim(),
        lat: place.lat,
        lng: place.lng,
        address: place.address,
        google_maps_url: place.google_maps_url,
        check_in: checkIn || null,
        check_out: checkOut || null,
        booking_url: bookingUrl.trim() || null,
        notes: notes.trim() || null,
      };
      const saved = initial
        ? check(await supabase.from('accommodations').update(row).eq('id', initial.id).select('id').single())
        : check(await supabase.from('accommodations').insert(row).select('id').single());
      onSaved(saved!.id);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <Modal
      title={initial ? 'Modifier l’hébergement' : 'Nouvel hébergement'}
      onClose={onClose}
      footer={
        <>
          {error && <p className="error">{error}</p>}
          <div className="row gap-s end">
            <button className="btn-ghost" onClick={onClose}>
              Annuler
            </button>
            <button className="btn-primary" onClick={save} disabled={saving}>
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </>
      }
    >
      <label className="field">
        <span>Nom *</span>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="ex. Hotel Gracery Shinjuku" />
      </label>
      <div className="field">
        <span>Lieu *</span>
        <LocationPicker value={place} onChange={setPlace} onNameSuggestion={(n) => !name.trim() && setName(n)} />
      </div>
      <div className="row gap-s">
        <label className="field grow">
          <span>Arrivée</span>
          <input type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
        </label>
        <label className="field grow">
          <span>Départ</span>
          <input type="date" value={checkOut} min={checkIn || undefined} onChange={(e) => setCheckOut(e.target.value)} />
        </label>
      </div>
      <label className="field">
        <span>Lien de réservation</span>
        <input type="url" inputMode="url" value={bookingUrl} onChange={(e) => setBookingUrl(e.target.value)} placeholder="https://…" />
      </label>
      <label className="field">
        <span>Notes</span>
        <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
    </Modal>
  );
}
