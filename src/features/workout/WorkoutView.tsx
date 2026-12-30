import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatRelative } from '../../core/dates';
import { fmtClock, fmtNum, plural } from '../../core/format';
import { detectPR, estimate1RM } from '../../core/oneRepMax';
import { finalizeWorkout, newWorkoutExercise, sessionStats } from '../../core/session';
import { defaultTarget, kindOf, timedTotals } from '../../core/sets';
import { dailyTargets } from '../../core/targets';
import { moveItem } from '../../core/templates';
import type { Workout, WorkoutExercise, WorkoutSet } from '../../core/types';
import { brokenRecords, personalRecords, previousSets } from '../../core/volume';
import { EXERCISE_MAP, exerciseName } from '../../data/catalog';
import { useAppData, useLoad } from '../../state/AppData';
import { useRestTimer } from '../../state/RestTimer';
import { useEngels } from '../../state/useEngels';
import { useToday } from '../../state/useToday';
import { ActionSheet } from '../../ui/ActionSheet';
import { useConfirm } from '../../ui/Confirm';
import { unlockAudio, vibrate } from '../../ui/feedback';
import { IconCalendar, IconChart, IconChevron, IconDown, IconDumbbell, IconPlus, IconSpark, IconSwap, IconTrash, IconUp } from '../../ui/icons';
import { EmptyState, Skeleton } from '../../ui/States';
import { DayPlanSheet } from './DayPlanSheet';
import { ExerciseCard } from './ExerciseCard';
import { ExercisePicker } from './ExercisePicker';
import { ExerciseSheet } from './ExerciseSheet';
import { FinishSheet, type Finished } from './FinishSheet';
import { TemplatesSection } from './TemplatesSection';
import { TimedCard } from './TimedCard';
import { useCreateExercise } from './useCreateExercise';
import { useNow } from './useNow';
import { useStartWorkout } from './useStartWorkout';
import { WorkoutSheet } from './WorkoutSheet';
import { workoutSummary } from './workoutSummary';
import './workout.css';

const NO_WORKOUTS: Workout[] = [];
const NO_SETS: WorkoutSet[] = [];
const HISTORY_PAGE = 6;

export function WorkoutView() {
  const { repo, version, invalidate } = useAppData();
  const [active, setActive] = useState<Workout | null | undefined>(undefined);
  const [finished, setFinished] = useState<Finished | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  // Con un entreno abierto manda lo que hay en pantalla: releerlo podría deshacer la última pulsación.
  useEffect(() => {
    if (activeRef.current) return;
    let alive = true;
    void repo.getActiveWorkout().then((w) => {
      if (alive) setActive((now) => now || (w ?? null));
    });
    return () => {
      alive = false;
    };
  }, [repo, version]);

  const update = useCallback(
    (w: Workout | null) => {
      setActive(w);
      void repo.setActiveWorkout(w ?? undefined);
    },
    [repo],
  );

  if (active === undefined) return <Skeleton heights={[150, 150]} />;
  return (
    <>
      {active ? <ActiveWorkout workout={active} onChange={update} onFinished={setFinished} /> : <WorkoutHome />}
      {finished && (
        <FinishSheet
          finished={finished}
          onClose={() => setFinished(null)}
          onNote={(note) => void repo.saveWorkout({ ...finished.workout, note, updatedAt: Date.now() }).then(invalidate)}
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */

function WorkoutHome() {
  const start = useStartWorkout();
  const today = useToday();
  const data = useLoad(async (r) => {
    const [history, templates] = await Promise.all([r.allWorkouts(), r.allTemplates()]);
    return { history, templates };
  }, []);
  const [limit, setLimit] = useState(HISTORY_PAGE);
  const [detail, setDetail] = useState<Workout | null>(null);
  const [planning, setPlanning] = useState(false);
  const recent = useMemo(() => [...(data?.history ?? [])].reverse(), [data]);

  if (!data) return <Skeleton heights={[150, 150, 48]} />;

  return (
    <>
      <button className="hero" onClick={() => setPlanning(true)}>
        <span className="hero-icon">
          <IconSpark size={24} />
        </span>
        <span className="grow">
          <span className="title">¿Qué entreno hoy?</span>
          <br />
          <span className="small">Dime cuánto tiempo tienes, qué te molesta o qué no te apetece, y te lo monto</span>
        </span>
        <IconChevron size={20} />
      </button>

      <TemplatesSection templates={data.templates} history={data.history} onStart={(tpl) => void start(tpl)} />

      <button className="btn btn-block" onClick={() => void start()}>
        <IconDumbbell size={20} /> Entrenar sin rutina
      </button>

      {(recent.length > 0 || data.templates.length > 0) && (
        <div className="section-head">
          <h2 className="section-title">Historial</h2>
          {recent.length > 0 && <span className="small faint">{plural(recent.length, 'entreno', 'entrenos')}</span>}
        </div>
      )}
      {/* Recién instalada, un solo mensaje: crear la rutina. El historial vacío sobra. */}
      {recent.length === 0 ? (
        data.templates.length > 0 && (
          <div className="card">
            <EmptyState icon={IconCalendar} title="Aquí verás tus entrenos" text="Cuando termines el primero, podrás tocarlo para ver cada serie." />
          </div>
        )
      ) : (
        <div className="list">
          {recent.slice(0, limit).map((w) => (
            <button key={w.id} className="list-row" onClick={() => setDetail(w)}>
              <span className="grow">
                <span className="title">{w.name}</span>
                <br />
                <span className="small faint num">
                  {formatRelative(w.date, today)} · {workoutSummary(w)}
                </span>
              </span>
              <span className="chevron">
                <IconChevron size={20} />
              </span>
            </button>
          ))}
        </div>
      )}
      {recent.length > limit && (
        <button className="btn btn-ghost" onClick={() => setLimit((n) => n + 20)}>
          Ver más
        </button>
      )}

      {detail && <WorkoutSheet workout={detail} onClose={() => setDetail(null)} />}
      {planning && <DayPlanSheet onClose={() => setPlanning(false)} />}
    </>
  );
}

/* ------------------------------------------------------------------ */

interface ActiveProps {
  workout: Workout;
  onChange: (w: Workout | null) => void;
  onFinished: (f: Finished) => void;
}

/** Aparte para que el segundero solo se redibuje a sí mismo, no todas las tarjetas. */
function Elapsed({ since }: { since: number }) {
  const now = useNow(1000);
  return <strong className="num">{fmtClock((now - since) / 1000)}</strong>;
}

function ActiveWorkout({ workout, onChange, onFinished }: ActiveProps) {
  const { repo, profile, invalidate, toast } = useAppData();
  const confirm = useConfirm();
  const timer = useRestTimer();
  const { workoutFinished } = useEngels();
  const createExercise = useCreateExercise();
  const history = useLoad((r) => r.allWorkouts(), []) ?? NO_WORKOUTS;
  const [picker, setPicker] = useState<{ mode: 'add' } | { mode: 'swap'; index: number } | null>(null);
  const [menu, setMenu] = useState<number | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const records = useMemo(() => personalRecords(history.filter((w) => w.id !== workout.id)), [history, workout.id]);
  const exerciseIds = workout.exercises.map((e) => e.exerciseId).join('|');
  const previous = useMemo(
    () => new Map(exerciseIds.split('|').map((id) => [id, previousSets(history, id, workout.id)])),
    [history, exerciseIds, workout.id],
  );
  const stats = sessionStats(workout);
  const timed = timedTotals(workout.exercises);

  // Las acciones leen siempre el último entreno sin cambiar de identidad: así solo se
  // redibuja la tarjeta que cambia.
  const latest = useRef({ workout, onChange, records, timer, restSec: profile.restSec });
  latest.current = { workout, onChange, records, timer, restSec: profile.restSec };

  const mutate = useCallback((fn: (w: Workout) => Workout) => {
    const next = { ...fn(latest.current.workout), updatedAt: Date.now() };
    latest.current.workout = next;
    latest.current.onChange(next);
  }, []);

  const patchExercise = useCallback(
    (exIdx: number, fn: (ex: WorkoutExercise) => WorkoutExercise) =>
      mutate((w) => ({ ...w, exercises: w.exercises.map((ex, i) => (i === exIdx ? fn(ex) : ex)) })),
    [mutate],
  );

  /** Solo un reloj a la vez: dos avisando a destiempo no hay quien los siga. */
  const startClock = useCallback(
    (exIdx: number) => {
      latest.current.timer.stop();
      mutate((w) => ({
        ...w,
        exercises: w.exercises.map((ex, i) => {
          const from = ex.sets.findIndex((s) => !s.done);
          return { ...ex, timer: i === exIdx && from >= 0 ? { startedAt: Date.now(), from } : undefined };
        }),
      }));
    },
    [mutate],
  );

  const startRest = useCallback((sec: number) => latest.current.timer.start(sec), []);

  const updateSet = useCallback(
    (exIdx: number, setIdx: number, patch: Partial<WorkoutSet>) =>
      mutate((w) => ({
        ...w,
        exercises: w.exercises.map((ex, i) =>
          i !== exIdx ? ex : { ...ex, sets: ex.sets.map((s, j) => (j === setIdx ? { ...s, ...patch } : s)) },
        ),
      })),
    [mutate],
  );

  const toggleSet = useCallback(
    (exIdx: number, setIdx: number) => {
      unlockAudio();
      const { workout: w, records: recs, timer: rest, restSec } = latest.current;
      const ex = w.exercises[exIdx]!;
      const set = ex.sets[setIdx]!;
      const done = !set.done;
      const nextSet: WorkoutSet = { ...set, done, completedAt: done ? Date.now() : undefined };
      updateSet(exIdx, setIdx, nextSet);
      if (!done) return;

      vibrate(30);
      rest.start(ex.restSec || restSec);

      const sessionSets = ex.sets.map((s, j) => (j === setIdx ? nextSet : s));
      const pr = detectPR(nextSet, sessionSets, recs.get(ex.exerciseId));
      if (!pr.any) return;
      vibrate([60, 40, 60, 40, 120]);
      const name = exerciseName(ex.exerciseId);
      if (pr.weight) toast(`Récord de peso en ${name}: ${fmtNum(nextSet.weight)} kg`, 'record');
      else if (pr.e1rm) toast(`Récord en ${name}: tu máximo estimado sube a ${fmtNum(estimate1RM(nextSet))} kg`, 'record');
      else toast(`Récord de volumen en ${name}`, 'record');
    },
    [updateSet, toast],
  );

  const addSet = useCallback(
    (exIdx: number) =>
      mutate((w) => ({
        ...w,
        exercises: w.exercises.map((ex, i) => {
          if (i !== exIdx) return ex;
          const last = ex.sets.at(-1);
          return { ...ex, sets: [...ex.sets, { weight: last?.weight ?? 0, reps: last?.reps ?? 8, done: false }] };
        }),
      })),
    [mutate],
  );

  const removeSet = useCallback(
    (exIdx: number, setIdx: number) =>
      mutate((w) => ({
        ...w,
        exercises: w.exercises.map((ex, i) => (i !== exIdx ? ex : { ...ex, sets: ex.sets.filter((_, j) => j !== setIdx) })),
      })),
    [mutate],
  );

  const removeExercise = async (exIdx: number) => {
    const ex = workout.exercises[exIdx]!;
    if (
      ex.sets.some((s) => s.done) &&
      !(await confirm({
        title: `¿Quitar ${exerciseName(ex.exerciseId)}?`,
        text: 'Se perderán las series que ya has marcado.',
        confirmLabel: 'Quitar',
        danger: true,
      }))
    )
      return;
    mutate((w) => ({ ...w, exercises: w.exercises.filter((_, i) => i !== exIdx) }));
  };

  const pickExercise = (exerciseId: string) => {
    const kind = kindOf(EXERCISE_MAP.get(exerciseId));
    const added = newWorkoutExercise(defaultTarget(exerciseId, kind, profile.restSec), history);
    if (picker?.mode === 'swap') {
      patchExercise(picker.index, (ex) => {
        const same = kindOf(EXERCISE_MAP.get(ex.exerciseId), ex.sets) === kind;
        return same ? { ...added, restSec: ex.restSec } : added;
      });
    } else {
      mutate((w) => ({ ...w, exercises: [...w.exercises, added] }));
    }
    setPicker(null);
  };

  const close = () => {
    onChange(null);
    timer.stop();
  };

  const discard = async () => {
    const ok = await confirm({
      title: '¿Descartar el entreno?',
      text: stats.sets > 0 ? 'No se guardará nada de lo que has marcado.' : 'No has marcado ninguna serie.',
      confirmLabel: 'Descartar',
      cancelLabel: 'Seguir',
      danger: true,
    });
    if (ok) close();
  };

  const finish = async () => {
    const final = finalizeWorkout(workout);
    if (final.exercises.length === 0) return discard();
    const pending = workout.exercises.reduce((n, ex) => n + ex.sets.filter((s) => !s.done).length, 0);
    if (
      pending > 0 &&
      !(await confirm({
        title: '¿Terminar ya?',
        text: `${plural(pending, 'serie queda', 'series quedan')} sin marcar y no se guardarán.`,
        confirmLabel: 'Terminar',
        cancelLabel: 'Seguir',
      }))
    )
      return;
    await repo.saveWorkout(final);
    close();
    invalidate();
    // Sin esperar: el entreno ya está guardado, conteste Engels o no.
    void workoutFinished(final.id).then((r) => {
      if (r?.error) toast('Engels no ha recibido el resumen. Se reintentará solo.', 'warn');
    });
    const d = dailyTargets(profile, await repo.workoutsOn(final.date), EXERCISE_MAP);
    onFinished({ workout: final, records: brokenRecords(final, records), bonusKcal: d.bonusKcal });
  };

  const menuExercise = menu !== null ? workout.exercises[menu] : undefined;

  return (
    <>
      <div className="workout-head">
        <div className="stat">
          Tiempo
          <Elapsed since={workout.startedAt} />
        </div>
        <div className="stat">
          Series
          <strong className="num">{stats.sets}</strong>
        </div>
        {stats.tonnage === 0 && timed.seconds > 0 ? (
          <div className="stat">
            Trabajo
            <strong className="num">{fmtClock(timed.seconds)}</strong>
          </div>
        ) : (
          <div className="stat">
            Volumen
            <strong className="num">{fmtNum(stats.tonnage)} kg</strong>
          </div>
        )}
        <button className="btn btn-primary btn-sm" onClick={() => void finish()}>
          Terminar
        </button>
      </div>

      <h2 className="section-title">{workout.name}</h2>

      {workout.exercises.length === 0 && (
        <div className="card">
          <EmptyState icon={IconDumbbell} title="¿Por dónde empiezas?" text="Añade el primer ejercicio y ve marcando las series según las haces." />
        </div>
      )}

      {workout.exercises.map((ex, i) => {
        const meta = EXERCISE_MAP.get(ex.exerciseId);
        const kind = kindOf(meta, ex.sets);
        const common = { index: i, meta, exercise: ex, previous: previous.get(ex.exerciseId) ?? NO_SETS, onMenu: setMenu };
        const key = `${ex.exerciseId}-${i}`;
        return kind === 'strength' ? (
          <ExerciseCard
            key={key}
            {...common}
            record={records.get(ex.exerciseId)}
            onInfo={setInfo}
            onUpdateSet={updateSet}
            onToggleSet={toggleSet}
            onAddSet={addSet}
            onRemoveSet={removeSet}
          />
        ) : (
          <TimedCard key={key} {...common} kind={kind} onPatch={patchExercise} onStart={startClock} onRest={startRest} />
        );
      })}

      <button className={`btn btn-block${workout.exercises.length === 0 ? ' btn-primary' : ''}`} onClick={() => setPicker({ mode: 'add' })}>
        <IconPlus size={18} /> Añadir ejercicio
      </button>
      <button className="btn btn-block btn-ghost" style={{ color: 'var(--danger)' }} onClick={() => void discard()}>
        Descartar entreno
      </button>
      {timer.endsAt && <div className="dock-spacer" />}

      {menu !== null && menuExercise && (
        <ActionSheet
          title={exerciseName(menuExercise.exerciseId)}
          onClose={() => setMenu(null)}
          actions={[
            { label: 'Historial y récords', icon: IconChart, run: () => setInfo(menuExercise.exerciseId) },
            { label: 'Cambiar por otro', icon: IconSwap, run: () => setPicker({ mode: 'swap', index: menu }) },
            {
              label: 'Subir',
              icon: IconUp,
              disabled: menu === 0,
              run: () => mutate((w) => ({ ...w, exercises: moveItem(w.exercises, menu, menu - 1) })),
            },
            {
              label: 'Bajar',
              icon: IconDown,
              disabled: menu === workout.exercises.length - 1,
              run: () => mutate((w) => ({ ...w, exercises: moveItem(w.exercises, menu, menu + 1) })),
            },
            { label: 'Quitar del entreno', icon: IconTrash, danger: true, run: () => void removeExercise(menu) },
          ]}
        />
      )}

      {info && <ExerciseSheet id={info} onClose={() => setInfo(null)} />}

      {picker && (
        <ExercisePicker
          title={picker.mode === 'swap' ? 'Cambiar por' : 'Añadir ejercicio'}
          onPick={pickExercise}
          onClose={() => setPicker(null)}
          onCreate={createExercise}
        />
      )}
    </>
  );
}
