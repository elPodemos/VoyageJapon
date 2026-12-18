import { useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Activity, Category } from '../types';
import { getSupabase } from '../lib/supabase';

interface Props {
  activities: Activity[];
  categories: Map<string, Category>;
  routeIds: string[];
  onPreview: (ids: string[]) => void;
  onClose: () => void;
  onSaved: () => void;
}

/** Ordre du tracé : glisser-déposer. Les activités hors tracé = « idées ». */
export function RouteEditor({ activities, categories, routeIds, onPreview, onClose, onSaved }: Props) {
  const [ids, setIds] = useState<string[]>(routeIds);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const byId = new Map(activities.map((a) => [a.id, a]));
  const others = activities.filter((a) => !ids.includes(a.id)).sort((a, b) => a.name.localeCompare(b.name, 'fr'));

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const update = (next: string[]) => {
    setIds(next);
    onPreview(next);
  };

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (over && active.id !== over.id) {
      update(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
    }
  }

  async function save() {
    setSaving(true);
    setError(null);
    const supabase = await getSupabase();
    const { error } = await supabase.rpc('set_route_order', { ids });
    if (error) {
      setError(error.message);
      setSaving(false);
    } else onSaved();
  }

  return (
    <div className="route-editor">
      <div className="detail-top">
        <button className="btn-ghost" onClick={onClose}>
          ← Annuler
        </button>
        <button className="btn-primary" onClick={save} disabled={saving}>
          {saving ? '…' : 'Enregistrer l’ordre'}
        </button>
      </div>
      {error && <p className="error">{error}</p>}

      <h3 className="section-title">
        <span>行程 · Ordre du tracé</span>
        <span className="muted">{ids.length}</span>
      </h3>
      {ids.length === 0 && <p className="empty">Ajoute des activités depuis la liste ci-dessous.</p>}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ol className="sortable">
            {ids.map((id, i) => {
              const a = byId.get(id);
              if (!a) return null;
              return (
                <SortableRow
                  key={id}
                  id={id}
                  step={i + 1}
                  activity={a}
                  category={a.category_id ? categories.get(a.category_id) : undefined}
                  onRemove={() => update(ids.filter((x) => x !== id))}
                />
              );
            })}
          </ol>
        </SortableContext>
      </DndContext>

      <h3 className="section-title">
        <span>アイデア · Non planifiées</span>
        <span className="muted">{others.length}</span>
      </h3>
      <ul className="sortable">
        {others.map((a) => {
          const c = a.category_id ? categories.get(a.category_id) : undefined;
          return (
            <li key={a.id} className="route-row">
              <span className="item-emoji small" style={{ ['--pin-color' as string]: c?.color ?? '#6b5e50' }}>
                {c?.emoji ?? '📍'}
              </span>
              <span className="grow ellipsis">{a.name}</span>
              <button className="btn-icon" onClick={() => update([...ids, a.id])} aria-label={`Ajouter ${a.name} au tracé`}>
                ＋
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SortableRow({ id, step, activity, category, onRemove }: { id: string; step: number; activity: Activity; category?: Category; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <li
      ref={setNodeRef}
      className={'route-row' + (isDragging ? ' dragging' : '')}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button className="drag-handle" {...attributes} {...listeners} aria-label="Déplacer">
        ⠿
      </button>
      <span className="item-step">{step}</span>
      <span className="item-emoji small" style={{ ['--pin-color' as string]: category?.color ?? '#6b5e50' }}>
        {category?.emoji ?? '📍'}
      </span>
      <span className="grow ellipsis">{activity.name}</span>
      <button className="btn-icon" onClick={onRemove} aria-label={`Retirer ${activity.name} du tracé`}>
        −
      </button>
    </li>
  );
}
