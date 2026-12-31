import { fmtNum, plural } from '../../core/format';
import { sessionStats } from '../../core/session';
import { kindOf, timedTotals } from '../../core/sets';
import type { Workout } from '../../core/types';
import { EXERCISE_MAP } from '../../data/catalog';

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
