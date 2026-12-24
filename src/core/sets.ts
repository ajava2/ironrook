import { fmtClock, fmtNum } from './format';
import type { Exercise, ExerciseKind, SetType, TemplateExercise, WorkoutExercise, WorkoutSet } from './types';

export const KIND_LABEL: Record<ExerciseKind, string> = {
  strength: 'Pesas',
  rounds: 'Asaltos',
  time: 'Tiempo',
  cardio: 'Cardio',
};

/** Letra que sale en lugar del número de serie. */
export const SET_TYPES: Record<SetType, { letter: string; label: string }> = {
  warmup: { letter: 'C', label: 'Calentar' },
  failure: { letter: 'F', label: 'Al fallo' },
  drop: { letter: 'D', label: 'Dropset' },
};

/** Lo que se lee en cada fila: 1, 2, 3… sin contar las de calentamiento, o la letra de su tipo. */
export function setLabels(sets: readonly WorkoutSet[]): string[] {
  let n = 0;
  return sets.map((s) => {
    if (s.type !== 'warmup') n++;
    return s.type ? SET_TYPES[s.type].letter : String(n);
  });
}

/** Clase de un ejercicio. Si ya no está en el catálogo, se deduce de lo apuntado. */
export function kindOf(meta: Pick<Exercise, 'kind'> | undefined, sets: readonly WorkoutSet[] = []): ExerciseKind {
  if (meta) return meta.kind ?? 'strength';
  if (sets.some((s) => s.distanceKm)) return 'cardio';
  return sets.some((s) => s.seconds) ? 'time' : 'strength';
}

/** Punto de partida al añadir un ejercicio a una rutina. */
export function defaultTarget(exerciseId: string, kind: ExerciseKind, restSec = 120): TemplateExercise {
  const timed = { exerciseId, repMin: 1, repMax: 1 };
  switch (kind) {
    case 'rounds':
      return { ...timed, sets: 3, workSec: 180, restSec: 60 };
    case 'time':
      return { ...timed, sets: 3, workSec: 30, restSec: 60 };
    case 'cardio':
      return { ...timed, sets: 1, workSec: 1200, restSec: 0 };
    case 'strength':
      return { exerciseId, sets: 3, repMin: 8, repMax: 12, restSec };
  }
}

/** Minutos por kilómetro: "5:30 /km". */
export function pace(seconds: number, km: number): string {
  return `${fmtClock(seconds / km)} /km`;
}

export function describeSet(s: WorkoutSet): string {
  if (s.distanceKm) {
    return [`${fmtNum(s.distanceKm)} km`, ...(s.seconds ? [fmtClock(s.seconds), pace(s.seconds, s.distanceKm)] : [])].join(' · ');
  }
  if (s.seconds) return fmtClock(s.seconds);
  return s.weight > 0 ? `${fmtNum(s.weight)} kg × ${s.reps}` : `${s.reps} reps`;
}

/** "6 × 3:00" si todas las series duran lo mismo; si no, una a una. */
export function describeTimed(sets: readonly WorkoutSet[]): string {
  const first = sets[0];
  if (!first) return '';
  const text = describeSet(first);
  if (sets.length === 1) return text;
  return sets.every((s) => describeSet(s) === text) ? `${sets.length} × ${text}` : sets.map(describeSet).join(', ');
}

/** Lo planeado en una rutina: "3 × 8-12", "6 × 3:00" o "20:00 · 5 km". */
export function describeTarget(e: TemplateExercise): string {
  if (e.workSec === undefined) return `${e.sets} × ${e.repMin === e.repMax ? e.repMin : `${e.repMin}-${e.repMax}`}`;
  const time = e.sets > 1 ? `${e.sets} × ${fmtClock(e.workSec)}` : fmtClock(e.workSec);
  return e.distanceKm ? `${time} · ${fmtNum(e.distanceKm)} km` : time;
}

export function timedTotals(exercises: readonly WorkoutExercise[]): { seconds: number; km: number } {
  let seconds = 0;
  let km = 0;
  for (const ex of exercises)
    for (const s of ex.sets) {
      if (!s.done) continue;
      seconds += s.seconds ?? 0;
      km += s.distanceKm ?? 0;
    }
  return { seconds, km };
}
