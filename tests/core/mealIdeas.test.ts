import { describe, expect, it } from 'vitest';
import { explainMeals, foodsIn, mealTarget, suggestMeals } from '../../src/core/mealIdeas';
import { BUILTIN_FOODS } from '../../src/data/foodDb';
import { DISHES } from '../../src/data/dishes';
import { SLOTS } from '../../src/core/meals';

const day = { kcal: 2400, protein: 150, carbs: 280, fat: 70 };
const ideas = (slot: (typeof SLOTS)[number], target: typeof day, have = '') => suggestMeals(DISHES, BUILTIN_FOODS, { slot, target, have, limit: 40 });

describe('lo que le toca a cada comida', () => {
  it('la cena cierra el día y el desayuno deja sitio a lo demás', () => {
    expect(mealTarget(day, 'dinner', ['breakfast', 'lunch'])).toEqual(day);
    expect(mealTarget(day, 'breakfast', []).kcal).toBe(600);
    // Sin nada apuntado, la cena no carga con el día entero.
    expect(mealTarget(day, 'dinner', [], day)).toEqual({ kcal: 960, protein: 60, carbs: 112, fat: 28 });
    // Si la cena ya está apuntada, la comida se queda con su parte.
    expect(mealTarget(day, 'snack', ['dinner'])).toEqual(day);
  });
});

describe('platos ajustados', () => {
  it('todos los ingredientes existen y las raciones son de persona', () => {
    for (const slot of SLOTS)
      for (const kcal of [250, 500, 700, 1000])
        for (const s of ideas(slot, { kcal, protein: kcal * 0.06, carbs: kcal * 0.11, fat: kcal * 0.03 })) {
          expect(s.items.every((i) => i.grams >= 5 && i.grams <= 600), s.name).toBe(true);
          if (s.items.some((i) => i.name === 'Huevo')) expect(s.items.find((i) => i.name === 'Huevo')!.grams % 60).toBe(0);
        }
  });

  it('las primeras ideas se acercan a las calorías y a la proteína', () => {
    for (const [slot, kcal, protein] of [['breakfast', 500, 30], ['lunch', 750, 50], ['dinner', 600, 45], ['snack', 300, 20]] as const)
      for (const s of ideas(slot, { kcal, protein, carbs: kcal * 0.11, fat: kcal * 0.03 }).slice(0, 3)) {
        expect(Math.abs(s.macros.kcal - kcal) / kcal, `${s.name} ${s.macros.kcal}`).toBeLessThan(0.12);
        expect(s.macros.protein, s.name).toBeGreaterThan(protein * 0.8);
      }
  });

  it('más hambre, más cantidad', () => {
    const grams = (kcal: number) => ideas('lunch', { kcal, protein: 45, carbs: 80, fat: 20 }).find((s) => s.id === 'pollo_arroz')!.items[1]!.grams;
    expect(grams(900)).toBeGreaterThan(grams(500));
  });
});

describe('con lo que hay en la nevera', () => {
  it('lee los ingredientes escritos de corrido', () => {
    expect(foodsIn('Tengo huevos, tomate frito y un poco de arroz. ¿Qué hago?', BUILTIN_FOODS).map((f) => f.name)).toEqual(['Huevo', 'Tomate frito', 'Arroz cocido']);
    expect(foodsIn('¿qué como hoy?', BUILTIN_FOODS)).toEqual([]);
  });

  it('propone primero lo que sale sin comprar nada y avisa de lo que falta', () => {
    const r = ideas('dinner', { kcal: 600, protein: 35, carbs: 70, fat: 20 }, 'huevos, arroz y tomate frito');
    expect(r[0]).toMatchObject({ id: 'arroz_cubana', missing: [] });
    expect(r.every((s) => s.missing.length <= 1)).toBe(true);
  });

  it('si ningún plato encaja, monta uno con lo que hay', () => {
    const [first] = ideas('dinner', { kcal: 600, protein: 40, carbs: 60, fat: 20 }, 'gambas, boniato y calabacín');
    expect(first!.name).toBe('Gambas, boniato asado y calabacín');
    expect(first!.missing).toEqual([]);
  });

  it('sin proteína no se inventa un plato: lo dice y pregunta', () => {
    const have = foodsIn('lechuga y kétchup', BUILTIN_FOODS);
    expect(ideas('dinner', day, 'lechuga y kétchup')).toEqual([]);
    expect(explainMeals('dinner', day, [], have)).toContain('¿Qué más tienes?');
  });

  it('con el día cumplido no empuja a comer', () => {
    expect(explainMeals('dinner', { kcal: 40, protein: 0, carbs: 0, fat: 0 }, [], [])).toContain('ya has llegado');
  });
});
