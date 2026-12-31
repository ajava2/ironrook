import { useMemo } from 'react';
import { formatRelative } from '../../core/dates';
import { fmtNum } from '../../core/format';
import { isLogged } from '../../core/oneRepMax';
import { describeSet, describeTimed, kindOf, SET_TYPES } from '../../core/sets';
import { e1rmHistory, personalRecords } from '../../core/volume';
import { EXERCISE_MAP, exerciseName, GROUP_LABEL } from '../../data/catalog';
import { useLoad } from '../../state/AppData';
import { useToday } from '../../state/useToday';
import { LineChart, SERIES_COLORS } from '../../ui/charts';
import { IconChart } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { EmptyState, Skeleton } from '../../ui/States';

const SESSIONS_SHOWN = 15;

/** Todo lo que has hecho en un ejercicio: marcas, evolución y las últimas sesiones. */
export function ExerciseSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const today = useToday();
  const meta = EXERCISE_MAP.get(id);
  const all = useLoad((r) => r.allWorkouts(), []);
  const data = useMemo(() => {
    const workouts = (all ?? []).filter((w) => w.exercises.some((ex) => ex.exerciseId === id));
    return {
      workouts,
      record: personalRecords(workouts).get(id),
      points: e1rmHistory(workouts, id).filter((p) => p.e1rm > 0),
    };
  }, [all, id]);
  const { workouts, record, points } = data;
  const strength = kindOf(meta, workouts[0]?.exercises.find((ex) => ex.exerciseId === id)?.sets) === 'strength';

  return (
    <Sheet title={exerciseName(id)} onClose={onClose}>
      {!all ? (
        <Skeleton heights={[72, 180]} />
      ) : workouts.length === 0 ? (
        <EmptyState icon={IconChart} title="Aún no lo has hecho" text="Cuando termines un entreno con este ejercicio, aquí verás tus marcas." />
      ) : (
        <div className="col">
          {meta && (
            <p className="small muted">{[meta.primary, ...(meta.secondary ?? [])].map((m) => GROUP_LABEL[m]).join(' · ')}</p>
          )}
          <div className="grid-3">
            {strength && record && record.bestWeight > 0 && (
              <>
                <Stat label="Más peso" value={`${fmtNum(record.bestWeight)} kg`} />
                <Stat label="Máx. estimado" value={`${fmtNum(record.bestE1RM, 1)} kg`} />
              </>
            )}
            <Stat label="Sesiones" value={String(workouts.length)} />
          </div>
          {points.length > 1 && (
            <div>
              <h2 className="section-title">Máximo estimado (kg)</h2>
              <LineChart
                series={[
                  { id, label: 'Máximo estimado', color: SERIES_COLORS[0], kind: 'line', points: points.map((p) => ({ x: p.date, y: p.e1rm })) },
                ]}
                domain={[points[0]!.date, points.at(-1)!.date]}
                unit="kg"
                endLabels
                ariaLabel="Evolución de tu máximo estimado"
              />
            </div>
          )}
          <h2 className="section-title">Últimas veces</h2>
          <div>
            {[...workouts]
              .reverse()
              .slice(0, SESSIONS_SHOWN)
              .map((w) => {
                const sets = w.exercises.filter((ex) => ex.exerciseId === id).flatMap((ex) => ex.sets.filter(isLogged));
                return (
                  <div key={w.id} className="detail-ex">
                    <div className="small strong">{formatRelative(w.date, today)}</div>
                    <ol>
                      {sets.some((s) => s.reps > 0) ? (
                        sets.map((s, i) => (
                          <li key={i}>
                            {describeSet(s)}
                            {s.type && <span className="faint"> {SET_TYPES[s.type].letter}</span>}
                          </li>
                        ))
                      ) : (
                        <li>{describeTimed(sets)}</li>
                      )}
                    </ol>
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </Sheet>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat-box">
      <span className="tiny muted">{label}</span>
      <strong className="num">{value}</strong>
    </div>
  );
}
