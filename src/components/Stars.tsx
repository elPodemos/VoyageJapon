import { PRIORITIES, priorityLabel, type Priority } from '../types';

/** Affichage : ★★★☆☆ (étoiles pleines colorées, vides estompées) */
export function Stars({ value, size = 'm' }: { value: Priority; size?: 's' | 'm' }) {
  return (
    <span className={`stars-row size-${size} v${value}`} role="img" aria-label={`${value} sur 5 : ${priorityLabel(value)}`} title={priorityLabel(value)}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= value ? 'on' : 'off'} aria-hidden>
          ★
        </span>
      ))}
    </span>
  );
}

/** Saisie : 5 étoiles cliquables + libellé du niveau */
export function StarPicker({ value, onChange }: { value: Priority; onChange: (p: Priority) => void }) {
  return (
    <div className="star-picker">
      <div className="star-buttons" role="radiogroup" aria-label="Importance">
        {PRIORITIES.slice()
          .reverse()
          .map((p) => (
            <button
              type="button"
              key={p.value}
              role="radio"
              aria-checked={p.value === value}
              aria-label={`${p.value} étoile${p.value > 1 ? 's' : ''} : ${p.label}`}
              className={p.value <= value ? 'on' : 'off'}
              onClick={() => onChange(p.value)}
            >
              ★
            </button>
          ))}
      </div>
      <span className="star-label">{priorityLabel(value)}</span>
    </div>
  );
}
