import { useMemo, useState } from 'react';
import { nowTime } from '../../core/dates';
import { fmtNum } from '../../core/format';
import { mealTarget, suggestMeals, type MealSuggestion } from '../../core/mealIdeas';
import { SLOT_LABEL, slotForTime, slotOf } from '../../core/meals';
import type { ISODate, MealSlot } from '../../core/types';
import { DISHES } from '../../data/dishes';
import { BUILTIN_FOODS } from '../../data/foodDb';
import { useDaySummary } from '../../state/useDaySummary';
import { IconChevron } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { Skeleton } from '../../ui/States';
import { ReviewSheet } from './ReviewSheet';
import { SlotPicker } from './SlotPicker';
import { useAddMeal } from './useAddMeal';
import './nutrition.css';

const SHOWN = 6;
/** Con el día ya cumplido se enseña una ración pequeña, no un plato de 0 kcal. */
const LIGHT = { kcal: 250, protein: 20, carbs: 25, fat: 8 };

interface Props {
  date: ISODate;
  dayLabel: string;
  slot?: MealSlot;
  onClose: () => void;
}

/** Platos típicos con las cantidades ajustadas a lo que falta en el día. Se retocan antes de apuntarlos. */
export function MealIdeasSheet({ date, dayLabel, slot: initial, onClose }: Props) {
  const day = useDaySummary(date);
  const { addMeal, saveFavorite } = useAddMeal();
  const [slot, setSlot] = useState(() => initial ?? slotForTime(nowTime()));
  const [have, setHave] = useState('');
  const [all, setAll] = useState(false);
  const [chosen, setChosen] = useState<MealSuggestion>();

  const target = useMemo(() => mealTarget(day.remaining, slot, day.meals.map(slotOf), day.targets), [day.remaining, day.meals, day.targets, slot]);
  const full = target.kcal < 120;
  const ideas = useMemo(
    () => suggestMeals(DISHES, BUILTIN_FOODS, { slot, target: full ? LIGHT : target, have, limit: DISHES.length }),
    [slot, target, full, have],
  );

  if (chosen) {
    return (
      <ReviewSheet
        title="Revisa las cantidades"
        draft={{ name: chosen.name, items: chosen.items, notes: chosen.how }}
        slot={slot}
        confirmLabel={`Añadir a ${dayLabel}`}
        onClose={() => setChosen(undefined)}
        onConfirm={async (name, items, at, fav) => {
          onClose();
          await addMeal(name, items, 'quick', at, date);
          if (fav) await saveFavorite(name, items, chosen.emoji);
        }}
      />
    );
  }

  return (
    <Sheet title="Ideas para comer" onClose={onClose}>
      <div className="col">
        <SlotPicker value={slot} onChange={setSlot} />
        <label className="field">
          ¿Qué tienes en casa? (opcional)
          <input
            className="input"
            placeholder="Huevos, arroz, tomate…"
            enterKeyHint="search"
            autoComplete="off"
            value={have}
            onChange={(e) => setHave(e.target.value)}
          />
        </label>
        {day.loading ? (
          <Skeleton heights={[60, 60, 60]} />
        ) : (
          <>
            <p className="small muted num">
              {full
                ? 'Ya has llegado a tus calorías de hoy. Si tienes hambre, estas raciones son pequeñas.'
                : `Para esta comida te tocan unas ${fmtNum(target.kcal)} kcal y ${fmtNum(target.protein)} g de proteína. Las raciones ya van ajustadas.`}
            </p>
            {ideas.length === 0 && (
              <p className="note" role="status">
                Con eso no me sale ningún plato. Escribe alguna cosa más que tengas, sobre todo una proteína: huevos, atún, pollo, legumbres…
              </p>
            )}
            {ideas.length > 0 && (
              <div className="list" aria-label={`Ideas para ${SLOT_LABEL[slot].toLowerCase()}`}>
                {ideas.slice(0, all ? undefined : SHOWN).map((s) => (
                  <button key={s.id} className="list-row" onClick={() => setChosen(s)}>
                    <span className="idea-emoji" aria-hidden="true">
                      {s.emoji}
                    </span>
                    <span className="grow">
                      <span className="title">{s.name}</span>
                      <br />
                      <span className="small faint num">
                        {fmtNum(s.macros.kcal, 0)} kcal · {fmtNum(s.macros.protein, 0)} g de proteína · {s.minutes} min
                      </span>
                      {s.missing.length > 0 && (
                        <>
                          <br />
                          <span className="small idea-missing">Te falta: {s.missing.join(', ').toLowerCase()}</span>
                        </>
                      )}
                    </span>
                    <span className="chevron">
                      <IconChevron size={20} />
                    </span>
                  </button>
                ))}
              </div>
            )}
            {!all && ideas.length > SHOWN && (
              <button className="btn btn-ghost" onClick={() => setAll(true)}>
                Ver las {ideas.length}
              </button>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}
