import { startOfWeek } from './dates';
import { completedSets, estimate1RM, isLogged, isSetPR, setVolume } from './oneRepMax';
import type { Exercise, ISODate, MuscleGroup, Workout, WorkoutSet } from './types';

export type Catalog = ReadonlyMap<string, Exercise>;

export const LOWER_BODY: ReadonlySet<MuscleGroup> = new Set(['quads', 'hamstrings', 'glutes', 'adductors', 'calves']);

/**
 * Serie efectiva = completada y con al menos el 50 % del peso máximo usado ese día en el
 * ejercicio. Es un filtro barato para no contar series de aproximación como volumen real.
 */
export function effectiveSets(sets: readonly WorkoutSet[]): WorkoutSet[] {
  const done = completedSets(sets);
  const top = done.reduce((m, s) => Math.max(m, s.weight), 0);
  return done.filter((s) => top === 0 || s.weight >= top * 0.5);
}

export interface VolumeSummary {
  sets: number;
  tonnage: number;
}

export function workoutVolume(workout: Workout, catalog: Catalog, groups: ReadonlySet<MuscleGroup> | 'all'): VolumeSummary {
  let sets = 0;
  let tonnage = 0;
  for (const ex of workout.exercises) {
    const meta = catalog.get(ex.exerciseId);
    if (groups !== 'all' && !(meta && groups.has(meta.primary))) continue;
    const eff = effectiveSets(ex.sets);
    sets += eff.length;
    tonnage += eff.reduce((acc, s) => acc + setVolume(s), 0);
  }
  return { sets, tonnage };
}

export interface WeeklyVolume extends VolumeSummary {
  weekStart: ISODate;
}

export function weeklyVolume(
  workouts: readonly Workout[],
  catalog: Catalog,
  groups: ReadonlySet<MuscleGroup> | 'all' = LOWER_BODY,
): WeeklyVolume[] {
  const byWeek = new Map<ISODate, VolumeSummary>();
  for (const w of workouts) {
    const week = startOfWeek(w.date);
    const acc = byWeek.get(week) ?? { sets: 0, tonnage: 0 };
    const v = workoutVolume(w, catalog, groups);
    byWeek.set(week, { sets: acc.sets + v.sets, tonnage: acc.tonnage + v.tonnage });
  }
  return [...byWeek.entries()]
    .map(([weekStart, v]) => ({ weekStart, ...v }))
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart));
}

export interface E1RMPoint {
  date: ISODate;
  e1rm: number;
  weight: number;
  reps: number;
}

/** Mejor serie (por e1RM) de cada sesión en la que aparece el ejercicio. */
export function e1rmHistory(workouts: readonly Workout[], exerciseId: string): E1RMPoint[] {
  const points: E1RMPoint[] = [];
  for (const w of workouts) {
    for (const ex of w.exercises) {
      if (ex.exerciseId !== exerciseId) continue;
      let best: E1RMPoint | undefined;
      for (const s of completedSets(ex.sets)) {
        const e = estimate1RM(s);
        if (!best || e > best.e1rm) best = { date: w.date, e1rm: e, weight: s.weight, reps: s.reps };
      }
      if (best) points.push(best);
    }
  }
  return points.sort((a, b) => a.date.localeCompare(b.date));
}

export interface PersonalRecord {
  exerciseId: string;
  bestE1RM: number;
  bestE1RMDate: ISODate;
  /** Primera sesión con el ejercicio: es la referencia, no un récord. */
  firstDate: ISODate;
  bestWeight: number;
  bestSessionVolume: number;
}

export function personalRecords(workouts: readonly Workout[]): Map<string, PersonalRecord> {
  const records = new Map<string, PersonalRecord>();
  for (const w of workouts) {
    for (const ex of w.exercises) {
      const done = completedSets(ex.sets);
      if (done.length === 0) continue;
      const rec = records.get(ex.exerciseId) ?? {
        exerciseId: ex.exerciseId,
        bestE1RM: 0,
        bestE1RMDate: w.date,
        firstDate: w.date,
        bestWeight: 0,
        bestSessionVolume: 0,
      };
      for (const s of done) {
        const e = estimate1RM(s);
        if (e > rec.bestE1RM) {
          rec.bestE1RM = e;
          rec.bestE1RMDate = w.date;
        }
        rec.bestWeight = Math.max(rec.bestWeight, s.weight);
      }
      rec.bestSessionVolume = Math.max(
        rec.bestSessionVolume,
        done.reduce((acc, s) => acc + setVolume(s), 0),
      );
      records.set(ex.exerciseId, rec);
    }
  }
  return records;
}

/** Ejercicios cuyo mejor resultado se ha superado desde `since`. La primera sesión no cuenta como récord. */
export function recordsSince(records: ReadonlyMap<string, PersonalRecord>, since: ISODate): PersonalRecord[] {
  return [...records.values()].filter((r) => r.bestE1RMDate >= since && r.bestE1RMDate > r.firstDate);
}

/** Ejercicios de un entreno en los que alguna serie supera las marcas de antes. */
export function brokenRecords(w: Workout, before: ReadonlyMap<string, PersonalRecord>): string[] {
  return [...new Set(w.exercises.filter((ex) => ex.sets.some((s) => isSetPR(s, before.get(ex.exerciseId)))).map((ex) => ex.exerciseId))];
}

/** Última vez que se hizo el ejercicio: series completadas, para el "Anterior: 100 kg × 8". */
export function previousSets(
  workouts: readonly Workout[],
  exerciseId: string,
  excludeWorkoutId?: string,
): WorkoutSet[] {
  const sorted = [...workouts]
    .filter((w) => w.id !== excludeWorkoutId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.startedAt - a.startedAt);
  for (const w of sorted) {
    const ex = w.exercises.find((e) => e.exerciseId === exerciseId);
    const done = ex ? ex.sets.filter(isLogged) : [];
    if (done.length > 0) return done;
  }
  return [];
}

/** Ejercicios de pesas con más sesiones, de más a menos. Con el mismo número, primero el más reciente. */
export function mostTrained(workouts: readonly Workout[]): string[] {
  const seen = new Map<string, { sessions: number; last: ISODate }>();
  for (const w of workouts) {
    for (const id of new Set(w.exercises.filter((ex) => completedSets(ex.sets).some((s) => s.weight > 0)).map((ex) => ex.exerciseId))) {
      const x = seen.get(id);
      seen.set(id, { sessions: (x?.sessions ?? 0) + 1, last: x && x.last > w.date ? x.last : w.date });
    }
  }
  return [...seen.entries()]
    .sort(([a, x], [b, y]) => y.sessions - x.sessions || y.last.localeCompare(x.last) || a.localeCompare(b))
    .map(([id]) => id);
}

/** Minutos de trabajo por semana en los ejercicios que van por tiempo (boxeo, cardio, planchas). */
export function weeklyMinutes(workouts: readonly Workout[]): { weekStart: ISODate; minutes: number }[] {
  const byWeek = new Map<ISODate, number>();
  for (const w of workouts) {
    const sec = w.exercises.reduce((n, ex) => n + ex.sets.reduce((m, s) => m + (s.done ? (s.seconds ?? 0) : 0), 0), 0);
    if (sec > 0) byWeek.set(startOfWeek(w.date), (byWeek.get(startOfWeek(w.date)) ?? 0) + sec);
  }
  return [...byWeek.entries()]
    .map(([weekStart, sec]) => ({ weekStart, minutes: Math.round(sec / 60) }))
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart));
}
