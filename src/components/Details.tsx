import { isPending, priorityLabel, priorityOf, type Accommodation, type Activity, type Category, type Priority, type Profile, type Vote } from '../types';
import { Comments, VoteButton } from './Social';
import { Stars } from './Stars';
import { directionsUrl, formatDate, nights } from '../lib/format';
import { TikTokCarousel } from './TikTokCarousel';

interface ActivityProps {
  activity: Activity;
  category: Category | undefined;
  step: number | null;
  isAdmin: boolean;
  userId: string | null;
  votes: Vote[];
  suggester: Profile | undefined;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onToggleVote: (voted: boolean) => Promise<void>;
  onApprove: () => void;
  onWithdraw: () => void;
  onRequireLogin: () => void;
  onCommentsChanged: () => void;
}

export function ActivityDetail(p: ActivityProps) {
  const { activity: a, category, step, isAdmin, onBack, onEdit, onDelete } = p;
  const pending = isPending(a);
  const mine = Boolean(p.userId && a.suggested_by === p.userId);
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

      <header className="detail-head" key={a.id}>
        <span className="detail-emoji" style={{ ['--pin-color' as string]: category?.color ?? '#6b5e50' }} aria-hidden>
          {category?.emoji ?? '📍'}
        </span>
        <div className="detail-title">
          <p className="detail-cat">{category?.name ?? 'Sans catégorie'}</p>
          <h2>{a.name}</h2>
          <div className="detail-meta">
            <PriorityBadge priority={priorityOf(a)} />
            {step && (
              <span className="step-chip">
                Étape <span className="seal">{step}</span>
              </span>
            )}
          </div>
        </div>
      </header>

      {pending && (
        <div className="pending-box">
          <div>
            <strong>提案 · Suggestion en attente</strong>
            <span className="muted"> · proposée par {p.suggester?.name ?? (mine ? 'toi' : 'un visiteur')}</span>
          </div>
          {isAdmin ? (
            <div className="row gap-s wrap">
              <button className="btn-primary" onClick={p.onApprove}>
                ✓ Valider
              </button>
              <button className="btn-secondary" onClick={onDelete}>
                ✕ Refuser
              </button>
            </div>
          ) : (
            mine && (
              <button className="btn-secondary" onClick={p.onWithdraw}>
                Retirer ma suggestion
              </button>
            )
          )}
        </div>
      )}

      <Place city={a.city} address={a.address} />

      <div className="detail-actions">
        <a className="btn-primary" href={directionsUrl(a.lat, a.lng)} target="_blank" rel="noreferrer">
          <GoIcon /> Y aller
        </a>
        {a.google_maps_url && (
          <a className="btn-secondary" href={a.google_maps_url} target="_blank" rel="noreferrer">
            Google Maps ↗
          </a>
        )}
      </div>

      {a.description && <p className="description">{a.description}</p>}

      {!pending && <VoteButton votes={p.votes} userId={p.userId} onToggle={p.onToggleVote} onRequireLogin={p.onRequireLogin} />}

      <TikTokCarousel items={a.tiktoks ?? []} />

      {!pending && (
        <Comments activityId={a.id} userId={p.userId} isAdmin={isAdmin} onRequireLogin={p.onRequireLogin} onChanged={p.onCommentsChanged} />
      )}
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
      <header className="detail-head" key={h.id}>
        <span className="detail-emoji hotel" aria-hidden>
          🏨
        </span>
        <div className="detail-title">
          <p className="detail-cat">宿 Hébergement</p>
          <h2>{h.name}</h2>
        </div>
      </header>

      {h.check_in && h.check_out && (
        <p className="stay">
          Du <strong>{formatDate(h.check_in, { weekday: 'short', day: 'numeric', month: 'short' })}</strong> au{' '}
          <strong>{formatDate(h.check_out, { weekday: 'short', day: 'numeric', month: 'short' })}</strong>
          <span className="muted"> · {nights(h.check_in, h.check_out)} nuit(s)</span>
        </p>
      )}
      <Place city={null} address={h.address} />

      <div className="detail-actions">
        <a className="btn-primary" href={directionsUrl(h.lat, h.lng)} target="_blank" rel="noreferrer">
          <GoIcon /> Y aller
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

function Place({ city, address }: { city: string | null | undefined; address: string | null | undefined }) {
  if (!city && !address) return null;
  return (
    <div className="detail-place">
      {city && <p className="detail-city">{city}</p>}
      {address && <p className="address">{address}</p>}
    </div>
  );
}

function GoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden fill="currentColor">
      <path d="M21.7 2.3a1 1 0 0 0-1.06-.23l-18 7a1 1 0 0 0 .08 1.9l7.6 2.18 2.18 7.6a1 1 0 0 0 1.9.08l7-18a1 1 0 0 0-.23-1.06Z" />
    </svg>
  );
}
