import { searchKey } from './format';
import { scaleMacros } from './macros';
import type { FoodItem, Macros, MealEntry, MealItem, MealSlot } from './types';

export const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'snack', 'dinner'];
export const SLOT_LABEL: Record<MealSlot, string> = { breakfast: 'Desayuno', lunch: 'Comida', snack: 'Picoteo', dinner: 'Cena' };

export function slotForTime(time: string): MealSlot {
  if (time < '05:00') return 'snack';
  if (time < '12:00') return 'breakfast';
  if (time < '16:30') return 'lunch';
  return time < '20:00' ? 'snack' : 'dinner';
}

export function slotOf(m: Pick<MealEntry, 'slot' | 'time'>): MealSlot {
  return m.slot ?? slotForTime(m.time);
}

export function groupBySlot(meals: readonly MealEntry[]): Record<MealSlot, MealEntry[]> {
  const out: Record<MealSlot, MealEntry[]> = { breakfast: [], lunch: [], snack: [], dinner: [] };
  for (const m of meals) out[slotOf(m)].push(m);
  return out;
}

const NAME_MAX = 60;

/** Nombre de una comida a partir de lo que lleva: "Arroz, Pollo y Aceite". */
export function mealName(items: readonly MealItem[]): string {
  const names = items.map((i) => i.name);
  const text = names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : (names[0] ?? '');
  return text.length > NAME_MAX ? `${text.slice(0, NAME_MAX - 1).trimEnd()}…` : text;
}

/** Alimento que se puede añadir, venga de la base interna, de tus productos o de lo que ya has comido. */
export interface FoodChoice {
  key: string;
  name: string;
  detail?: string;
  per100g: Macros;
  /** Cantidad con la que entra en el plato. */
  grams: number;
  /** Otras palabras por las que se encuentra. */
  alias?: string;
}

export function toItem(f: Pick<FoodChoice, 'name' | 'per100g'>, grams: number): MealItem {
  return { name: f.name, grams, ...scaleMacros(f.per100g, grams) };
}

export function choiceFromFood(f: FoodItem): FoodChoice {
  return { key: f.id, name: f.name, detail: f.brand, per100g: f.per100g, grams: 100 };
}

/** Alimentos de comidas pasadas, del más reciente al más antiguo y sin repetir, con la última cantidad. */
export function recentFoods(meals: readonly MealEntry[], limit = 20): FoodChoice[] {
  const seen = new Map<string, FoodChoice>();
  const newest = [...meals].sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  for (const m of newest) {
    for (const it of m.items) {
      const key = searchKey(it.name);
      if (it.grams <= 0 || seen.has(key)) continue;
      const f = 100 / it.grams;
      const per100g = { kcal: it.kcal * f, protein: it.protein * f, carbs: it.carbs * f, fat: it.fat * f };
      seen.set(key, { key: `r_${key}`, name: it.name, per100g, grams: it.grams });
      if (seen.size === limit) return [...seen.values()];
    }
  }
  return [...seen.values()];
}

/**
 * Todas las palabras tienen que aparecer. Primero lo que empieza por lo buscado, y a igualdad el orden de las listas: así lo
 * que ya comes sale antes que la base general. Lo repetido sale una vez; los recientes no guardan la marca, así que se comparan por nombre.
 */
export function searchFoods(query: string, lists: readonly (readonly FoodChoice[])[], limit = 30): FoodChoice[] {
  const q = searchKey(query);
  const words = q.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const found = new Map<string, { food: FoodChoice; rank: number }>();
  const names = new Set<string>();
  for (const food of lists.flat()) {
    const name = searchKey(food.name);
    const text = `${name} ${searchKey(`${food.detail ?? ''} ${food.alias ?? ''}`)}`;
    const id = `${name}|${searchKey(food.detail ?? '')}`;
    if (found.has(id) || (!food.detail && names.has(name)) || !words.every((w) => text.includes(w))) continue;
    names.add(name);
    const rank = name.startsWith(q) ? 0 : ` ${text}`.includes(` ${words[0]}`) ? 1 : 2;
    found.set(id, { food, rank });
  }
  return [...found.values()]
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map((x) => x.food);
}
