import { nowTime, today } from '../../core/dates';
import { fmtNum } from '../../core/format';
import { uid } from '../../core/id';
import { sumMacros } from '../../core/macros';
import type { ISODate, MealEntry, MealItem, MealSlot, MealSource } from '../../core/types';
import { useAppData } from '../../state/AppData';

/** Apuntar comidas y favoritos desde cualquier pantalla, siempre con «Deshacer». */
export function useAddMeal() {
  const { repo, invalidate, toast } = useAppData();

  const addMeal = async (name: string, items: MealItem[], source: MealSource, slot: MealSlot, on: ISODate = today()) => {
    const meal: MealEntry = { id: uid('m'), date: on, time: nowTime(), slot, name, source, items, updatedAt: Date.now() };
    await repo.saveMeal(meal);
    invalidate();
    toast(`${name} · ${fmtNum(sumMacros(items).kcal)} kcal`, 'success', {
      label: 'Deshacer',
      run: () => void repo.deleteMeal(meal.id).then(invalidate),
    });
  };

  const saveFavorite = async (name: string, items: MealItem[], emoji = '⭐') => {
    await repo.saveFavorite({ id: uid('fav'), name, emoji, items, updatedAt: Date.now() });
    invalidate();
    toast(`${name} está en tus favoritos`, 'success');
  };

  return { addMeal, saveFavorite };
}
