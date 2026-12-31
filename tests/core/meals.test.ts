import { describe, expect, it } from 'vitest';
import { groupBySlot, mealName, recentFoods, searchFoods, slotForTime, slotOf, toItem, type FoodChoice } from '../../src/core/meals';
import type { MealEntry, MealItem } from '../../src/core/types';

const item = (name: string, grams = 100, kcal = 100): MealItem => ({ name, grams, kcal, protein: 10, carbs: 5, fat: 2 });
const meal = (date: string, time: string, items: MealItem[], slot?: MealEntry['slot']): MealEntry => ({
  id: date + time, date, time, name: 'x', source: 'manual', items, updatedAt: 0, ...(slot && { slot }),
});
const food = (name: string, extra: Partial<FoodChoice> = {}): FoodChoice => ({ key: name, name, grams: 100, per100g: { kcal: 1, protein: 0, carbs: 0, fat: 0 }, ...extra });

describe('momentos del día', () => {
  it('se deducen de la hora en las comidas antiguas, y manda el elegido', () => {
    expect(['08:15', '14:30', '17:30', '21:45', '01:00'].map(slotForTime)).toEqual(['breakfast', 'lunch', 'snack', 'dinner', 'snack']);
    expect(slotOf({ time: '23:00', slot: 'breakfast' })).toBe('breakfast');
    const g = groupBySlot([meal('2026-12-24', '08:00', []), meal('2026-12-24', '09:00', [], 'dinner')]);
    expect([g.breakfast.length, g.dinner.length]).toEqual([1, 1]);
  });

  it('el nombre sale de los alimentos y no se desborda', () => {
    expect(mealName([item('Arroz')])).toBe('Arroz');
    expect(mealName([item('Arroz'), item('Pollo'), item('Aceite')])).toBe('Arroz, Pollo y Aceite');
    const long = mealName(Array.from({ length: 9 }, () => item('Pechuga de pavo')));
    expect(long.length).toBeLessThanOrEqual(60);
    expect(long.endsWith('…')).toBe(true);
  });
});

describe('recentFoods', () => {
  it('sin repetir, el más reciente primero y con su última cantidad', () => {
    const r = recentFoods([meal('2026-12-20', '10:00', [item('Arroz', 100, 130)]), meal('2026-12-23', '10:00', [item('arroz', 200, 260), item('Pollo', 0)])]);
    expect(r.map((f) => [f.name, f.grams])).toEqual([['arroz', 200]]);
    expect(toItem(r[0]!, 50).kcal).toBe(65);
  });
});

describe('searchFoods', () => {
  const db = [food('Pan de arroz'), food('Arroz cocido'), food('Plátano', { alias: 'banana' }), food('Yogur', { detail: 'Hacendado' })];
  it('sin tildes, por alias o marca, y primero lo que empieza igual', () => {
    expect(searchFoods('arroz', [db]).map((f) => f.name)).toEqual(['Arroz cocido', 'Pan de arroz']);
    expect(searchFoods('platano', [db])).toHaveLength(1);
    expect(searchFoods('banana', [db])[0]!.name).toBe('Plátano');
    expect(searchFoods('yogur hacen', [db])).toHaveLength(1);
    expect(searchFoods('  ', [db])).toEqual([]);
  });
  it('lo repetido sale una vez, con la versión de la primera lista', () => {
    expect(searchFoods('arroz cocido', [[food('Arroz cocido', { grams: 250 })], db]).map((f) => f.grams)).toEqual([250]);
    const saved = [food('Yogur', { detail: 'Hacendado' }), food('Yogur', { detail: 'Danone' })];
    expect(searchFoods('yogur', [saved, [food('Yogur')]]).map((f) => f.detail)).toEqual(['Hacendado', 'Danone']);
  });
});
