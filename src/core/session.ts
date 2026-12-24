import { uid } from './id';
import { isLogged } from './oneRepMax';
import type { ISODate, TemplateExercise, Workout, WorkoutExercise, WorkoutSet, WorkoutTemplate } from './types';
import { previousSets } from './volume';

/**
 * Prepara las series de un ejercicio copiando peso y reps de la última sesión: lo normal es
 * repetir o subir un poco, así que el caso común es pulsar ✓ sin teclear nada.
 * En los que van por tiempo manda la rutina: un asalto dura lo que dice el plan, no lo de la última vez.
 */
export function prefillSets(
  te: Pick<TemplateExercise, 'exerciseId' | 'sets' | 'repMin' | 'workSec' | 'distanceKm'>,
  history: readonly Workout[],
): WorkoutSet[] {
  if (te.workSec !== undefined) {
    const set: WorkoutSet = { weight: 0, reps: 0, seconds: te.workSec, done: false };
    if (te.distanceKm) set.distanceKm = te.distanceKm;
    return Array.from({ length: te.sets }, () => ({ ...set }));
  }
  // La rutina cuenta series de trabajo: el calentamiento de la última vez no ocupa su sitio.
  const prev = previousSets(history, te.exerciseId).filter((s) => s.type !== 'warmup');
  return Array.from({ length: te.sets }, (_, i) => {
    const ref = prev[i] ?? prev.at(-1);
    return { weight: ref?.weight ?? 0, reps: ref?.reps ?? te.repMin, done: false };
  });
}

/** Ejercicio añadido sobre la marcha: repite lo que hiciste la última vez, o el punto de partida de su clase. */
export function newWorkoutExercise(target: TemplateExercise, history: readonly Workout[]): WorkoutExercise {
  const { exerciseId, restSec, workSec } = target;
  const prev = workSec === undefined ? [] : previousSets(history, exerciseId).filter((s) => s.seconds);
  const sets = prev.length > 0 ? prev.map((s) => ({ ...s, done: false, completedAt: undefined })) : prefillSets(target, history);
  return { exerciseId, restSec, sets };
}

/** Lo que hace falta para empezar: una rutina, o un entreno pasado convertido en una. */
export type WorkoutPlan = Pick<WorkoutTemplate, 'name' | 'exercises' | 'focus'> & { id?: string };

export function createWorkout(
  template: WorkoutPlan | undefined,
  history: readonly Workout[],
  date: ISODate,
  now = Date.now(),
): Workout {
  const exercises: WorkoutExercise[] = (template?.exercises ?? []).map((te) => ({
    exerciseId: te.exerciseId,
    restSec: te.restSec,
    sets: prefillSets(te, history),
    ...(te.note && { note: te.note }),
  }));
  return {
    id: uid('w'),
    date,
    name: template?.name ?? 'Entreno libre',
    templateId: template?.id,
    ...(template?.focus && { focus: template.focus }),
    startedAt: now,
    exercises,
    updatedAt: now,
  };
}

/** Al terminar se descartan series sin marcar y ejercicios vacíos: el histórico solo guarda trabajo real. */
export function finalizeWorkout(w: Workout, now = Date.now()): Workout {
  const exercises = w.exercises
    .map(({ timer: _timer, ...ex }) => ({ ...ex, sets: ex.sets.filter(isLogged) }))
    .filter((ex) => ex.sets.length > 0);
  return { ...w, exercises, finishedAt: now, updatedAt: now };
}

/** Rutina equivalente a un entreno ya hecho, para repetirlo o guardarlo. */
export function templateFromWorkout(w: Workout, id: string): WorkoutTemplate {
  return {
    id,
    name: w.name,
    exercises: w.exercises.map((ex) => {
      const work = ex.sets.filter((s) => s.type !== 'warmup');
      const sets = work.length > 0 ? work : ex.sets;
      const base = { exerciseId: ex.exerciseId, sets: Math.min(20, Math.max(1, sets.length)), restSec: Math.min(600, ex.restSec) };
      const first = sets[0];
      if (first && first.reps === 0) {
        const km = first.distanceKm ? { distanceKm: first.distanceKm } : {};
        return { ...base, repMin: 1, repMax: 1, workSec: Math.max(1, Math.round(first.seconds ?? 1)), ...km };
      }
      const reps = sets.map((s) => Math.min(100, Math.max(1, s.reps)));
      return { ...base, repMin: Math.min(...reps), repMax: Math.max(...reps) };
    }),
  };
}

export function sessionStats(w: Workout): { sets: number; tonnage: number; minutes: number } {
  let sets = 0;
  let tonnage = 0;
  for (const ex of w.exercises) {
    for (const s of ex.sets) {
      if (!s.done) continue;
      sets++;
      if (s.type !== 'warmup') tonnage += s.weight * s.reps;
    }
  }
  const end = w.finishedAt ?? Date.now();
  return { sets, tonnage: Math.round(tonnage), minutes: Math.max(0, Math.round((end - w.startedAt) / 60000)) };
}
