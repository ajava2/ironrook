import { useEffect, useRef, useState } from 'react';
import { elapsedSec, intervalAt, PREP_SEC, type IntervalPlan, type IntervalState } from '../../core/intervals';
import type { WorkoutExercise } from '../../core/types';
import { cue } from '../../ui/feedback';

export function planOf(ex: WorkoutExercise): IntervalPlan {
  return { work: ex.sets.slice(ex.timer?.from ?? 0).map((s) => s.seconds ?? 0), restSec: ex.restSec, prepSec: PREP_SEC };
}

/**
 * Hace andar el reloj de asaltos de un ejercicio: avisa en cada cambio y comunica los asaltos
 * acabados. El tiempo sale siempre de la hora de inicio, así que si el móvil ha estado bloqueado
 * se pone al día de golpe.
 */
export function useIntervalClock(ex: WorkoutExercise, onCompleted: (count: number, finished: boolean) => void): IntervalState | undefined {
  const [now, setNow] = useState(Date.now);
  const { timer } = ex;
  const running = timer !== undefined && timer.pausedAt === undefined;

  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [running, timer]);

  // Tras pulsar, `now` puede ir por detrás del nuevo inicio: elapsedSec nunca baja de 0.
  const state = timer ? intervalAt(planOf(ex), elapsedSec(timer, now)) : undefined;
  const report = useRef(onCompleted);
  report.current = onCompleted;

  const finished = state?.phase === 'done';
  const completed = state?.completed ?? 0;
  useEffect(() => {
    if (timer && (completed > 0 || finished)) report.current(completed, finished);
    // Solo cuando cambia la cuenta: `timer` cambia también al pausar.
  }, [completed, finished]);

  const last = useRef<{ key: string; sec: number } | undefined>(undefined);
  const key = state ? `${state.phase}${state.round}` : '';
  const sec = state ? Math.ceil(state.remaining) : 0;
  useEffect(() => {
    const before = last.current;
    last.current = state ? { key, sec } : undefined;
    // Al montar (recarga de la página) no se avisa de una fase que ya estaba en marcha.
    if (!state || !before || !running) return;
    if (before.key !== key) {
      if (state.phase === 'work') cue('start');
      else if (state.phase !== 'prep') cue('end');
    } else if (before.sec !== sec) {
      if (state.phase === 'work' && sec === 10 && state.total >= 60) cue('warn');
      else if (state.phase !== 'work' && sec <= 3 && sec > 0) cue('tick');
    }
  }, [key, sec, running]);

  return state;
}
