import { useCallback, useEffect, useState } from 'react';
import type { Comment, Profile, Vote } from '../types';
import { getSupabase, restSelect, supabaseConfigured } from '../lib/supabase';

// ---------- Avatar ----------

export function Avatar({ profile, size = 28 }: { profile: Profile | null | undefined; size?: number }) {
  const [failed, setFailed] = useState(false);
  const name = profile?.name ?? '?';
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.42 }} title={name}>
      {profile?.avatar_url && !failed ? (
        <img src={profile.avatar_url} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        name.trim().charAt(0).toUpperCase() || '?'
      )}
    </span>
  );
}

// ---------- Votes ----------

interface VoteProps {
  votes: Vote[];
  userId: string | null;
  onToggle: (voted: boolean) => Promise<void>;
  onRequireLogin: () => void;
}

export function VoteButton({ votes, userId, onToggle, onRequireLogin }: VoteProps) {
  const [busy, setBusy] = useState(false);
  const voted = Boolean(userId && votes.some((v) => v.user_id === userId));
  const names = votes.map((v) => v.profiles?.name ?? 'Quelqu’un');

  async function click() {
    if (!userId) return onRequireLogin();
    setBusy(true);
    try {
      await onToggle(voted);
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="vote">
      <button className={'vote-btn' + (voted ? ' voted' : '')} onClick={click} disabled={busy} aria-pressed={voted}>
        <span className="heart" aria-hidden>
          {voted ? '♥' : '♡'}
        </span>
        {voted ? 'Ça me tente !' : 'Ça me tente'}
        {votes.length > 0 && <span className="vote-count">{votes.length}</span>}
      </button>
      {votes.length > 0 && (
        <div className="voters" title={names.join(', ')}>
          {votes.slice(0, 5).map((v) => (
            <Avatar key={v.user_id} profile={v.profiles} size={24} />
          ))}
          <span className="muted voters-names">
            {names.slice(0, 2).join(', ')}
            {names.length > 2 ? ` et ${names.length - 2} autre${names.length > 3 ? 's' : ''}` : ''}
          </span>
        </div>
      )}
    </div>
  );
}

// ---------- Commentaires ----------

const rtf = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' });
function timeAgo(iso: string) {
  const s = (new Date(iso).getTime() - Date.now()) / 1000;
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['week', 604_800],
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
  ];
  for (const [unit, secs] of steps) if (Math.abs(s) >= secs) return rtf.format(Math.round(s / secs), unit);
  return 'à l’instant';
}

interface CommentsProps {
  activityId: string;
  userId: string | null;
  isAdmin: boolean;
  onRequireLogin: () => void;
  onChanged: () => void;
}

export function Comments({ activityId, userId, isAdmin, onRequireLogin, onChanged }: CommentsProps) {
  const [items, setItems] = useState<Comment[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabaseConfigured) return setItems([]);
    try {
      setItems(
        await restSelect<Comment>(
          'activity_comments',
          `select=id,activity_id,user_id,body,created_at,profiles(name,avatar_url)&activity_id=eq.${activityId}&order=created_at.asc`,
        ),
      );
    } catch {
      setItems([]);
    }
  }, [activityId]);

  useEffect(() => {
    setItems(null);
    void load();
  }, [load]);

  async function send() {
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    setError(null);
    try {
      const supabase = await getSupabase();
      const { error } = await supabase.from('activity_comments').insert({ activity_id: activityId, body });
      if (error) throw new Error(error.message);
      setText('');
      await load();
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(c: Comment) {
    if (!confirm('Supprimer ce commentaire ?')) return;
    const supabase = await getSupabase();
    const { error } = await supabase.from('activity_comments').delete().eq('id', c.id);
    if (error) return alert(error.message);
    await load();
    onChanged();
  }

  return (
    <section className="comments">
      <h3 className="section-title">
        <span>話 · Commentaires</span>
        {items && items.length > 0 && <span className="muted">{items.length}</span>}
      </h3>

      {items === null && <p className="muted small">Chargement…</p>}
      {items && items.length === 0 && <p className="muted small">Pas encore de commentaire.</p>}
      {items && items.length > 0 && (
        <ul className="comment-list">
          {items.map((c) => (
            <li key={c.id} className="comment">
              <Avatar profile={c.profiles} size={32} />
              <div className="comment-body">
                <div className="comment-head">
                  <strong>{c.profiles?.name ?? 'Quelqu’un'}</strong>
                  <span className="muted small">{timeAgo(c.created_at)}</span>
                  {(c.user_id === userId || isAdmin) && (
                    <button className="comment-delete" onClick={() => remove(c)} aria-label="Supprimer le commentaire">
                      ✕
                    </button>
                  )}
                </div>
                <p>{c.body}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {userId ? (
        <div className="comment-form">
          <textarea
            rows={2}
            maxLength={1000}
            placeholder="Écrire un commentaire…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void send();
            }}
          />
          <button className="btn-primary" onClick={send} disabled={busy || !text.trim()}>
            {busy ? '…' : 'Envoyer'}
          </button>
        </div>
      ) : (
        <button className="btn-secondary" onClick={onRequireLogin}>
          Se connecter pour commenter
        </button>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
