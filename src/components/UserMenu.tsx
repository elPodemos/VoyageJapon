import { useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';

interface Props {
  session: Session | null;
  isAdmin: boolean;
  isFriend: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenSettings: () => void;
}

/** Bouton « Connexion », ou photo Google + menu (Paramètres pour l'admin, Déconnexion). */
export function UserMenu({ session, isAdmin, isFriend, onSignIn, onSignOut, onOpenSettings }: Props) {
  const [open, setOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!session) {
    return (
      <button className="btn-login" onClick={onSignIn} title="Se connecter avec Google">
        <GoogleIcon />
        <span className="label">Connexion</span>
      </button>
    );
  }

  const meta = session.user.user_metadata ?? {};
  const name: string = meta.full_name ?? meta.name ?? session.user.email ?? 'Compte';
  const avatar: string | undefined = meta.avatar_url ?? meta.picture;
  const initial = name.trim().charAt(0).toUpperCase() || '?';

  return (
    <div className="add-wrap" ref={ref}>
      <button className={'avatar-btn' + (open ? ' active' : '')} onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Compte : ${name}`}>
        {avatar && !imgFailed ? (
          // no-referrer : les photos Google refusent parfois les requêtes avec referrer
          <img src={avatar} alt="" referrerPolicy="no-referrer" onError={() => setImgFailed(true)} />
        ) : (
          <span className="avatar-initial">{initial}</span>
        )}
      </button>
      {open && (
        <div className="popover user-menu" role="menu">
          <div className="user-info">
            <strong>{name}</strong>
            {session.user.email && <span className="muted">{session.user.email}</span>}
            <span className={'role-chip' + (isAdmin ? ' admin' : isFriend ? ' friend' : '')}>
              {isAdmin ? 'Organisateur' : isFriend ? 'Ami' : 'Visiteur'}
            </span>
          </div>
          {isAdmin && (
            <button
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onOpenSettings();
              }}
            >
              <span aria-hidden>⚙</span> Paramètres
            </button>
          )}
          <button
            role="menuitem"
            className="danger"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
          >
            <span aria-hidden>↪</span> Déconnexion
          </button>
        </div>
      )}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
