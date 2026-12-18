import { priorityLabel, priorityOf, type Accommodation, type Activity, type Category, type Priority } from '../types';
import { Stars } from './Stars';
import { directionsUrl, formatDate, nights } from '../lib/format';
import { TikTokCarousel } from './TikTokCarousel';

interface ActivityProps {
  activity: Activity;
  category: Category | undefined;
  step: number | null;
  isAdmin: boolean;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function ActivityDetail({ activity: a, category, step, isAdmin, onBack, onEdit, onDelete }: ActivityProps) {
  return (
    <div className="detail">
      <div className="detail-top">
        <button className="btn-ghost" onClick={onBack}>
          ← Liste
        </button>
        {isAdmin && (
          <div className="row gap-s">
            <button className="btn-ghost" onClick={onEdit}>
              Modifier
            </button>
            <button className="btn-ghost danger" onClick={onDelete}>
              Supprimer
            </button>
          </div>
        )}
      </div>

      <div className="detail-head">
        <span className="detail-emoji" style={{ ['--pin-color' as string]: category?.color ?? '#6b5e50' }}>
          {category?.emoji ?? '📍'}
        </span>
        <div>
          <div className="eyebrow">
            {category?.name ?? 'Sans catégorie'}
            {step && <span className="step-chip">Étape {step}</span>}
          </div>
          <h2>{a.name}</h2>
          <PriorityBadge priority={priorityOf(a)} />
        </div>
      </div>

      {a.address && <p className="address">{a.address}</p>}

      <div className="row gap-s wrap">
        <a className="btn-primary" href={directionsUrl(a.lat, a.lng)} target="_blank" rel="noreferrer">
          ➤ Y aller
        </a>
        {a.google_maps_url && (
          <a className="btn-secondary" href={a.google_maps_url} target="_blank" rel="noreferrer">
            Google Maps ↗
          </a>
        )}
      </div>

      {a.description && <p className="description">{a.description}</p>}

      <TikTokCarousel items={a.tiktoks ?? []} />
    </div>
  );
}

interface HotelProps {
  hotel: Accommodation;
  isAdmin: boolean;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function HotelDetail({ hotel: h, isAdmin, onBack, onEdit, onDelete }: HotelProps) {
  return (
    <div className="detail">
      <div className="detail-top">
        <button className="btn-ghost" onClick={onBack}>
          ← Liste
        </button>
        {isAdmin && (
          <div className="row gap-s">
            <button className="btn-ghost" onClick={onEdit}>
              Modifier
            </button>
            <button className="btn-ghost danger" onClick={onDelete}>
              Supprimer
            </button>
          </div>
        )}
      </div>
      <div className="detail-head">
        <span className="detail-emoji hotel">🏨</span>
        <div>
          <div className="eyebrow">宿 · Hébergement</div>
          <h2>{h.name}</h2>
        </div>
      </div>

      {h.check_in && h.check_out && (
        <p className="stay">
          Du <strong>{formatDate(h.check_in, { weekday: 'short', day: 'numeric', month: 'short' })}</strong> au{' '}
          <strong>{formatDate(h.check_out, { weekday: 'short', day: 'numeric', month: 'short' })}</strong>
          <span className="muted"> · {nights(h.check_in, h.check_out)} nuit(s)</span>
        </p>
      )}
      {h.address && <p className="address">{h.address}</p>}

      <div className="row gap-s wrap">
        <a className="btn-primary" href={directionsUrl(h.lat, h.lng)} target="_blank" rel="noreferrer">
          ➤ Y aller
        </a>
        {h.booking_url && (
          <a className="btn-secondary" href={h.booking_url} target="_blank" rel="noreferrer">
            Réservation ↗
          </a>
        )}
        {h.google_maps_url && (
          <a className="btn-secondary" href={h.google_maps_url} target="_blank" rel="noreferrer">
            Google Maps ↗
          </a>
        )}
      </div>
      {h.notes && <p className="description">{h.notes}</p>}
    </div>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span className={`priority-badge p${priority}`}>
      <Stars value={priority} size="s" /> {priorityLabel(priority)}
    </span>
  );
}
