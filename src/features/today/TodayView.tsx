import { useMemo, useState } from 'react';
import { addDays, daysBetween, formatLong, formatRelative } from '../../core/dates';
import { fmtNum, fmtSigned, plural } from '../../core/format';
import { nextTemplate, weekDays, weekStreak } from '../../core/habits';
import { describeTarget } from '../../core/sets';
import { emaTrend, weeklyRate } from '../../core/trend';
import type { Workout } from '../../core/types';
import { exerciseName } from '../../data/catalog';
import { useAppData, useLoad } from '../../state/AppData';
import { useDaySummary } from '../../state/useDaySummary';
import { useToday } from '../../state/useToday';
import { IconCheck, IconChevron, IconDumbbell, IconPlus } from '../../ui/icons';
import { Skeleton } from '../../ui/States';
import { DayCard } from '../nutrition/DayCard';
import { WeightLog } from '../progress/WeightLog';
import { EnergySheet } from '../settings/EnergySheet';
import { useStartWorkout } from '../workout/useStartWorkout';
import { WorkoutSheet } from '../workout/WorkoutSheet';
import { workoutSummary } from '../workout/workoutSummary';
import './today.css';

const DAY_LETTER = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const go = (hash: string) => (window.location.hash = hash);

/** Portada: qué llevas comido, qué toca entrenar y cómo va la semana, sin cambiar de pantalla. */
export function TodayView() {
  const { profile } = useAppData();
  const today = useToday();
  const day = useDaySummary(today);
  const start = useStartWorkout();
  const [open, setOpen] = useState<Workout | null>(null);
  const [calculating, setCalculating] = useState(false);
  const data = useLoad(async (r) => {
    const [workouts, templates, weights, active, meals] = await Promise.all([
      r.allWorkouts(),
      r.allTemplates(),
      r.allWeights(),
      r.getActiveWorkout(),
      r.mealsBetween(addDays(today, -60), today),
    ]);
    return { workouts, templates, weights, active, anyMeal: meals.length > 0 };
  }, [today]);
  const ema = useMemo(() => emaTrend((data?.weights ?? []).map((w) => ({ date: w.date, value: w.kg }))), [data]);

  if (!data || day.loading) return <Skeleton heights={[212, 150, 110]} />;
  const { workouts, templates, weights, active } = data;

  const doneToday = workouts.filter((w) => w.date === today);
  const next = nextTemplate(templates, workouts, today);
  const lastNext = next && workouts.filter((w) => w.templateId === next.id).at(-1);
  const trained = new Set(workouts.map((w) => w.date));
  const streak = weekStreak(workouts, today);
  const week = weekDays(today);
  const inWeek = week.filter((d) => trained.has(d)).length;

  const steps = [
    { done: profile.body !== undefined, label: 'Calcula tus calorías', run: () => setCalculating(true) },
    { done: templates.length > 0, label: 'Crea tu primera rutina', run: () => go('workout') },
    { done: data.anyMeal, label: 'Apunta lo que has comido', run: () => go('nutrition/add') },
  ];
  // Quien ya tiene rutinas y comidas no necesita que le enseñen a empezar.
  const starting = workouts.length === 0 && (templates.length === 0 || !data.anyMeal);

  return (
    <>
      <p className="muted small">{formatLong(today)}</p>

      {starting && (
        <section className="list" aria-label="Para empezar">
          <div className="slot-title">
            <h2 className="section-title">Para empezar</h2>
            <span className="small faint num">
              {steps.filter((s) => s.done).length} de {steps.length}
            </span>
          </div>
          {steps.map((s) => (
            <button key={s.label} className="list-row" disabled={s.done} onClick={s.run}>
              <span className={`step-mark${s.done ? ' on' : ''}`}>{s.done && <IconCheck size={16} />}</span>
              <span className={`title grow${s.done ? ' faint' : ''}`}>{s.label}</span>
              {!s.done && (
                <span className="chevron">
                  <IconChevron size={20} />
                </span>
              )}
            </button>
          ))}
        </section>
      )}

      {active && (
        <section className="card today-active">
          <div className="grow">
            <div className="small">Entreno en marcha</div>
            <div className="title">{active.name}</div>
          </div>
          <button className="btn btn-primary" onClick={() => go('workout')}>
            Continuar
          </button>
        </section>
      )}

      <DayCard day={day}>
        <div className="grid-2" style={{ marginTop: 'var(--sp-3)' }}>
          <button className="btn" onClick={() => go('nutrition/add')}>
            <IconPlus size={18} /> Comida
          </button>
          <button className="btn btn-ghost" onClick={() => go('nutrition')}>
            Ver el día
          </button>
        </div>
      </DayCard>

      {doneToday.length > 0 && (
        <section className="list" aria-label="Entreno de hoy">
          {doneToday.map((w) => (
            <button key={w.id} className="list-row" onClick={() => setOpen(w)}>
              <span className="step-mark on">
                <IconCheck size={16} />
              </span>
              <span className="grow">
                <span className="title">{w.name}</span>
                <br />
                <span className="small faint num">{workoutSummary(w)}</span>
              </span>
              <span className="chevron">
                <IconChevron size={20} />
              </span>
            </button>
          ))}
        </section>
      )}

      {!active && doneToday.length === 0 && (templates.length > 0 || workouts.length > 0) && (
        <section className="card col" aria-label="Entreno">
          {next ? (
            <>
              <div>
                <div className="small muted">{next.weekday === undefined ? 'Tu siguiente rutina' : 'Hoy toca'}</div>
                <div className="title today-name">{next.name}</div>
                <p className="small muted exercise-summary">
                  {next.exercises.map((e) => `${exerciseName(e.exerciseId)} ${describeTarget(e)}`).join(', ')}
                </p>
                {lastNext && <p className="small faint">Última vez: {formatRelative(lastNext.date, today).toLowerCase()}</p>}
              </div>
              <div className="grid-2">
                <button className="btn btn-primary" onClick={() => void start(next)}>
                  Empezar
                </button>
                <button className="btn" onClick={() => go('workout')}>
                  Otra rutina
                </button>
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="title">Hoy no toca ninguna rutina</div>
                <p className="small muted">Descansa, o entrena lo que te apetezca.</p>
              </div>
              <button className="btn" onClick={() => go('workout')}>
                <IconDumbbell size={20} /> Ir a entrenar
              </button>
            </>
          )}
        </section>
      )}

      {workouts.length > 0 && (
        <section className="card" aria-label="Esta semana">
          <div className="spread">
            <h2 className="section-title">Esta semana</h2>
            <span className="small muted num">
              {plural(inWeek, 'día', 'días')}
              {streak > 1 && ` · ${streak} semanas seguidas`}
            </span>
          </div>
          <ol className="week">
            {week.map((d, i) => (
              <li
                key={d}
                className={`${trained.has(d) ? 'on' : ''}${d === today ? ' today' : ''}`}
                aria-label={`${formatLong(d)}${trained.has(d) ? ': entrenado' : ''}`}
              >
                <span className="tiny">{DAY_LETTER[i]}</span>
                <span className="dot">{trained.has(d) ? <IconCheck size={18} /> : Number(d.slice(8))}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {ema.length > 1 && daysBetween(ema.at(-1)!.date, today) <= 30 && (
        <button className="card spread" onClick={() => go('progress')}>
          <span>
            <span className="small muted">Tendencia de peso</span>
            <br />
            <span className="big-num">{fmtNum(ema.at(-1)!.value, 1)} kg</span>
          </span>
          <span className="small muted num">{fmtSigned(weeklyRate(ema.slice(-14)))} kg por semana</span>
        </button>
      )}
      {weights.at(-1)?.date !== today && <WeightLog today={today} current={undefined} last={weights.at(-1)?.kg} />}

      {open && <WorkoutSheet workout={open} onClose={() => setOpen(null)} />}
      {calculating && <EnergySheet onClose={() => setCalculating(false)} />}
    </>
  );
}
