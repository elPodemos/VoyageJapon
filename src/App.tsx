import { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import { useAppData } from './lib/data';
import { useAuth } from './lib/auth';
import { useTheme } from './lib/theme';
import { getSupabase } from './lib/supabase';
import { tripStatus } from './lib/format';
import { isPending, type Accommodation, type Activity } from './types';
import { useCityBackfill } from './lib/cityBackfill';
import { MapView, type Bounds, type FocusRequest, type Selection } from './components/MapView';
import { ActivityList } from './components/ActivityList';
import { ActivityDetail, HotelDetail } from './components/Details';

// Écrans d'administration : chargés seulement quand on les ouvre (les visiteurs ne les téléchargent jamais)
const ActivityForm = lazy(() => import('./components/Forms').then((m) => ({ default: m.ActivityForm })));
const HotelForm = lazy(() => import('./components/Forms').then((m) => ({ default: m.HotelForm })));
const RouteEditor = lazy(() => import('./components/RouteEditor').then((m) => ({ default: m.RouteEditor })));
const SettingsPanel = lazy(() => import('./components/SettingsPanel').then((m) => ({ default: m.SettingsPanel })));
import { Sheet, useIsDesktop, type Snap } from './components/Sheet';
import { AppearanceMenu } from './components/AppearanceMenu';
import { UserMenu } from './components/UserMenu';
import { FilterBar } from './components/FilterBar';
import { cityOf, hidesHotels, matchesFilters, NO_CITY, NO_FILTERS, normalize, type Filters } from './lib/filters';

type Editing = { kind: 'activity'; item: Activity | null } | { kind: 'hotel'; item: Accommodation | null } | { kind: 'settings' } | null;

export default function App() {
  const { session, isAdmin, signIn, signOut } = useAuth();
  const { data, error, loading, reload } = useAppData(session?.access_token ?? null);
  const userId = session?.user?.id ?? null;
  const isFriend = Boolean(userId && data.profiles.get(userId)?.is_friend);
  const canSuggest = !isAdmin && isFriend;
  const { mode, pref, setPref, theme, setTheme } = useTheme();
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
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);

  const categories = useMemo(() => new Map(data.categories.map((c) => [c.id, c])), [data.categories]);
  const visibleActivities = useMemo(
    () => data.activities.filter((a) => matchesFilters(a, filters, categories)),
    [data.activities, filters, categories],
  );
  // Hébergements : masqués si filtre catégorie / importance, sinon filtrés par la recherche (comme la liste)
  const visibleHotels = useMemo(() => {
    if (hidesHotels(filters)) return [];
    const q = normalize(filters.query.trim());
    return q ? data.accommodations.filter((h) => normalize(h.name).includes(q)) : data.accommodations;
  }, [data.accommodations, filters]);
  const savedRouteIds = useMemo(
    () =>
      data.activities
        .filter((a) => a.route_position != null)
        .sort((a, b) => a.route_position! - b.route_position!)
        .map((a) => a.id),
    [data.activities],
  );
  const routeIds = routeEdit ?? savedRouteIds;
  const approvedActivities = useMemo(() => data.activities.filter((a) => !isPending(a)), [data.activities]);
  const voteCounts = useMemo(() => {
    const m = new Map<string, number>();
    data.votes.forEach((v) => m.set(v.activity_id, (m.get(v.activity_id) ?? 0) + 1));
    return m;
  }, [data.votes]);
  // Villes connues, de la plus fournie à la moins fournie
  const cities = useMemo(() => {
    const m = new Map<string, number>();
    approvedActivities.forEach((a) => cityOf(a) !== NO_CITY && m.set(cityOf(a), (m.get(cityOf(a)) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'));
  }, [approvedActivities]);
  const cityProgress = useCityBackfill(isAdmin && !loading, data.activities, () => void reload());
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
    const supabase = await getSupabase();
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) return alert(error.message);
    setSelected(null);
    await reload();
  }

  async function toggleVote(activityId: string, voted: boolean) {
    const supabase = await getSupabase();
    const { error } = voted
      ? await supabase.from('activity_votes').delete().eq('activity_id', activityId).eq('user_id', userId!)
      : await supabase.from('activity_votes').insert({ activity_id: activityId });
    if (error) throw new Error(error.message);
    await reload();
  }

  async function approve(a: Activity) {
    const supabase = await getSupabase();
    const { error } = await supabase.from('activities').update({ status: 'approved' }).eq('id', a.id);
    if (error) return alert(error.message);
    await reload();
  }

  function zoomCity(city: string) {
    const pts = approvedActivities.filter((a) => cityOf(a) === city).map((a) => [a.lng, a.lat] as [number, number]);
    setFocus({ points: pts, key: Date.now() });
    setOnlyVisible(true);
    if (!isDesktop) setSnap('peek');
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
        activities={approvedActivities}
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
        userId={userId}
        votes={data.votes.filter((v) => v.activity_id === selActivity.id)}
        suggester={selActivity.suggested_by ? data.profiles.get(selActivity.suggested_by) : undefined}
        onBack={() => setSelected(null)}
        onEdit={() => setEditing({ kind: 'activity', item: selActivity })}
        onDelete={() => remove('activities', selActivity.id, selActivity.name)}
        onToggleVote={(voted) => toggleVote(selActivity.id, voted)}
        onApprove={() => approve(selActivity)}
        onWithdraw={() => remove('activities', selActivity.id, selActivity.name)}
        onRequireLogin={() => void signIn()}
        onCommentsChanged={() => void reload()}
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
        activities={visibleActivities}
        totalCount={data.activities.length}
        filters={filters}
        filterBar={<FilterBar filters={filters} setFilters={setFilters} categories={data.categories} cities={cities} />}
        voteCounts={voteCounts}
        commentCounts={data.commentCounts}
        cities={cities}
        onZoomCity={zoomCity}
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
        activities={routeEdit ? approvedActivities : visibleActivities}
        routeActivities={approvedActivities}
        categories={categories}
        accommodations={visibleHotels}
        routeIds={routeIds}
        showRoute={showRoute || routeEdit != null}
        selected={selected}
        mode={mode}
        theme={theme}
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
                {status.kind === 'before' && (
                  <>
                    <strong>J-{status.days}</strong> <span>{status.total} jours de voyage</span>
                  </>
                )}
                {status.kind === 'during' && (
                  <>
                    <strong>Jour {status.day}</strong> <span>sur {status.total}</span>
                  </>
                )}
                {status.kind === 'after' && (
                  <>
                    <strong>おかえり</strong> <span>Bon retour</span>
                  </>
                )}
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
          <AppearanceMenu theme={theme} setTheme={setTheme} pref={pref} setPref={setPref} />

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
          {canSuggest && (
            <button className="btn-add" onClick={() => setEditing({ kind: 'activity', item: null })} aria-label="Proposer une activité" title="Proposer une activité">
              ＋
            </button>
          )}
          <UserMenu
            session={session}
            isAdmin={isAdmin}
            isFriend={isFriend}
            onSignIn={() => void signIn()}
            onSignOut={() => void signOut()}
            onOpenSettings={() => setEditing({ kind: 'settings' })}
          />
        </div>
      </header>

      {cityProgress && (
        <div className="banner">
          <span>
            Calcul des villes : {cityProgress.done} / {cityProgress.total}
          </span>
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
        <Suspense fallback={<p className="empty">Chargement…</p>}>{loading ? <p className="empty">Chargement…</p> : panel}</Suspense>
      </Sheet>

      <Suspense fallback={null}>

      {editing?.kind === 'activity' && (
        <ActivityForm
          initial={editing.item}
          categories={data.categories}
          maxRoutePosition={maxRoutePosition}
          suggestBy={canSuggest ? userId : null}
          onClose={() => setEditing(null)}
          onSaved={(id) => afterSave({ type: 'activity', id })}
        />
      )}
      {editing?.kind === 'hotel' && (
        <HotelForm initial={editing.item} onClose={() => setEditing(null)} onSaved={(id) => afterSave({ type: 'hotel', id })} />
      )}
      {editing?.kind === 'settings' && data.settings && (
        <SettingsPanel
          settings={data.settings}
          categories={data.categories}
          usage={usage}
          profiles={data.profiles}
          userId={userId}
          onMembersChanged={() => void reload()}
          onClose={() => setEditing(null)}
          onSaved={() => afterSave(null)}
        />
      )}
      </Suspense>
    </div>
  );
}
