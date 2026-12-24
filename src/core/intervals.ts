import type { ExerciseTimer } from './types';

/**
 * Reloj de asaltos. No cuenta hacia atrás: calcula en qué punto debería ir a partir de la hora de
 * inicio, así que sigue siendo exacto aunque el móvil se bloquee o se recargue la página.
 */
export interface IntervalPlan {
  /** Segundos de trabajo de cada serie que cubre el reloj. */
  work: readonly number[];
  restSec: number;
  prepSec: number;
}

export type Phase = 'prep' | 'work' | 'rest' | 'done';

export interface IntervalState {
  phase: Phase;
  /** Serie en curso, o la siguiente si estamos preparándonos o descansando. Empieza en 0. */
  round: number;
  remaining: number;
  /** Duración de la fase actual. */
  total: number;
  /** Series ya acabadas. */
  completed: number;
}

export const PREP_SEC = 10;

interface Segment {
  phase: Exclude<Phase, 'done'>;
  round: number;
  sec: number;
}

/** Preparación, trabajo, descanso, trabajo… sin descanso tras la última serie. */
function segments(plan: IntervalPlan): Segment[] {
  const list: Segment[] = [{ phase: 'prep', round: 0, sec: plan.prepSec }];
  plan.work.forEach((sec, round) => {
    if (round > 0) list.push({ phase: 'rest', round, sec: plan.restSec });
    list.push({ phase: 'work', round, sec });
  });
  return list.filter((s) => s.sec > 0);
}

export function intervalAt(plan: IntervalPlan, elapsedSec: number): IntervalState {
  let left = Math.max(0, elapsedSec);
  let completed = 0;
  for (const s of segments(plan)) {
    if (left < s.sec) return { phase: s.phase, round: s.round, remaining: s.sec - left, total: s.sec, completed };
    left -= s.sec;
    if (s.phase === 'work') completed++;
  }
  return { phase: 'done', round: Math.max(0, plan.work.length - 1), remaining: 0, total: 0, completed: plan.work.length };
}

export function elapsedSec(t: ExerciseTimer, now: number): number {
  return Math.max(0, ((t.pausedAt ?? now) - t.startedAt) / 1000);
}

export function pauseTimer(t: ExerciseTimer, now: number): ExerciseTimer {
  return t.pausedAt === undefined ? { ...t, pausedAt: now } : t;
}

/** Reanudar adelanta el inicio lo que ha durado la pausa. */
export function resumeTimer(t: ExerciseTimer, now: number): ExerciseTimer {
  if (t.pausedAt === undefined) return t;
  return { startedAt: t.startedAt + (now - t.pausedAt), from: t.from };
}

/**
 * Salta a la fase siguiente. Si se corta un asalto, cuenta como hecho pero con lo que ha durado de
 * verdad: `worked` son los segundos que hay que apuntar en esa serie (y que pasan a ser su plan).
 */
export function skipPhase(t: ExerciseTimer, plan: IntervalPlan, now: number): { timer: ExerciseTimer; worked?: number } {
  const { phase, remaining, total } = intervalAt(plan, elapsedSec(t, now));
  if (phase !== 'work') return { timer: { ...t, startedAt: t.startedAt - remaining * 1000 } };
  const spent = total - remaining;
  const worked = Math.max(1, Math.round(spent));
  return { timer: { ...t, startedAt: t.startedAt - (worked - spent) * 1000 }, worked };
}
