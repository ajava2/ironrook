import { useState } from 'react';
import { formatLong, formatRelative, today } from '../../core/dates';
import { uid } from '../../core/id';
import { isLogged } from '../../core/oneRepMax';
import { templateFromWorkout } from '../../core/session';
import { describeSet, describeTimed, setLabels } from '../../core/sets';
import type { Workout } from '../../core/types';
import { exerciseName } from '../../data/catalog';
import { useAppData } from '../../state/AppData';
import { useConfirm } from '../../ui/Confirm';
import { IconCopy, IconEdit, IconRepeat, IconTrash } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { ExerciseSheet } from './ExerciseSheet';
import { useStartWorkout } from './useStartWorkout';
import { WorkoutEditSheet } from './WorkoutEditSheet';
import { workoutSummary } from './workoutSummary';
import './workout.css';

/** Un entreno ya hecho: verlo, corregirlo, repetirlo o convertirlo en rutina. */
export function WorkoutSheet({ workout, onClose }: { workout: Workout; onClose: () => void }) {
  const { repo, invalidate, toast } = useAppData();
  const confirm = useConfirm();
  const start = useStartWorkout();
  const [editing, setEditing] = useState(false);
  const [exercise, setExercise] = useState<string | null>(null);

  const remove = async () => {
    const ok = await confirm({
      title: '¿Borrar este entreno?',
      text: `${workout.name}, ${formatRelative(workout.date, today())}. Desaparecerá también de tu progreso.`,
      confirmLabel: 'Borrar',
      danger: true,
    });
    if (!ok) return;
    await repo.deleteWorkout(workout.id);
    onClose();
    invalidate();
    toast('Entreno borrado', 'info', { label: 'Deshacer', run: () => void repo.saveWorkout(workout).then(invalidate) });
  };

  const repeat = async () => {
    onClose();
    await start({ ...templateFromWorkout(workout, ''), id: workout.templateId });
  };

  const saveAsTemplate = async () => {
    const order = (await repo.allTemplates()).length;
    await repo.saveTemplate({ ...templateFromWorkout(workout, uid('tpl')), order });
    invalidate();
    toast(`Rutina «${workout.name}» creada`, 'success');
  };

  if (editing) {
    return (
      <WorkoutEditSheet
        workout={workout}
        onClose={() => setEditing(false)}
        onSave={async (w) => {
          await repo.saveWorkout(w);
          invalidate();
          onClose();
          toast('Entreno corregido', 'success', { label: 'Deshacer', run: () => void repo.saveWorkout(workout).then(invalidate) });
        }}
      />
    );
  }

  return (
    <Sheet title={workout.name} onClose={onClose}>
      <p className="muted small" style={{ marginBottom: 'var(--sp-3)' }}>
        {formatLong(workout.date)} · {workoutSummary(workout)}
      </p>
      {workout.note && <p className="note" style={{ marginBottom: 'var(--sp-3)' }}>{workout.note}</p>}
      {workout.exercises.map((ex, i) => {
        const done = ex.sets.filter(isLogged);
        const labels = setLabels(done);
        return (
          <div key={i} className="detail-ex">
            <button className="title link-title" onClick={() => setExercise(ex.exerciseId)}>
              {exerciseName(ex.exerciseId)}
            </button>
            <ol>
              {done.some((s) => s.reps > 0) ? (
                done.map((s, j) => (
                  <li key={j}>
                    <span className="faint">{labels[j]}</span> {describeSet(s)}
                  </li>
                ))
              ) : (
                <li>{describeTimed(done)}</li>
              )}
            </ol>
          </div>
        );
      })}
      <div className="col" style={{ marginTop: 'var(--sp-3)' }}>
        <button className="btn btn-primary" onClick={() => void repeat()}>
          <IconRepeat size={18} /> Repetir ahora
        </button>
        <div className="grid-2">
          <button className="btn" onClick={() => setEditing(true)}>
            <IconEdit size={18} /> Corregir
          </button>
          <button className="btn" onClick={() => void saveAsTemplate()}>
            <IconCopy size={18} /> Hacer rutina
          </button>
        </div>
        <button className="btn btn-danger" onClick={() => void remove()}>
          <IconTrash size={18} /> Borrar entreno
        </button>
      </div>
      {exercise && <ExerciseSheet id={exercise} onClose={() => setExercise(null)} />}
    </Sheet>
  );
}
