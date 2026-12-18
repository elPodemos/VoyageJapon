import { useCallback, useMemo, useState } from 'react';
import { useAppData } from './lib/data';
import { useAuth, wantsAdminLogin } from './lib/auth';
import { useTheme } from './lib/theme';
import { supabase } from './lib/supabase';
import { tripStatus } from './lib/format';
import type { Accommodation, Activity } from './types';
import { MapView, type Bounds, type FocusRequest, type Selection } from './components/MapView';
import { ActivityList } from './components/ActivityList';
import { ActivityDetail, HotelDetail } from './components/Details';
import { ActivityForm, HotelForm } from './components/Forms';
import { RouteEditor } from './components/RouteEditor';
import { SettingsPanel } from './components/SettingsPanel';
import { Sheet, useIsDesktop, type Snap } from './components/Sheet';

type Editing = { kind: 'activity'; item: Activity | null } | { kind: 'hotel'; item: Accommodation | null } | { kind: 'settings' } | null;

export default function App() {
  const { data, error, loading, reload } = useAppData();
  const { session, isAdmin, signIn, signOut } = useAuth();
  const { mode, pref, cycle } = useTheme();
  const isDesktop = useIsDesktop();

  const [selected, setSelected] = useState<Selection>(null);
  const [focus, setFocus] = useState<FocusRequest | null>(null);
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [onlyVisible, setOnlyVisible] = useState(true);
  const [showRoute, setShowRoute] = useState(false);
  const [routeEdit, setRouteEdit] = useState<string[] | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const [addMenu, setAddMenu] = useState(false);
  const [snap, setSnap] = useState<Snap>('peek');
  const [bannerClosed, setBannerClosed] = useState(false);

  const categories = useMemo(() => new Map(data.categories.map((c) => [c.id, c])), [data.categories]);
  const savedRouteIds = useMemo(
    () =>
      data.activities
        .filter((a) => a.route_position != null)
        .sort((a, b) => a.route_position! - b.route_position!)
        .map((a) => a.id),
    [data.activities],
  );
  const routeIds = routeEdit ?? savedRouteIds;
  const maxRoutePosition = data.activities.reduce((m, a) => Math.max(m, a.route_position ?? 0), 0);
  const usage = useMemo(() => {
    const m = new Map<string, number>();
    data.activities.forEach((a) => a.category_id && m.set(a.category_id, (m.get(a.category_id) ?? 0) + 1));
    return m;
  }, [data.activities]);

  const inset = useMemo(
    () => (isDesktop ? { left: 430, bottom: 0 } : { left: 0, bottom: snap === 'peek' ? 96 : Math.round(window.innerHeight * 0.5) }),
    [isDesktop, snap],
  );

  const select = useCallback(
    (sel: Selection, center = false) => {
      setSelected(sel);
      if (!sel) return;
      if (!isDesktop) setSnap((s) => (s === 'peek' ? 'half' : s));
      if (center) {
        const item = sel.type === 'activity' ? data.activities.find((a) => a.id === sel.id) : data.accommodations.find((h) => h.id === sel.id);
        if (item) setFocus({ lat: item.lat, lng: item.lng, key: Date.now() });
      }
    },
    [isDesktop, data.activities, data.accommodations],
  );

  const selActivity = selected?.type === 'activity' ? data.activities.find((a) => a.id === selected.id) : undefined;
  const selHotel = selected?.type === 'hotel' ? data.accommodations.find((h) => h.id === selected.id) : undefined;

  async function remove(table: 'activities' | 'accommodations', id: string, name: string) {
    if (!confirm(`Supprimer « ${name} » ?`)) return;
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) return alert(error.message);
    setSelected(null);
    await reload();
  }

  const afterSave = async (sel: Selection) => {
    setEditing(null);
    await reload();
    if (sel) select(sel, true);
  };

  const status = data.settings ? tripStatus(data.settings.trip_start, data.settings.trip_end) : null;

  // ---------- Contenu du panneau ----------
  let panel;
  if (routeEdit) {
    panel = (
      <RouteEditor
        activities={data.activities}
        categories={categories}
        routeIds={routeEdit}
        onPreview={setRouteEdit}
        onClose={() => setRouteEdit(null)}
        onSaved={async () => {
          await reload();
          setRouteEdit(null);
          setShowRoute(true);
        }}
      />
    );
  } else if (selActivity) {
    const step = savedRouteIds.indexOf(selActivity.id);
    panel = (
      <ActivityDetail
        activity={selActivity}
        category={selActivity.category_id ? categories.get(selActivity.category_id) : undefined}
        step={step >= 0 ? step + 1 : null}
        isAdmin={isAdmin}
        onBack={() => setSelected(null)}
        onEdit={() => setEditing({ kind: 'activity', item: selActivity })}
        onDelete={() => remove('activities', selActivity.id, selActivity.name)}
      />
    );
  } else if (selHotel) {
    panel = (
      <HotelDetail
        hotel={selHotel}
        isAdmin={isAdmin}
        onBack={() => setSelected(null)}
        onEdit={() => setEditing({ kind: 'hotel', item: selHotel })}
        onDelete={() => remove('accommodations', selHotel.id, selHotel.name)}
      />
    );
  } else {
    panel = (
      <ActivityList
        activities={data.activities}
        accommodations={data.accommodations}
        categories={categories}
        routeIds={savedRouteIds}
        bounds={bounds}
        onlyVisible={onlyVisible}
        setOnlyVisible={setOnlyVisible}
        onSelectActivity={(a) => select({ type: 'activity', id: a.id }, true)}
        onSelectHotel={(h) => select({ type: 'hotel', id: h.id }, true)}
      />
    );
  }

  return (
    <div className="app">
      <MapView
        activities={data.activities}
        categories={categories}
        accommodations={data.accommodations}
        routeIds={routeIds}
        showRoute={showRoute || routeEdit != null}
        selected={selected}
        mode={mode}
        inset={inset}
        focus={focus}
        onSelect={(s) => select(s)}
        onBoundsChange={setBounds}
      />

      <header className="topbar">
        <div className="brand">
          <span className="hanko" aria-hidden>
            旅
          </span>
          <div className="brand-text">
            <h1>{data.settings?.trip_title ?? 'Voyage au Japon'}</h1>
            {status && (
              <span className="countdown">
                {status.kind === 'before' && `J-${status.days} · ${status.total} jours`}
                {status.kind === 'during' && `Jour ${status.day} / ${status.total}`}
                {status.kind === 'after' && 'おかえり · Bon retour'}
              </span>
            )}
          </div>
        </div>

        <div className="actions">
          <button
            className={'btn-tool' + (showRoute ? ' active' : '')}
            onClick={() => setShowRoute(!showRoute)}
            aria-pressed={showRoute}
            title="Afficher / masquer le tracé"
            disabled={routeIds.length < 2 && !routeEdit}
          >
            <span className="kanji">線</span>
            <span className="label">Tracé</span>
          </button>
          <button className="btn-tool" onClick={cycle} title={`Thème : ${pref === 'auto' ? 'automatique' : pref === 'light' ? 'clair' : 'sombre'}`}>
            <span className="kanji">{pref === 'auto' ? '◐' : pref === 'light' ? '☀' : '☾'}</span>
          </button>

          {isAdmin && (
            <>
              <button
                className={'btn-tool' + (routeEdit ? ' active' : '')}
                onClick={() => {
                  setSelected(null);
                  setRouteEdit(routeEdit ? null : savedRouteIds);
                  if (!isDesktop) setSnap('half');
                }}
                title="Modifier l’ordre du tracé"
              >
                <span className="kanji">順</span>
                <span className="label">Ordre</span>
              </button>
              <button className="btn-tool" onClick={() => setEditing({ kind: 'settings' })} title="Paramètres">
                <span className="kanji">⚙</span>
              </button>
              <div className="add-wrap">
                <button className="btn-add" onClick={() => setAddMenu(!addMenu)} aria-expanded={addMenu} aria-label="Ajouter">
                  ＋
                </button>
                {addMenu && (
                  <div className="add-menu" onClick={() => setAddMenu(false)}>
                    <button onClick={() => setEditing({ kind: 'activity', item: null })}>📍 Activité</button>
                    <button onClick={() => setEditing({ kind: 'hotel', item: null })}>🏨 Hébergement</button>
                  </div>
                )}
              </div>
            </>
          )}
          {!session && wantsAdminLogin() && (
            <button className="btn-primary small" onClick={signIn}>
              Connexion
            </button>
          )}
        </div>
      </header>

      {session && !isAdmin && (
        <div className="banner">
          Ce compte ({session.user.email}) n’est pas admin.{' '}
          <button className="btn-ghost" onClick={signOut}>
            Se déconnecter
          </button>
        </div>
      )}
      {error && !bannerClosed && (
        <div className="banner error">
          <span>{error}</span>
          <button className="btn-icon" onClick={() => setBannerClosed(true)} aria-label="Fermer">
            ✕
          </button>
        </div>
      )}

      <Sheet snap={snap} setSnap={setSnap} isDesktop={isDesktop}>
        {loading ? <p className="empty">Chargement…</p> : panel}
      </Sheet>

      {editing?.kind === 'activity' && (
        <ActivityForm
          initial={editing.item}
          categories={data.categories}
          maxRoutePosition={maxRoutePosition}
          mode={mode}
          onClose={() => setEditing(null)}
          onSaved={(id) => afterSave({ type: 'activity', id })}
        />
      )}
      {editing?.kind === 'hotel' && (
        <HotelForm initial={editing.item} mode={mode} onClose={() => setEditing(null)} onSaved={(id) => afterSave({ type: 'hotel', id })} />
      )}
      {editing?.kind === 'settings' && data.settings && (
        <SettingsPanel
          settings={data.settings}
          categories={data.categories}
          usage={usage}
          onClose={() => setEditing(null)}
          onSaved={() => afterSave(null)}
          onSignOut={() => {
            setEditing(null);
            void signOut();
          }}
        />
      )}
    </div>
  );
}
