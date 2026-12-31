import { useState } from 'react';
import { setsByMuscle } from '../../core/habits';
import { fmtNum, plural } from '../../core/format';
import { sessionStats } from '../../core/session';
import { timedTotals } from '../../core/sets';
import type { Workout } from '../../core/types';
import { EXERCISE_MAP, exerciseName, GROUP_LABEL } from '../../data/catalog';
import { IconTrophy } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { Stat } from './ExerciseSheet';

export interface Finished {
  workout: Workout;
  /** Ejercicios en los que has superado tu mejor marca. */
  records: string[];
  bonusKcal: number;
}

/** Lo que acabas de hacer, nada más terminar. El entreno ya está guardado: cerrar sin más no pierde nada. */
export function FinishSheet({ finished, onNote, onClose }: { finished: Finished; onNote: (note: string) => void; onClose: () => void }) {
  const { workout, records, bonusKcal } = finished;
  const [note, setNote] = useState('');
  const { sets, tonnage, minutes } = sessionStats(workout);
  const { km } = timedTotals(workout.exercises);
  const muscles = setsByMuscle(workout, EXERCISE_MAP);
  const top = muscles[0]?.sets ?? 1;

  const close = () => {
    if (note.trim()) onNote(note.trim());
    onClose();
  };

  return (
    <Sheet title="Entreno guardado" onClose={close}>
      <div className="col">
        <p className="muted small">{workout.name}</p>
        <div className="grid-3">
          <Stat label="Tiempo" value={`${minutes} min`} />
          <Stat label="Series" value={String(sets)} />
          {tonnage > 0 ? (
            <Stat label="Volumen" value={`${fmtNum(tonnage)} kg`} />
          ) : km > 0 ? (
            <Stat label="Distancia" value={`${fmtNum(km)} km`} />
          ) : (
            <Stat label="Ejercicios" value={String(workout.exercises.length)} />
          )}
        </div>
        {records.length > 0 && (
          <div className="record-box">
            <IconTrophy size={22} />
            <span>
              <strong>{plural(records.length, 'récord nuevo', 'récords nuevos')}</strong>
              <br />
              <span className="small">{records.map(exerciseName).join(', ')}</span>
            </span>
          </div>
        )}
        {bonusKcal > 0 && <p className="note">Pierna intensa: tu objetivo de hoy sube {fmtNum(bonusKcal)} kcal.</p>}
        {muscles.length > 0 && (
          <section>
            <h2 className="section-title">Series por músculo</h2>
            {muscles.map((m) => (
              <div key={m.muscle} className="muscle-row small">
                <span>{GROUP_LABEL[m.muscle]}</span>
                <span className="track">
                  <span className="fill" style={{ display: 'block', width: `${(m.sets / top) * 100}%`, background: 'var(--accent)' }} />
                </span>
                <span className="num strong">{m.sets}</span>
              </div>
            ))}
          </section>
        )}
        <label className="field">
          ¿Cómo ha ido?
          <textarea
            className="input"
            rows={2}
            maxLength={500}
            placeholder="Opcional: sensaciones, molestias…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <button className="btn btn-primary" onClick={close}>
          Listo
        </button>
      </div>
    </Sheet>
  );
}
