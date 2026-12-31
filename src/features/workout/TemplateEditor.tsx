import { useState } from 'react';
import { uid } from '../../core/id';
import { defaultTarget, kindOf } from '../../core/sets';
import { DAY_NAMES, dayFields, daysOf, moveItem } from '../../core/templates';
import type { Exercise, TemplateExercise, WorkoutTemplate } from '../../core/types';
import { EXERCISE_MAP, exerciseName } from '../../data/catalog';
import { DecimalInput } from '../../ui/DecimalInput';
import { DurationInput } from '../../ui/DurationInput';
import { IconDown, IconPlus, IconTrash, IconUp } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { ExercisePicker } from './ExercisePicker';
import './timer.css';

const DAY_LETTER = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

interface Props {
  /** Rutina a editar. Si es `null` se crea una nueva. */
  initial: WorkoutTemplate | null;
  newId: string;
  onSave: (t: WorkoutTemplate) => void;
  /** Si se pasa, al crear una rutina se ofrece pegar un código. */
  onImport?: () => void;
  onClose: () => void;
  onCreateExercise?: (e: Exercise) => Promise<void>;
}

/** Fila del editor. `key` identifica la fila aunque se mueva o el ejercicio esté repetido. */
type Row = TemplateExercise & { key: string };

/**
 * Campo numérico que deja el texto vacío mientras escribes (si no, no podrías borrar el "3"
 * para escribir un "5") y ajusta al rango permitido al salir del campo.
 */
function NumField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  return (
    <label className="field">
      {label}
      <input
        className="input num"
        inputMode="numeric"
        value={text}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const t = e.target.value.replace(/\D/g, '');
          setText(t);
          if (t !== '') onChange(Math.min(max, Math.max(min, Number.parseInt(t, 10))));
        }}
        onBlur={() => {
          const n = Number.parseInt(text, 10);
          const fixed = Number.isNaN(n) ? min : Math.min(max, Math.max(min, n));
          setText(String(fixed));
          onChange(fixed);
        }}
      />
    </label>
  );
}

/** Lo que se planea en un ejercicio que no es de pesas. */
function TimedFields({ row, workSec, patch }: { row: Row; workSec: number; patch: (p: Partial<TemplateExercise>) => void }) {
  const kind = kindOf(EXERCISE_MAP.get(row.exerciseId));
  const work = (
    <div className="field">
      Duración
      <DurationInput label="Duración" value={workSec} onChange={(n) => patch({ workSec: n })} />
    </div>
  );
  if (kind === 'cardio') {
    return (
      <div className="grid-2">
        {work}
        <label className="field">
          Km (opcional)
          <DecimalInput
            className="input"
            label="Km (opcional)"
            placeholder="—"
            max={1000}
            value={row.distanceKm ?? 0}
            onChange={(km) => patch({ distanceKm: km || undefined })}
          />
        </label>
      </div>
    );
  }
  return (
    <div className="grid-3 timed-fields">
      <NumField label={kind === 'rounds' ? 'Asaltos' : 'Series'} value={row.sets} min={1} max={20} onChange={(n) => patch({ sets: n })} />
      {work}
      <div className="field">
        Descanso
        <DurationInput label="Descanso" value={row.restSec} max={600} onChange={(n) => patch({ restSec: n })} />
      </div>
    </div>
  );
}

export function TemplateEditor({ initial, newId, onSave, onImport, onClose, onCreateExercise }: Props) {
  const [name, setName] = useState(initial?.name ?? '');
  const [days, setDays] = useState(() => (initial ? daysOf(initial) : []));
  const [rows, setRows] = useState<Row[]>(() => (initial?.exercises ?? []).map((e) => ({ ...e, key: uid('row') })));
  const [picking, setPicking] = useState(false);

  const patch = (i: number, p: Partial<TemplateExercise>) => setRows((list) => list.map((e, j) => (j === i ? { ...e, ...p } : e)));

  const canSave = name.trim().length > 0 && rows.length > 0 && rows.every((e) => e.workSec !== 0);

  const build = (): WorkoutTemplate => ({
    id: initial?.id ?? newId,
    name: name.trim().slice(0, 60),
    ...dayFields(days),
    order: initial?.order,
    updatedAt: Date.now(),
    exercises: rows.map(({ key: _key, ...e }) => ({ ...e, repMax: Math.max(e.repMin, e.repMax) })),
  });

  const [original] = useState(() => JSON.stringify({ ...build(), updatedAt: 0 }));
  const dirty = JSON.stringify({ ...build(), updatedAt: 0 }) !== original;

  return (
    <Sheet title={initial ? 'Editar rutina' : 'Nueva rutina'} onClose={onClose} dirty={dirty}>
      <div className="col">
        <label className="field">
          Nombre
          <input
            className="input"
            value={name}
            maxLength={60}
            placeholder="Ej: Boxeo del lunes, Pierna A, Casa…"
            onChange={(e) => setName(e.target.value)}
          />
        </label>

        <div className="field">
          Días (opcional)
          <div className="day-picker" role="group" aria-label="Días de la semana">
            {DAY_NAMES.map((name, i) => {
              const on = days.includes(i);
              return (
                <button
                  key={name}
                  type="button"
                  aria-label={name}
                  aria-pressed={on}
                  onClick={() => setDays((list) => (on ? list.filter((d) => d !== i) : [...list, i]))}
                >
                  {DAY_LETTER[i]}
                </button>
              );
            })}
          </div>
          <span className="hint">Puedes marcar varios. Sin ninguno, la rutina no tiene día fijo.</span>
        </div>

        <h2 className="section-title">Ejercicios</h2>
        {rows.length === 0 && <p className="small muted">Añade los que quieras, en el orden en que los haces. Luego podrás moverlos.</p>}

        {rows.map((e, i) => (
          <div key={e.key} className="editor-ex">
            <div className="spread" style={{ marginRight: -10 }}>
              <span className="title">{exerciseName(e.exerciseId)}</span>
              <div className="row">
                <button className="icon-btn" aria-label="Subir" disabled={i === 0} onClick={() => setRows((l) => moveItem(l, i, i - 1))}>
                  <IconUp size={20} />
                </button>
                <button
                  className="icon-btn"
                  aria-label="Bajar"
                  disabled={i === rows.length - 1}
                  onClick={() => setRows((l) => moveItem(l, i, i + 1))}
                >
                  <IconDown size={20} />
                </button>
                <button className="icon-btn" aria-label="Quitar ejercicio" onClick={() => setRows((l) => l.filter((_, j) => j !== i))}>
                  <IconTrash size={20} />
                </button>
              </div>
            </div>
            {e.workSec === undefined ? (
              <div className="editor-nums">
                <NumField label="Series" value={e.sets} min={1} max={20} onChange={(n) => patch(i, { sets: n })} />
                <NumField label="Reps mín" value={e.repMin} min={1} max={100} onChange={(n) => patch(i, { repMin: n })} />
                <NumField label="Reps máx" value={e.repMax} min={1} max={100} onChange={(n) => patch(i, { repMax: n })} />
                <NumField label="Desc. (s)" value={e.restSec} min={0} max={600} onChange={(n) => patch(i, { restSec: n })} />
              </div>
            ) : (
              <TimedFields row={e} workSec={e.workSec} patch={(p) => patch(i, p)} />
            )}
            <input
              className="input"
              placeholder="Nota (opcional)"
              aria-label={`Nota de ${exerciseName(e.exerciseId)}`}
              maxLength={120}
              value={e.note ?? ''}
              onChange={(ev) => patch(i, { note: ev.target.value || undefined })}
            />
          </div>
        ))}

        <button className="btn btn-block" onClick={() => setPicking(true)}>
          <IconPlus size={18} /> Añadir ejercicio
        </button>
        {onImport && (
          <button className="btn btn-block btn-ghost" onClick={onImport}>
            Me han pasado un código
          </button>
        )}
      </div>

      <div className="sheet-footer">
        <button className="btn btn-primary btn-block" disabled={!canSave} onClick={() => onSave(build())}>
          Guardar rutina
        </button>
      </div>

      {picking && (
        <ExercisePicker
          title="Añadir ejercicio"
          onClose={() => setPicking(false)}
          onCreate={onCreateExercise}
          onPick={(id) => {
            setRows((l) => [...l, { key: uid('row'), ...defaultTarget(id, kindOf(EXERCISE_MAP.get(id))) }]);
            setPicking(false);
          }}
        />
      )}
    </Sheet>
  );
}
