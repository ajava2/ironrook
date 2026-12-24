import { memo, useState } from 'react';
import { fmtClock, plural } from '../../core/format';
import { elapsedSec, pauseTimer, resumeTimer, skipPhase } from '../../core/intervals';
import { describeTimed, pace } from '../../core/sets';
import type { Exercise, ExerciseKind, WorkoutExercise, WorkoutSet } from '../../core/types';
import { DecimalInput } from '../../ui/DecimalInput';
import { DurationInput } from '../../ui/DurationInput';
import { unlockAudio, vibrate } from '../../ui/feedback';
import { IconCheck, IconMore, IconTimer } from '../../ui/icons';
import { useWakeLock } from '../../ui/useWakeLock';
import { RoundTimer } from './RoundTimer';
import { planOf, useIntervalClock } from './useIntervalClock';
import { useNow } from './useNow';
import './timer.css';

const MAX_SETS = 20;

export interface TimedCardProps {
  index: number;
  kind: Exclude<ExerciseKind, 'strength'>;
  meta: Exercise | undefined;
  exercise: WorkoutExercise;
  previous: WorkoutSet[];
  onPatch: (exIdx: number, fn: (ex: WorkoutExercise) => WorkoutExercise) => void;
  /** Arranca el reloj de este ejercicio y para cualquier otro. */
  onStart: (exIdx: number) => void;
  onRest: (sec: number) => void;
  onMenu: (exIdx: number) => void;
}

type BodyProps = Omit<TimedCardProps, 'previous' | 'onMenu'>;

const markDone = (s: WorkoutSet, done: boolean): WorkoutSet => ({ ...s, done, completedAt: done ? Date.now() : undefined });

function TimedCardImpl({ previous, onMenu, ...body }: TimedCardProps) {
  const { meta, exercise, index, kind } = body;
  const name = meta?.name ?? exercise.exerciseId;
  return (
    <section className="card exercise-card">
      <header>
        <div>
          <div className="title">{name}</div>
          <div className="small faint num">
            {previous.length > 0 ? `La última vez: ${describeTimed(previous)}` : 'Primera vez: hoy marcas tu referencia'}
          </div>
        </div>
        <button className="icon-btn" onClick={() => onMenu(index)} aria-label={`Opciones de ${name}`}>
          <IconMore />
        </button>
      </header>
      {exercise.note && <p className="exercise-note">{exercise.note}</p>}
      {kind === 'cardio' ? <CardioBody {...body} /> : <RoundsBody {...body} />}
    </section>
  );
}

export const TimedCard = memo(TimedCardImpl);

/* ---------- Asaltos y series por tiempo ---------- */

function RoundsBody({ index, kind, meta, exercise, onPatch, onStart, onRest }: BodyProps) {
  const { sets, timer, restSec } = exercise;
  const [screen, setScreen] = useState(false);
  const [unit, units] = kind === 'rounds' ? ['Asalto', 'Asaltos'] : ['Serie', 'Series'];
  const doneCount = sets.filter((s) => s.done).length;
  const work = sets.find((s) => !s.done)?.seconds ?? sets.at(-1)?.seconds ?? 0;
  const running = timer !== undefined;

  const state = useIntervalClock(exercise, (count, finished) =>
    onPatch(index, (ex) => {
      const from = ex.timer?.from ?? 0;
      return {
        ...ex,
        sets: ex.sets.map((s, i) => (i >= from && i < from + count && !s.done ? markDone(s, true) : s)),
        timer: finished ? undefined : ex.timer,
      };
    }),
  );
  useWakeLock(running && timer.pausedAt === undefined);

  const setCount = (n: number) => {
    if (n < 1) return;
    onPatch(index, (ex) => {
      const size = Math.min(MAX_SETS, Math.max(n, ex.sets.reduce((last, s, i) => (s.done ? i + 1 : last), 0)));
      const blank: WorkoutSet = { weight: 0, reps: 0, seconds: work, done: false };
      return { ...ex, sets: Array.from({ length: size }, (_, i) => ex.sets[i] ?? { ...blank }) };
    });
  };
  const setWork = (seconds: number) => onPatch(index, (ex) => ({ ...ex, sets: ex.sets.map((s) => (s.done ? s : { ...s, seconds })) }));

  const toggle = (i: number) => {
    const done = !sets[i]!.done;
    onPatch(index, (ex) => ({ ...ex, sets: ex.sets.map((s, j) => (j === i ? markDone(s, done) : s)) }));
    if (!done) return;
    vibrate(30);
    if (restSec > 0 && doneCount + 1 < sets.length) onRest(restSec);
  };

  const skip = () =>
    onPatch(index, (ex) => {
      if (!ex.timer) return ex;
      const now = Date.now();
      const at = ex.timer.from + (state?.round ?? 0);
      const { timer: next, worked } = skipPhase(ex.timer, planOf(ex), now);
      return { ...ex, timer: next, sets: worked === undefined ? ex.sets : ex.sets.map((s, i) => (i === at ? { ...s, seconds: worked } : s)) };
    });

  const paused = timer?.pausedAt !== undefined;

  return (
    <>
      <div className="grid-3 timed-fields">
        <label className="field">
          {units}
          <DecimalInput className="input" integer label={units} value={sets.length} max={MAX_SETS} disabled={running} onChange={setCount} />
        </label>
        <div className="field">
          Duración
          <DurationInput label="Duración" value={work} max={7200} disabled={running} onChange={setWork} />
        </div>
        <div className="field">
          Descanso
          <DurationInput
            label="Descanso"
            value={restSec}
            max={600}
            disabled={running}
            onChange={(sec) => onPatch(index, (ex) => ({ ...ex, restSec: sec }))}
          />
        </div>
      </div>

      <div className="rounds">
        {sets.map((s, i) => (
          <button
            key={i}
            className={s.done ? 'on' : undefined}
            aria-pressed={s.done}
            aria-label={`${unit} ${i + 1}`}
            disabled={running}
            onClick={() => toggle(i)}
          >
            {s.done ? <IconCheck size={20} /> : i + 1}
          </button>
        ))}
      </div>

      {state && timer ? (
        <button className="live" onClick={() => setScreen(true)}>
          <span>
            {paused
              ? 'En pausa'
              : state.phase === 'work'
                ? `${unit} ${timer.from + state.round + 1} de ${sets.length}`
                : state.phase === 'rest'
                  ? 'Descanso'
                  : 'Prepárate'}
          </span>
          <span className="num">{fmtClock(Math.ceil(state.remaining))}</span>
        </button>
      ) : (
        doneCount < sets.length && (
          <button
            className="btn btn-primary btn-block"
            disabled={work === 0}
            onClick={() => {
              unlockAudio();
              onStart(index);
              setScreen(true);
            }}
          >
            <IconTimer size={20} /> {doneCount > 0 ? `Seguir: ${plural(sets.length - doneCount, `${unit.toLowerCase()} más`, `${units.toLowerCase()} más`)}` : 'Poner el reloj'}
          </button>
        )
      )}

      {screen && (
        <RoundTimer
          name={meta?.name ?? exercise.exerciseId}
          unit={unit}
          state={state}
          from={timer?.from ?? 0}
          total={sets.length}
          paused={paused}
          onPause={() => {
            unlockAudio();
            onPatch(index, (ex) => ex.timer ? { ...ex, timer: paused ? resumeTimer(ex.timer, Date.now()) : pauseTimer(ex.timer, Date.now()) } : ex);
          }}
          onSkip={skip}
          onStop={() => {
            onPatch(index, (ex) => ({ ...ex, timer: undefined }));
            setScreen(false);
          }}
          onMinimize={() => setScreen(false)}
        />
      )}
    </>
  );
}

/* ---------- Cardio ---------- */

function CardioBody({ index, exercise, onPatch, onStart }: BodyProps) {
  const { sets, timer } = exercise;
  const patchSet = (i: number, fn: (s: WorkoutSet) => WorkoutSet) =>
    onPatch(index, (ex) => ({ ...ex, sets: ex.sets.map((s, j) => (j === i ? fn(s) : s)) }));

  const stop = () =>
    onPatch(index, (ex) => {
      if (!ex.timer) return ex;
      const seconds = Math.max(1, Math.round(elapsedSec(ex.timer, Date.now())));
      const at = ex.timer.from;
      return { ...ex, timer: undefined, sets: ex.sets.map((s, i) => (i === at ? markDone({ ...s, seconds }, true) : s)) };
    });

  return (
    <>
      {sets.map((s, i) => (
        <div key={i} className="cardio-row">
          <div className="field">
            Duración
            <DurationInput label="Duración" value={s.seconds ?? 0} disabled={timer?.from === i} onChange={(seconds) => patchSet(i, (x) => ({ ...x, seconds }))} />
          </div>
          <label className="field">
            Distancia (km)
            <DecimalInput
              className="input"
              label="Distancia (km)"
              placeholder="—"
              max={1000}
              value={s.distanceKm ?? 0}
              onChange={(km) => patchSet(i, (x) => ({ ...x, distanceKm: km || undefined }))}
            />
          </label>
          <button
            className={`check-btn${s.done ? ' on' : ''}`}
            aria-pressed={s.done}
            aria-label="Hecho"
            disabled={timer?.from === i || (!s.seconds && !s.distanceKm)}
            onClick={() => {
              vibrate(30);
              patchSet(i, (x) => markDone(x, !x.done));
            }}
          >
            <IconCheck size={20} />
          </button>
          {s.seconds && s.distanceKm ? <p className="small muted num">Ritmo: {pace(s.seconds, s.distanceKm)}</p> : null}
        </div>
      ))}
      {timer ? (
        <Stopwatch startedAt={timer.startedAt} onStop={stop} />
      ) : (
        sets.some((s) => !s.done) && (
          <button
            className="btn btn-block"
            onClick={() => {
              unlockAudio();
              onStart(index);
            }}
          >
            <IconTimer size={20} /> Cronometrar
          </button>
        )
      )}
    </>
  );
}

function Stopwatch({ startedAt, onStop }: { startedAt: number; onStop: () => void }) {
  const now = useNow(1000);
  useWakeLock(true);
  return (
    <div className="live">
      <span className="num" role="timer">
        {fmtClock((now - startedAt) / 1000)}
      </span>
      <button className="btn btn-primary btn-sm" onClick={onStop}>
        Parar y guardar
      </button>
    </div>
  );
}
