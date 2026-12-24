import { useMemo, useState } from 'react';
import { addDays, formatShort } from '../../core/dates';
import { fmtNum, fmtSigned, parseDecimal, plural } from '../../core/format';
import { averageAdherence, dailyAdherence } from '../../core/progress';
import { emaTrend, weeklyRate } from '../../core/trend';
import type { MuscleGroup } from '../../core/types';
import { e1rmHistory, mostTrained, personalRecords, recordsSince, weeklyMinutes, weeklyVolume } from '../../core/volume';
import { EXERCISE_MAP, exerciseName, GROUP_LABEL } from '../../data/catalog';
import { useAppData, useLoad } from '../../state/AppData';
import { useToday } from '../../state/useToday';
import { BarChart, ChartCard, Legend, LineChart, NEUTRAL_MARK, SERIES_COLORS, type LineSeries } from '../../ui/charts';
import { IconChart } from '../../ui/icons';
import { EmptyState, Skeleton } from '../../ui/States';

const RANGES = [
  { days: 21, label: '3 semanas' },
  { days: 42, label: '6 semanas' },
  { days: 90, label: '3 meses' },
] as const;

const LIFTS_SHOWN = 3;
const MUSCLES = (Object.keys(GROUP_LABEL) as MuscleGroup[]).filter((m) => m !== 'cardio' && m !== 'full_body');
const RECORDS_SHOWN = 6;

export function ProgressView() {
  const { profile } = useAppData();
  const [range, setRange] = useState<number>(21);
  const [muscle, setMuscle] = useState<MuscleGroup | ''>('');
  const [lift, setLift] = useState('');
  const [allRecords, setAllRecords] = useState(false);
  const end = useToday();
  const start = addDays(end, -range);
  const domain: [string, string] = [start, end];

  const data = useLoad(
    async (r) => {
      const [weights, meals, workouts] = await Promise.all([r.allWeights(), r.mealsBetween(start, end), r.allWorkouts()]);
      return { weights, meals, workouts };
    },
    [start, end],
  );

  const ema = useMemo(() => emaTrend((data?.weights ?? []).map((w) => ({ date: w.date, value: w.kg }))), [data]);
  const adherenceDays = useMemo(
    () => (data ? dailyAdherence(data.meals, data.workouts, profile, EXERCISE_MAP) : []),
    [data, profile],
  );
  const recent = useMemo(() => (data?.workouts ?? []).filter((w) => w.date >= start), [data, start]);
  const totalVolume = useMemo(() => weeklyVolume(recent, EXERCISE_MAP, 'all').filter((v) => v.sets > 0), [recent]);
  const volume = useMemo(
    () => (muscle ? weeklyVolume(recent, EXERCISE_MAP, new Set([muscle])).filter((v) => v.sets > 0) : totalVolume),
    [recent, muscle, totalVolume],
  );
  const minutes = useMemo(() => weeklyMinutes(recent), [recent]);
  // De todo el historial, no del periodo: así cada ejercicio conserva su color al cambiar de fechas.
  const lifts = useMemo(() => mostTrained(data?.workouts ?? []), [data]);
  const records = useMemo(() => personalRecords(data?.workouts ?? []), [data]);

  if (!data) return <Skeleton heights={[48, 90, 72, 260]} />;
  const { weights, workouts } = data;

  const inRange = <T extends { date: string }>(xs: readonly T[]) => xs.filter((p) => p.date >= start && p.date <= end);
  const trendNow = ema.at(-1)?.value;
  const rate = weeklyRate(ema.slice(-14));
  // El día en curso está a medias: contarlo bajaría la media sin motivo.
  const lastWeek = adherenceDays.filter((d) => d.date >= addDays(end, -7) && d.date < end);
  const newRecords = recordsSince(records, addDays(end, -30));
  const empty = weights.length === 0 && workouts.length === 0 && data.meals.length === 0;

  const weightSeries: LineSeries[] = [
    { id: 'raw', label: 'Cada día', color: NEUTRAL_MARK, kind: 'dots', points: inRange(weights).map((w) => ({ x: w.date, y: w.kg })) },
    { id: 'ema', label: 'Tendencia', color: SERIES_COLORS[0], kind: 'line', points: inRange(ema).map((p) => ({ x: p.date, y: p.value })) },
  ];

  const liftSeries: LineSeries[] = (lift ? [lift] : lifts.slice(0, LIFTS_SHOWN)).map((id, i) => ({
    id,
    label: exerciseName(id),
    color: SERIES_COLORS[i]!,
    kind: 'line' as const,
    points: e1rmHistory(workouts, id)
      .filter((p) => p.date >= start)
      .map((p) => ({ x: p.date, y: p.e1rm })),
  })).filter((s) => s.points.length > 0);

  const sortedRecords = [...records.values()].filter((r) => r.bestWeight > 0).sort((a, b) => b.bestE1RMDate.localeCompare(a.bestE1RMDate));

  return (
    <>
      {empty ? (
        <section className="card">
          <EmptyState
            icon={IconChart}
            title="Tu progreso empieza hoy"
            text="Apunta tu peso, una comida o un entreno y aquí irán apareciendo las gráficas y tus récords."
          />
        </section>
      ) : (
        <>
          <div className="segmented" role="tablist" aria-label="Periodo">
            {RANGES.map((r) => (
              <button key={r.days} role="tab" aria-selected={range === r.days} onClick={() => setRange(r.days)}>
                {r.label}
              </button>
            ))}
          </div>

          <div className="grid-3">
            <Tile label="Peso" value={trendNow !== undefined ? fmtNum(trendNow, 1) : '—'} detail={ema.length > 1 ? `${fmtSigned(rate)} kg/sem` : 'kg'} />
            <Tile label="Calorías" value={lastWeek.length > 0 ? `${averageAdherence(lastWeek)} %` : '—'} detail="del objetivo, 7 días" />
            <Tile label="Récords" value={workouts.length > 0 ? String(newRecords.length) : '—'} detail="en 30 días" />
          </div>
        </>
      )}

      <WeightLog today={end} current={weights.find((w) => w.date === end)?.kg} />

      {weights.length > 0 && (
        <ChartCard title="Peso corporal" subtitle="La línea quita el ruido de cada día: agua, sal y comidas.">
          <Legend
            items={[
              { label: 'Cada día', color: NEUTRAL_MARK, kind: 'dot' },
              { label: 'Tendencia', color: SERIES_COLORS[0], kind: 'line' },
            ]}
          />
          <LineChart series={weightSeries} domain={domain} unit="kg" ariaLabel="Peso de cada día y su tendencia" />
          <details>
            <summary>Ver los números</summary>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th className="num">Peso</th>
                  <th className="num">Tendencia</th>
                </tr>
              </thead>
              <tbody>
                {inRange(ema)
                  .filter((p) => weights.some((w) => w.date === p.date))
                  .reverse()
                  .map((p) => (
                    <tr key={p.date}>
                      <td>{formatShort(p.date)}</td>
                      <td className="num">{fmtNum(weights.find((w) => w.date === p.date)!.kg)} kg</td>
                      <td className="num">{fmtNum(p.value, 1)} kg</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </details>
        </ChartCard>
      )}

      {adherenceDays.length > 0 && (
        <ChartCard title="Calorías frente a tu objetivo" subtitle="Solo salen los días en los que apuntaste algo.">
          <BarChart
            bars={adherenceDays.map((d) => ({
              key: d.date,
              x: d.date,
              value: d.pct,
              title: `${formatShort(d.date)} · ${fmtNum(d.kcal)} de ${fmtNum(d.target)} kcal`,
            }))}
            domain={domain}
            color={SERIES_COLORS[0]}
            unit="%"
            label="del objetivo"
            refLine={{ value: 100, label: 'Objetivo 100 %' }}
            ariaLabel="Porcentaje del objetivo de calorías cada día"
          />
        </ChartCard>
      )}

      {totalVolume.length > 0 && (
        <ChartCard title="Series de pesas por semana" subtitle="Sin contar las de calentamiento.">
          <select className="input" aria-label="Músculo" value={muscle} onChange={(e) => setMuscle(e.target.value as MuscleGroup | '')}>
            <option value="">Todos los músculos</option>
            {MUSCLES.map((m) => (
              <option key={m} value={m}>
                {GROUP_LABEL[m]}
              </option>
            ))}
          </select>
          {volume.length === 0 ? (
            <p className="small muted">Nada de {GROUP_LABEL[muscle as MuscleGroup].toLowerCase()} en este periodo.</p>
          ) : (
            <BarChart
              bars={volume.map((v) => ({
                key: v.weekStart,
                x: formatShort(v.weekStart),
                value: v.sets,
                title: `Semana del ${formatShort(v.weekStart)} · ${fmtNum(v.tonnage)} kg en total`,
              }))}
              color={SERIES_COLORS[0]}
              unit="series"
              label=""
              ariaLabel="Series por semana"
            />
          )}
        </ChartCard>
      )}

      {minutes.length > 0 && (
        <ChartCard title="Boxeo, cardio y tiempo por semana" subtitle="Minutos de trabajo, sin contar los descansos.">
          <BarChart
            bars={minutes.map((v) => ({ key: v.weekStart, x: formatShort(v.weekStart), value: v.minutes, title: `Semana del ${formatShort(v.weekStart)}` }))}
            color={SERIES_COLORS[0]}
            unit="min"
            label=""
            ariaLabel="Minutos de boxeo, cardio y trabajo por tiempo cada semana"
          />
        </ChartCard>
      )}

      {lifts.length > 0 && (
        <ChartCard title="Fuerza" subtitle="Lo máximo que podrías levantar una vez, calculado con tus series (kg).">
          <select className="input" aria-label="Ejercicio" value={lift} onChange={(e) => setLift(e.target.value)}>
            <option value="">Los que más haces</option>
            {[...lifts]
              .sort((a, b) => exerciseName(a).localeCompare(exerciseName(b), 'es'))
              .map((id) => (
                <option key={id} value={id}>
                  {exerciseName(id)}
                </option>
              ))}
          </select>
          {liftSeries.length === 0 ? (
            <p className="small muted">Sin series en este periodo. Prueba con uno más largo.</p>
          ) : (
            <>
              <Legend items={liftSeries.map((s) => ({ label: s.label, color: s.color, kind: 'line' as const }))} />
              <LineChart series={liftSeries} domain={domain} unit="kg" endLabels ariaLabel="Evolución de tu fuerza máxima estimada" />
            </>
          )}
        </ChartCard>
      )}

      {sortedRecords.length > 0 && (
        <section className="card">
          <h2 className="section-title">Tus mejores marcas</h2>
          <table className="data-table">
            <thead>
              <tr>
                <th>Ejercicio</th>
                <th className="num">Más peso</th>
                <th className="num">Máx. estimado</th>
              </tr>
            </thead>
            <tbody>
              {sortedRecords.slice(0, allRecords ? undefined : RECORDS_SHOWN).map((r) => (
                <tr key={r.exerciseId}>
                  <td>
                    {exerciseName(r.exerciseId)}
                    <div className="tiny faint">{formatShort(r.bestE1RMDate)}</div>
                  </td>
                  <td className="num strong">{fmtNum(r.bestWeight)} kg</td>
                  <td className="num muted">{fmtNum(r.bestE1RM, 1)} kg</td>
                </tr>
              ))}
            </tbody>
          </table>
          {sortedRecords.length > RECORDS_SHOWN && (
            <button className="btn btn-ghost btn-sm btn-block" onClick={() => setAllRecords((v) => !v)}>
              {allRecords ? 'Ver menos' : `Ver los ${sortedRecords.length}`}
            </button>
          )}
        </section>
      )}
    </>
  );
}

function Tile({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="stat-tile">
      <div className="small muted">{label}</div>
      <div className="value num">{value}</div>
      <div className="tiny faint">{detail}</div>
    </div>
  );
}

function WeightLog({ today, current }: { today: string; current: number | undefined }) {
  const { repo, invalidate, toast } = useAppData();
  const [text, setText] = useState('');

  const save = async () => {
    const kg = parseDecimal(text);
    if (kg === undefined || kg < 30 || kg > 300) {
      toast('Escribe un peso entre 30 y 300 kg', 'error');
      return;
    }
    await repo.saveWeight(today, kg);
    setText('');
    invalidate();
    toast(`Peso de hoy: ${fmtNum(kg)} kg`, 'success');
  };

  return (
    <section className="card">
      <label className="field">
        {current === undefined ? '¿Cuánto pesas hoy?' : `Hoy: ${plural(current, 'kg', 'kg')}. Escribe otro para corregirlo.`}
        <span className="row">
          <input
            className="input num"
            inputMode="decimal"
            placeholder="kg"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void save()}
          />
          <button className="btn btn-primary" onClick={() => void save()} disabled={!text.trim()}>
            Guardar
          </button>
        </span>
      </label>
    </section>
  );
}
