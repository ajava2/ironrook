import { memo, useState } from 'react';
import { fmtNum } from '../../core/format';
import { isSetPR, type ExerciseHistory } from '../../core/oneRepMax';
import type { Exercise, WorkoutExercise, WorkoutSet } from '../../core/types';
import { DecimalInput } from '../../ui/DecimalInput';
import { IconCheck, IconMore, IconPlus, IconTrash, IconTrophy } from '../../ui/icons';

const DEFAULT_STEP = 2.5;

export interface ExerciseCardProps {
  index: number;
  meta: Exercise | undefined;
  exercise: WorkoutExercise;
  previous: WorkoutSet[];
  record: ExerciseHistory | undefined;
  onUpdateSet: (exIdx: number, setIdx: number, patch: Partial<WorkoutSet>) => void;
  onToggleSet: (exIdx: number, setIdx: number) => void;
  onAddSet: (exIdx: number) => void;
  onRemoveSet: (exIdx: number, setIdx: number) => void;
  onMenu: (exIdx: number) => void;
}

function ExerciseCardImpl({
  index,
  meta,
  exercise,
  previous,
  record,
  onUpdateSet,
  onToggleSet,
  onAddSet,
  onRemoveSet,
  onMenu,
}: ExerciseCardProps) {
  // La serie en curso (la primera sin hacer) se abre sola; tocar un número abre otra.
  const [opened, setOpened] = useState<number | null>(null);
  const current = opened ?? exercise.sets.findIndex((s) => !s.done);
  const step = meta?.increment ?? DEFAULT_STEP;

  return (
    <section className="card exercise-card">
      <header>
        <div>
          <div className="title">{meta?.name ?? exercise.exerciseId}</div>
          <div className="small faint">
            {record ? `Tu mejor marca: ${fmtNum(record.bestWeight)} kg` : 'Primera vez: hoy marcas tu referencia'}
          </div>
        </div>
        <button className="icon-btn" onClick={() => onMenu(index)} aria-label={`Opciones de ${meta?.name ?? 'ejercicio'}`}>
          <IconMore />
        </button>
      </header>

      <div className="set-cols" aria-hidden="true">
        <span>Serie</span>
        <span>Anterior</span>
        <span>kg</span>
        <span>Reps</span>
        <span />
      </div>
      <ol className="set-table">
        {exercise.sets.map((set, i) => {
          const prev = previous[i] ?? previous.at(-1);
          const pr = isSetPR(set, record);
          const isCurrent = i === current;
          return (
            <li key={i} className={`set-row${set.done ? ' done' : ''}${isCurrent ? ' current' : ''}`}>
              <div className="set-line">
                <button
                  className={`set-idx${pr ? ' record' : ''}`}
                  aria-label={`Serie ${i + 1}${pr ? ', récord' : ''}`}
                  aria-expanded={isCurrent}
                  onClick={() => setOpened(opened === i ? null : i)}
                >
                  {pr ? <IconTrophy size={20} /> : i + 1}
                </button>
                <button
                  className="set-prev"
                  disabled={!prev || set.done}
                  aria-label={prev ? `Copiar lo anterior: ${fmtNum(prev.weight)} kg por ${prev.reps}` : 'Sin datos anteriores'}
                  onClick={() => prev && onUpdateSet(index, i, { weight: prev.weight, reps: prev.reps })}
                >
                  {prev ? `${fmtNum(prev.weight)} × ${prev.reps}` : '—'}
                </button>
                <DecimalInput
                  className="set-input"
                  label={`Peso serie ${i + 1}`}
                  value={set.weight}
                  onChange={(weight) => onUpdateSet(index, i, { weight })}
                />
                <DecimalInput
                  className="set-input"
                  integer
                  label={`Repeticiones serie ${i + 1}`}
                  value={set.reps}
                  onChange={(reps) => onUpdateSet(index, i, { reps })}
                />
                <button
                  className={`check-btn${set.done ? ' on' : ''}`}
                  onClick={() => {
                    setOpened(null);
                    onToggleSet(index, i);
                  }}
                  aria-pressed={set.done}
                  aria-label={`Completar serie ${i + 1}`}
                >
                  <IconCheck size={20} />
                </button>
              </div>
              {isCurrent && (
                <div className="set-tools">
                  <button onClick={() => onUpdateSet(index, i, { weight: Math.max(0, set.weight - step) })}>−{fmtNum(step)} kg</button>
                  <button onClick={() => onUpdateSet(index, i, { weight: set.weight + step })}>+{fmtNum(step)} kg</button>
                  <button onClick={() => onUpdateSet(index, i, { reps: Math.max(0, set.reps - 1) })}>−1 rep</button>
                  <button onClick={() => onUpdateSet(index, i, { reps: set.reps + 1 })}>+1 rep</button>
                  <button
                    className="icon-btn"
                    disabled={exercise.sets.length === 1}
                    aria-label={`Quitar serie ${i + 1}`}
                    onClick={() => {
                      setOpened(null);
                      onRemoveSet(index, i);
                    }}
                  >
                    <IconTrash size={18} />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <button className="btn btn-ghost btn-sm btn-block" onClick={() => onAddSet(index)}>
        <IconPlus size={18} /> Añadir serie
      </button>
    </section>
  );
}

export const ExerciseCard = memo(ExerciseCardImpl);
