import { describeDays, daysOf } from '../../core/templates';
import { exerciseName } from '../../data/catalog';
import { STARTERS } from '../../data/starters';
import { IconPlus } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { useSaveRoutines } from './useSaveRoutines';

/** Rutinas típicas ya montadas. Se añaden a las del usuario y desde ahí se cambian como cualquier otra. */
export function StartersSheet({ onClose }: { onClose: () => void }) {
  const saveRoutines = useSaveRoutines();
  return (
    <Sheet title="Rutinas típicas" onClose={onClose}>
      <div className="col">
        <p className="small muted">Elige una para empezar. Luego puedes cambiarle los ejercicios, los días y las series.</p>
        {STARTERS.map((s) => (
          <section key={s.name} className="card inset col" aria-label={s.name}>
            <div>
              <div className="title">{s.name}</div>
              <p className="small muted">{s.text}</p>
            </div>
            {s.routines.map((r) => (
              <p key={r.name} className="small faint">
                <span className="strong muted">
                  {r.name}
                  {daysOf(r).length > 0 && ` · ${describeDays(daysOf(r))}`}
                </span>
                <br />
                {r.exercises.map((e) => exerciseName(e.exerciseId)).join(', ')}
              </p>
            ))}
            <button
              className="btn"
              aria-label={`Añadir ${s.name}`}
              onClick={() => {
                onClose();
                void saveRoutines(s.routines);
              }}
            >
              <IconPlus size={18} /> Añadir a mis rutinas
            </button>
          </section>
        ))}
      </div>
    </Sheet>
  );
}
