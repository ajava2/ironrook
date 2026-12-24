import { formatLong } from '../../core/dates';
import { fmtNum, plural } from '../../core/format';
import { sessionStats } from '../../core/session';
import type { Workout } from '../../core/types';
import { exerciseName } from '../../data/catalog';
import { IconTrash } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';

export function workoutSummary(w: Workout): string {
  const s = sessionStats(w);
  return [plural(s.sets, 'serie', 'series'), s.tonnage > 0 ? `${fmtNum(s.tonnage)} kg` : '', `${s.minutes} min`]
    .filter(Boolean)
    .join(' · ');
}

export function WorkoutDetailSheet({ workout, onDelete, onClose }: { workout: Workout; onDelete: () => void; onClose: () => void }) {
  return (
    <Sheet title={workout.name} onClose={onClose}>
      <p className="muted small" style={{ marginBottom: 'var(--sp-3)' }}>
        {formatLong(workout.date)} · {workoutSummary(workout)}
      </p>
      {workout.exercises.map((ex, i) => (
        <div key={i} className="detail-ex">
          <div className="title">{exerciseName(ex.exerciseId)}</div>
          <ol>
            {ex.sets
              .filter((s) => s.done)
              .map((s, j) => (
                <li key={j}>
                  {fmtNum(s.weight)} kg × {s.reps}
                </li>
              ))}
          </ol>
        </div>
      ))}
      <button className="btn btn-danger btn-block" style={{ marginTop: 'var(--sp-3)' }} onClick={onDelete}>
        <IconTrash size={18} /> Borrar entreno
      </button>
    </Sheet>
  );
}
