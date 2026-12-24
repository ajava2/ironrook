import type { ReactNode } from 'react';
import { fmtNum } from '../../core/format';
import type { DaySummary } from '../../state/useDaySummary';
import { MacroBar } from '../../ui/MacroBar';
import { KcalRing } from './KcalRing';
import './nutrition.css';

/** Calorías que quedan y macros del día. Sale en Hoy y en Nutrición. */
export function DayCard({ day, children }: { day: DaySummary; children?: ReactNode }) {
  return (
    <section className="card" aria-label="Calorías del día">
      <div className="day-summary">
        <KcalRing consumed={day.consumed.kcal} target={day.targets.kcal} />
        <div>
          <MacroBar label="Proteína" value={day.consumed.protein} target={day.targets.protein} color="var(--protein)" />
          <MacroBar label="Hidratos" value={day.consumed.carbs} target={day.targets.carbs} color="var(--carbs)" />
          <MacroBar label="Grasa" value={day.consumed.fat} target={day.targets.fat} color="var(--fat)" />
        </div>
      </div>
      <p className="small faint num" style={{ marginTop: 'var(--sp-3)' }}>
        {fmtNum(day.consumed.kcal, 0)} de {fmtNum(day.targets.kcal, 0)} kcal
        {day.bonusKcal > 0 && ` · incluye ${fmtNum(day.bonusKcal)} por la pierna de hoy`}
      </p>
      {children}
    </section>
  );
}
