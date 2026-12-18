import { useState } from 'react';
import type { Category, Profile, Settings } from '../types';
import { Avatar } from './Social';
import { getSupabase } from '../lib/supabase';
import { check } from '../lib/data';
import { Modal } from './Modal';

interface Props {
  settings: Settings;
  categories: Category[];
  usage: Map<string, number>;
  profiles: Map<string, Profile>;
  userId: string | null;
  onMembersChanged: () => void;
  onClose: () => void;
  onSaved: () => void;
}

type Draft = Omit<Category, 'id'> & { id: string; isNew?: boolean };

export function SettingsPanel({ settings, categories, usage, onClose, onSaved, profiles, userId, onMembersChanged }: Props) {
  const [title, setTitle] = useState(settings.trip_title);
  const [start, setStart] = useState(settings.trip_start);
  const [end, setEnd] = useState(settings.trip_end);
  const [cats, setCats] = useState<Draft[]>(categories.map((c) => ({ ...c })));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const patch = (id: string, p: Partial<Draft>) => setCats(cats.map((c) => (c.id === id ? { ...c, ...p } : c)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= cats.length) return;
    const next = [...cats];
    [next[i], next[j]] = [next[j], next[i]];
    setCats(next);
  };
  const remove = (c: Draft) => {
    const n = usage.get(c.id) ?? 0;
    if (n > 0 && !confirm(`${n} activité(s) utilisent « ${c.name} ». Elles passeront en « Sans catégorie ». Continuer ?`)) return;
    setCats(cats.filter((x) => x.id !== c.id));
  };

  async function save() {
    if (!start || !end || end < start) return setError('Vérifie les dates du voyage.');
    if (cats.some((c) => !c.name.trim() || !c.emoji.trim())) return setError('Chaque catégorie doit avoir un nom et une icône.');
    setSaving(true);
    setError(null);
    try {
      const supabase = await getSupabase();
      check(await supabase.from('settings').update({ trip_title: title.trim() || 'Voyage au Japon', trip_start: start, trip_end: end }).eq('id', 1));

      const keep = new Set(cats.filter((c) => !c.isNew).map((c) => c.id));
      const removed = categories.filter((c) => !keep.has(c.id)).map((c) => c.id);
      if (removed.length) check(await supabase.from('categories').delete().in('id', removed));

      const rows = cats.map((c, i) => ({
        ...(c.isNew ? {} : { id: c.id }),
        name: c.name.trim(),
        emoji: c.emoji.trim(),
        color: c.color,
        sort_order: i + 1,
      }));
      const existing = rows.filter((r) => 'id' in r);
      const added = rows.filter((r) => !('id' in r));
      if (existing.length) check(await supabase.from('categories').upsert(existing));
      if (added.length) check(await supabase.from('categories').insert(added));
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <Modal
      title="設定 · Paramètres"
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
      <h3 className="section-title">
        <span>Voyage</span>
      </h3>
      <label className="field">
        <span>Titre</span>
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <div className="row gap-s">
        <label className="field grow">
          <span>Départ</span>
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="field grow">
          <span>Retour</span>
          <input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
        </label>
      </div>

      <h3 className="section-title">
        <span>Catégories</span>
      </h3>
      <ul className="cat-editor">
        {cats.map((c, i) => (
          <li key={c.id}>
            <input className="emoji-input" value={c.emoji} onChange={(e) => patch(c.id, { emoji: e.target.value })} aria-label="Icône (emoji)" />
            <input className="grow" value={c.name} onChange={(e) => patch(c.id, { name: e.target.value })} aria-label="Nom" />
            <input type="color" value={c.color} onChange={(e) => patch(c.id, { color: e.target.value })} aria-label="Couleur" />
            <button className="btn-icon" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Monter">
              ↑
            </button>
            <button className="btn-icon" onClick={() => move(i, 1)} disabled={i === cats.length - 1} aria-label="Descendre">
              ↓
            </button>
            <button className="btn-icon danger" onClick={() => remove(c)} aria-label="Supprimer">
              ✕
            </button>
          </li>
        ))}
      </ul>
      <button
        className="btn-ghost"
        onClick={() =>
          setCats([...cats, { id: crypto.randomUUID(), isNew: true, name: '', emoji: '📍', color: '#c8402f', sort_order: cats.length + 1 }])
        }
      >
        + Nouvelle catégorie
      </button>

      <Members profiles={profiles} userId={userId} onChanged={onMembersChanged} />
    </Modal>
  );
}

/** Membres : toutes les personnes déjà connectées. L'interrupteur « Ami » leur permet de proposer des activités. */
function Members({ profiles, userId, onChanged }: { profiles: Map<string, Profile>; userId: string | null; onChanged: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Copie locale pour un retour immédiat sur l'interrupteur
  const [friends, setFriends] = useState(() => new Map([...profiles].map(([id, p]) => [id, Boolean(p.is_friend)])));
  const members = [...profiles].filter(([id]) => id !== userId);

  async function toggle(id: string, value: boolean) {
    setBusy(id);
    setError(null);
    try {
      const supabase = await getSupabase();
      check(await supabase.from('profiles').update({ is_friend: value }).eq('id', id).select('id').single());
      setFriends(new Map(friends).set(id, value));
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <h3 className="section-title">
        <span>Membres</span>
        <span className="muted">{members.length}</span>
      </h3>
      <p className="hint">
        Toutes les personnes qui se sont déjà connectées. Les <strong>amis</strong> peuvent proposer des activités, que tu
        valides ensuite. Les autres peuvent seulement voter et commenter.
      </p>
      {members.length === 0 ? (
        <p className="muted small">Personne d’autre ne s’est encore connecté.</p>
      ) : (
        <ul className="members">
          {members.map(([id, p]) => {
            const on = friends.get(id) ?? false;
            return (
              <li key={id}>
                <Avatar profile={p} size={34} />
                <span className="grow ellipsis">
                  <strong>{p.name}</strong>
                  <span className="muted small"> · {on ? 'Ami' : 'Visiteur'}</span>
                </span>
                <label className="switch" title={on ? 'Retirer le rôle ami' : 'Donner le rôle ami'}>
                  <input type="checkbox" checked={on} disabled={busy === id} onChange={(e) => toggle(id, e.target.checked)} />
                  <span className="switch-track" aria-hidden />
                  <span className="sr-only">Ami</span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
      {error && <p className="error">{error}</p>}
    </>
  );
}
