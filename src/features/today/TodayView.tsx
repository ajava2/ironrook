import { useMemo, useState } from 'react';
import { addDays, daysBetween, formatLong, formatRelative, nowTime } from '../../core/dates';
import { fmtNum, fmtSigned, plural } from '../../core/format';
import { nextTemplate, weekDays, weekStreak } from '../../core/habits';
import { describeTarget } from '../../core/sets';
import { daysOf } from '../../core/templates';
import { emaTrend, weeklyRate } from '../../core/trend';
import type { Workout } from '../../core/types';
import { exerciseName } from '../../data/catalog';
import { MAIN_DEFAULT_NAME } from '../../data/people';
import { useAppData, useLoad } from '../../state/AppData';
import { useDaySummary } from '../../state/useDaySummary';
import { useToday } from '../../state/useToday';
import { IconCheck, IconChevron, IconDumbbell, IconFood, IconPlus, IconSpark } from '../../ui/icons';
import { Skeleton } from '../../ui/States';
import { DayCard } from '../nutrition/DayCard';
import { MealIdeasSheet } from '../nutrition/MealIdeasSheet';
import { WeightLog } from '../progress/WeightLog';
import { EnergySheet } from '../settings/EnergySheet';
import { DayPlanSheet } from '../workout/DayPlanSheet';
import { useStartWorkout } from '../workout/useStartWorkout';
import { WorkoutSheet } from '../workout/WorkoutSheet';
import { workoutSummary } from '../workout/workoutSummary';
import './today.css';

const DAY_LETTER = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const go = (hash: string) => (window.location.hash = hash);

function greeting(): string {
  const now = nowTime();
  if (now < '05:00' || now >= '20:30') return 'Buenas noches';
  return now < '14:00' ? 'Buenos días' : 'Buenas tardes';
}

/** Portada: qué llevas comido, qué toca entrenar y cómo va la semana, sin cambiar de pantalla. */
export function TodayView() {
  const { profile, person } = useAppData();
  const today = useToday();
  const day = useDaySummary(today);
  const start = useStartWorkout();
  const [open, setOpen] = useState<Workout | null>(null);
  const [sheet, setSheet] = useState<'energy' | 'workout' | 'meal'>();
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
    { done: profile.body !== undefined, label: 'Calcula tus calorías', run: () => setSheet('energy') },
    { done: templates.length > 0, label: 'Elige tu rutina', run: () => go('workout') },
    { done: data.anyMeal, label: 'Apunta lo que has comido', run: () => go('nutrition/add') },
  ];
  // Quien ya tiene rutinas y comidas no necesita que le enseñen a empezar.
  const starting = workouts.length === 0 && (templates.length === 0 || !data.anyMeal);

  return (
    <>
      <div>
        <p className="muted small">{formatLong(today)}</p>
        <h2 className="greeting">
          {greeting()}
          {person.name !== MAIN_DEFAULT_NAME && `, ${person.name}`}
        </h2>
      </div>

      {active && (
        <section className="hero">
          <div className="grow">
            <div className="small">Entreno en marcha</div>
            <div className="title">{active.name}</div>
          </div>
          <button className="btn btn-primary" onClick={() => go('workout')}>
            Continuar
          </button>
        </section>
      )}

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

      {!active && doneToday.length === 0 && (
        <section className="hero hero-col" aria-label="Entreno">
          {next ? (
            <>
              <div>
                <div className="small muted">{daysOf(next).length === 0 ? 'Tu siguiente rutina' : 'Hoy toca'}</div>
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
                <div className="title today-name">{starting ? '¿Entrenamos hoy?' : 'Hoy no toca ninguna rutina'}</div>
                <p className="small">
                  {starting ? 'Dime cuánto tiempo tienes y te preparo una sesión ahora mismo.' : 'Descansa, o dime qué te apetece y te preparo una sesión.'}
                </p>
              </div>
              <div className="grid-2">
                <button className="btn btn-primary" onClick={() => setSheet('workout')}>
                  Prepárame una
                </button>
                <button className="btn" onClick={() => go('workout')}>
                  <IconDumbbell size={20} /> Rutinas
                </button>
              </div>
            </>
          )}
        </section>
      )}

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

      <div className="quick-grid">
        <button onClick={() => setSheet('workout')}>
          <IconDumbbell size={24} />
          ¿Qué entreno?
        </button>
        <button onClick={() => setSheet('meal')}>
          <IconFood size={24} />
          ¿Qué como?
        </button>
        <button onClick={() => go('coach')}>
          <IconSpark size={24} />
          Preguntar
        </button>
      </div>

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
      {sheet === 'energy' && <EnergySheet onClose={() => setSheet(undefined)} />}
      {sheet === 'workout' && <DayPlanSheet onClose={() => setSheet(undefined)} />}
      {sheet === 'meal' && <MealIdeasSheet date={today} dayLabel="hoy" onClose={() => setSheet(undefined)} />}
    </>
  );
}
