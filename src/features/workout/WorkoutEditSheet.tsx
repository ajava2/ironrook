import { useState } from 'react';
import { today } from '../../core/dates';
import { finalizeWorkout, sessionStats } from '../../core/session';
import { kindOf, setLabels } from '../../core/sets';
import type { Workout, WorkoutSet } from '../../core/types';
import { EXERCISE_MAP, exerciseName } from '../../data/catalog';
import { DecimalInput } from '../../ui/DecimalInput';
import { DurationInput } from '../../ui/DurationInput';
import { IconPlus, IconX } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';

const NOTE_MAX = 500;
const MAX_MINUTES = 1440;

/** Corregir un entreno guardado: un peso mal puesto, una serie olvidada o el día equivocado. */
export function WorkoutEditSheet({ workout, onSave, onClose }: { workout: Workout; onSave: (w: Workout) => void; onClose: () => void }) {
  const { minutes: initialMinutes } = sessionStats(workout);
  const [draft, setDraft] = useState(workout);
  const [minutes, setMinutes] = useState(initialMinutes);
  const max = today();
  const result = finalizeWorkout(draft);
  const valid = draft.name.trim() !== '' && draft.date !== '' && draft.date <= max && result.exercises.length > 0;

  const setSets = (exIdx: number, fn: (sets: WorkoutSet[]) => WorkoutSet[]) =>
    setDraft((w) => ({ ...w, exercises: w.exercises.map((ex, i) => (i === exIdx ? { ...ex, sets: fn(ex.sets) } : ex)) }));
  const patch = (exIdx: number, setIdx: number, p: Partial<WorkoutSet>) =>
    setSets(exIdx, (sets) => sets.map((s, j) => (j === setIdx ? { ...s, ...p } : s)));

  const save = () =>
    onSave({
      ...result,
      name: draft.name.trim(),
      note: draft.note?.trim() || undefined,
      finishedAt: minutes === initialMinutes ? workout.finishedAt : workout.startedAt + minutes * 60_000,
    });

  return (
    <Sheet title="Corregir entreno" onClose={onClose} dirty={draft !== workout || minutes !== initialMinutes}>
      <div className="col">
        <label className="field">
          Nombre
          <input className="input" value={draft.name} maxLength={60} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </label>
        <div className="grid-2">
          <label className="field">
            Día
            <input className="input" type="date" max={max} value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
          </label>
          <label className="field">
            Minutos
            <DecimalInput className="input" label="Minutos" integer max={MAX_MINUTES} value={minutes} onChange={setMinutes} />
          </label>
        </div>

        {draft.exercises.map((ex, i) => {
          const strength = kindOf(EXERCISE_MAP.get(ex.exerciseId), ex.sets) === 'strength';
          const cardio = kindOf(EXERCISE_MAP.get(ex.exerciseId), ex.sets) === 'cardio';
          const labels = setLabels(ex.sets);
          return (
            <div key={i} className="editor-ex">
              <span className="title">{exerciseName(ex.exerciseId)}</span>
              {ex.sets.map((s, j) => (
                <div key={j} className="row edit-set">
                  <span className="set-idx">{labels[j]}</span>
                  {strength ? (
                    <>
                      <DecimalInput className="set-input" label={`Peso serie ${j + 1}`} value={s.weight} onChange={(weight) => patch(i, j, { weight })} />
                      <span className="small faint">kg ×</span>
                      <DecimalInput
                        className="set-input"
                        integer
                        label={`Repeticiones serie ${j + 1}`}
                        value={s.reps}
                        onChange={(reps) => patch(i, j, { reps })}
                      />
                    </>
                  ) : (
                    <>
                      <DurationInput label={`Duración serie ${j + 1}`} value={s.seconds ?? 0} onChange={(seconds) => patch(i, j, { seconds })} />
                      {cardio && (
                        <>
                          <DecimalInput
                            className="set-input"
                            label={`Kilómetros serie ${j + 1}`}
                            value={s.distanceKm ?? 0}
                            onChange={(km) => patch(i, j, { distanceKm: km || undefined })}
                          />
                          <span className="small faint">km</span>
                        </>
                      )}
                    </>
                  )}
                  <button className="icon-btn" aria-label={`Quitar serie ${j + 1}`} onClick={() => setSets(i, (sets) => sets.filter((_, k) => k !== j))}>
                    <IconX size={18} />
                  </button>
                </div>
              ))}
              <button
                className="btn btn-ghost btn-sm"
                onClick={() =>
                  setSets(i, (sets) => {
                    const last = sets.at(-1) ?? workout.exercises[i]!.sets[0]!;
                    return [...sets, { ...last, type: undefined, done: true }];
                  })
                }
              >
                <IconPlus size={18} /> Añadir serie
              </button>
            </div>
          );
        })}

        <label className="field">
          Nota
          <textarea
            className="input"
            rows={2}
            maxLength={NOTE_MAX}
            value={draft.note ?? ''}
            onChange={(e) => setDraft({ ...draft, note: e.target.value || undefined })}
          />
        </label>
        {result.exercises.length === 0 && <p className="note warn">Tiene que quedar al menos una serie. Si no lo hiciste, borra el entreno.</p>}
      </div>
      <div className="sheet-footer">
        <button className="btn btn-primary btn-block" disabled={!valid} onClick={save}>
          Guardar cambios
        </button>
      </div>
    </Sheet>
  );
}
