import { formatLong } from '../../core/dates';
import { fmtNum, plural } from '../../core/format';
import { sessionStats } from '../../core/session';
import { describeSet, describeTimed, kindOf, timedTotals } from '../../core/sets';
import type { Workout } from '../../core/types';
import { EXERCISE_MAP, exerciseName } from '../../data/catalog';
import { IconTrash } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';

export function workoutSummary(w: Workout): string {
  const s = sessionStats(w);
  const { km } = timedTotals(w.exercises);
  let sets = 0;
  let rounds = 0;
  for (const ex of w.exercises) {
    const kind = kindOf(EXERCISE_MAP.get(ex.exerciseId), ex.sets);
    const done = ex.sets.filter((x) => x.done).length;
    if (kind === 'rounds') rounds += done;
    else if (kind !== 'cardio') sets += done;
  }
  return [
    rounds > 0 ? plural(rounds, 'asalto', 'asaltos') : '',
    sets > 0 ? plural(sets, 'serie', 'series') : '',
    s.tonnage > 0 ? `${fmtNum(s.tonnage)} kg` : '',
    km > 0 ? `${fmtNum(km)} km` : '',
    `${s.minutes} min`,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function WorkoutDetailSheet({ workout, onDelete, onClose }: { workout: Workout; onDelete: () => void; onClose: () => void }) {
  return (
    <Sheet title={workout.name} onClose={onClose}>
      <p className="muted small" style={{ marginBottom: 'var(--sp-3)' }}>
        {formatLong(workout.date)} · {workoutSummary(workout)}
      </p>
      {workout.exercises.map((ex, i) => {
        const done = ex.sets.filter((s) => s.done);
        return (
          <div key={i} className="detail-ex">
            <div className="title">{exerciseName(ex.exerciseId)}</div>
            <ol>
              {done.some((s) => s.reps > 0) ? done.map((s, j) => <li key={j}>{describeSet(s)}</li>) : <li>{describeTimed(done)}</li>}
            </ol>
          </div>
        );
      })}
      <button className="btn btn-danger btn-block" style={{ marginTop: 'var(--sp-3)' }} onClick={onDelete}>
        <IconTrash size={18} /> Borrar entreno
      </button>
    </Sheet>
  );
}
