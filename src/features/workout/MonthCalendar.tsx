import { useMemo, useState } from 'react';
import { addDays, formatMonth, startOfWeek } from '../../core/dates';
import { plural } from '../../core/format';
import type { ISODate, Workout } from '../../core/types';
import { IconBack, IconChevron } from '../../ui/icons';
import './workout.css';

const DAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

/** Mes con los días entrenados marcados. Tocar uno abre ese entreno. */
export function MonthCalendar({ workouts, today, onOpen }: { workouts: readonly Workout[]; today: ISODate; onOpen: (w: Workout) => void }) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const byDay = useMemo(() => new Map(workouts.map((w) => [w.date, w])), [workouts]);
  const first = `${month}-01`;
  const start = startOfWeek(first);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  // Sin la última fila si es entera del mes siguiente.
  const shown = cells.filter((_, i) => cells[i - (i % 7)]!.slice(0, 7) <= month);
  const count = workouts.filter((w) => w.date.startsWith(month)).length;

  const move = (dir: 1 | -1) => setMonth(addDays(first, dir === 1 ? 31 : -1).slice(0, 7));

  return (
    <section className="card" aria-label="Calendario de entrenos">
      <div className="calendar-head">
        <button className="icon-btn" aria-label="Mes anterior" onClick={() => move(-1)}>
          <IconBack />
        </button>
        <div className="center">
          <h2 className="section-title">{formatMonth(first)}</h2>
          <span className="tiny faint">{plural(count, 'entreno', 'entrenos')}</span>
        </div>
        <button className="icon-btn" aria-label="Mes siguiente" disabled={month >= today.slice(0, 7)} onClick={() => move(1)}>
          <IconChevron />
        </button>
      </div>
      <div className="calendar">
        {DAYS.map((d) => (
          <span key={d} className="tiny faint" aria-hidden="true">
            {d}
          </span>
        ))}
        {shown.map((d) => {
          const day = Number(d.slice(8));
          const w = byDay.get(d);
          if (!d.startsWith(month)) return <span key={d} />;
          return w ? (
            <button key={d} className="day done" aria-label={`Día ${day}: ${w.name}`} onClick={() => onOpen(w)}>
              <span>{day}</span>
            </button>
          ) : (
            <span key={d} className={`day${d === today ? ' today' : ''}`}>
              <span>{day}</span>
            </span>
          );
        })}
      </div>
    </section>
  );
}
