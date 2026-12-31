import { addDays, startOfWeek, weekdayIndex } from './dates';
import { daysOf } from './templates';
import type { ISODate, MuscleGroup, Workout, WorkoutTemplate } from './types';
import { effectiveSets, type Catalog } from './volume';

/** Los siete días, de lunes a domingo, de la semana que contiene la fecha. */
export function weekDays(date: ISODate): ISODate[] {
  const monday = startOfWeek(date);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Semanas seguidas con algún entreno. La semana en curso suma si ya has entrenado, pero no rompe la racha si aún no. */
export function weekStreak(workouts: readonly Workout[], today: ISODate): number {
  const weeks = new Set(workouts.map((w) => startOfWeek(w.date)));
  let week = startOfWeek(today);
  if (!weeks.has(week)) week = addDays(week, -7);
  let n = 0;
  while (weeks.has(week)) {
    n++;
    week = addDays(week, -7);
  }
  return n;
}

/** La rutina que toca: la de este día de la semana o, si ninguna lo tiene, de las que van sin día. Si hay varias, la que hace más que no haces. */
export function nextTemplate(templates: readonly WorkoutTemplate[], workouts: readonly Workout[], today: ISODate): WorkoutTemplate | undefined {
  const last = new Map<string | undefined, ISODate>();
  for (const w of workouts) if ((last.get(w.templateId) ?? '') < w.date) last.set(w.templateId, w.date);
  // Si unas tienen día y otras no, las que lo tienen esperan al suyo.
  const forToday = templates.filter((t) => daysOf(t).includes(weekdayIndex(today)));
  const pool = forToday.length > 0 ? forToday : templates.filter((t) => daysOf(t).length === 0);
  return pool.reduce<WorkoutTemplate | undefined>(
    (best, t) => (!best || (last.get(t.id) ?? '') < (last.get(best.id) ?? '') ? t : best),
    undefined,
  );
}

/** Series de pesas por músculo principal, de más a menos. */
export function setsByMuscle(w: Workout, catalog: Catalog): { muscle: MuscleGroup; sets: number }[] {
  const count = new Map<MuscleGroup, number>();
  for (const ex of w.exercises) {
    const muscle = catalog.get(ex.exerciseId)?.primary;
    const n = effectiveSets(ex.sets).length;
    if (muscle && n > 0) count.set(muscle, (count.get(muscle) ?? 0) + n);
  }
  return [...count].map(([muscle, sets]) => ({ muscle, sets })).sort((a, b) => b.sets - a.sets);
}
