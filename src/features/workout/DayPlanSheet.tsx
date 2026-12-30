import { useMemo, useState } from 'react';
import {
  DEFAULT_REQUEST,
  PLACE_LABEL,
  planDay,
  readRequest,
  SORE_LABEL,
  SORE_NOTE,
  STYLE_LABEL,
  ZONE_LABEL,
  type DayRequest,
} from '../../core/dayPlan';
import { addDays } from '../../core/dates';
import { describeTarget } from '../../core/sets';
import { EXERCISE_MAP, exerciseName } from '../../data/catalog';
import { useLoad } from '../../state/AppData';
import { useToday } from '../../state/useToday';
import { IconRepeat } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { Skeleton } from '../../ui/States';
import { useSaveRoutines } from './useSaveRoutines';
import { useStartWorkout } from './useStartWorkout';

const TIMES = [20, 30, 45, 60, 90];
const keysOf = <K extends string>(o: Record<K, string>) => Object.keys(o) as K[];

function Options<K extends string | number>(props: { label: string; options: readonly K[]; name: (k: K) => string; on: (k: K) => boolean; pick: (k: K) => void }) {
  return (
    <div className="field">
      {props.label}
      <div className="segmented inset" role="group" aria-label={props.label}>
        {props.options.map((k) => (
          <button key={k} type="button" aria-pressed={props.on(k)} onClick={() => props.pick(k)}>
            {props.name(k)}
          </button>
        ))}
      </div>
    </div>
  );
}

function Choices<K extends string>({ label, names, value, onChange }: { label: string; names: Record<K, string>; value: K[]; onChange: (v: K[]) => void }) {
  return (
    <div className="field">
      {label}
      <div className="row wrap" role="group" aria-label={label}>
        {keysOf(names).map((k) => {
          const on = value.includes(k);
          return (
            <button key={k} type="button" className="choice" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== k) : [...value, k])}>
              {names[k]}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Entreno a medida: tiempo, sitio, molestias y lo que hoy no apetece. Funciona sin IA. */
export function DayPlanSheet({ onClose }: { onClose: () => void }) {
  const today = useToday();
  const start = useStartWorkout();
  const saveRoutines = useSaveRoutines();
  const history = useLoad((r) => r.workoutsBetween(addDays(today, -60), today), [today]);
  const [r, setRequest] = useState<DayRequest>(DEFAULT_REQUEST);
  const [text, setText] = useState('');
  const [variant, setVariant] = useState(0);
  const set = (p: Partial<DayRequest>) => {
    setVariant(0);
    setRequest((now) => ({ ...now, ...p }));
  };
  const plan = useMemo(() => (history ? planDay(r, history, EXERCISE_MAP, today, variant) : undefined), [r, history, today, variant]);
  const idea = plan && plan.exercises.length > 0 ? { name: plan.name, exercises: plan.exercises } : undefined;

  return (
    <Sheet title="¿Qué entreno hoy?" onClose={onClose}>
      <div className="col">
        <label className="field">
          Cuéntamelo, o elige abajo
          <textarea
            className="input"
            rows={2}
            placeholder="Me molesta el hombro, no me apetece pierna y tengo una hora"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              set(readRequest(e.target.value, r));
            }}
          />
        </label>
        <Options label={TIMES.includes(r.minutes) ? 'Minutos' : `Minutos: ${r.minutes}`} options={TIMES} name={String} on={(m) => r.minutes === m} pick={(minutes) => set({ minutes })} />
        <Options label="Tipo" options={keysOf(STYLE_LABEL)} name={(k) => STYLE_LABEL[k]} on={(k) => r.style === k} pick={(style) => set({ style })} />
        <Options label="Con qué" options={keysOf(PLACE_LABEL)} name={(k) => PLACE_LABEL[k]} on={(k) => r.place === k} pick={(place) => set({ place })} />
        <Choices label="Hoy me molesta" names={SORE_LABEL} value={r.sore} onChange={(sore) => set({ sore })} />
        {r.style === 'strength' && <Choices label="Hoy no me apetece" names={ZONE_LABEL} value={r.skip} onChange={(skip) => set({ skip })} />}
        {r.sore.length > 0 && <p className="note warn">{SORE_NOTE}</p>}

        {plan ? (
          <section className="card inset col" aria-label="Propuesta">
            {idea && <div className="title">{idea.name}</div>}
            <p className="small muted">{plan.why}</p>
            {idea && (
              <ol className="plan-list">
                {idea.exercises.map((e) => (
                  <li key={e.exerciseId}>
                    <span>{exerciseName(e.exerciseId)}</span> <span className="faint num">{describeTarget(e)}</span>
                  </li>
                ))}
              </ol>
            )}
            {idea && r.style !== 'boxing' && (
              <button className="btn btn-sm" onClick={() => setVariant((v) => v + 1)}>
                <IconRepeat size={18} /> Otra propuesta
              </button>
            )}
          </section>
        ) : (
          <Skeleton heights={[180]} />
        )}
      </div>
      <div className="sheet-footer grid-2">
        <button
          className="btn"
          disabled={!idea}
          onClick={() => {
            onClose();
            void saveRoutines([idea!]);
          }}
        >
          Guardar rutina
        </button>
        <button
          className="btn btn-primary"
          disabled={!idea}
          onClick={() => {
            // Primero se va a la pantalla: cerrar la hoja antes gastaría la entrada del historial a destiempo.
            void start(idea).then(onClose);
          }}
        >
          Empezar
        </button>
      </div>
    </Sheet>
  );
}
