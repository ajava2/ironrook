import { normalize, type ParsableFood } from './foodText';
import { scaleMacros, sumMacros } from './macros';
import { SLOT_LABEL, SLOTS } from './meals';
import { rankByRemaining } from './suggest';
import type { Macros, MealItem, MealSlot } from './types';

/** Ingrediente de un plato: alias de `foodDb.ts`, gramos y papel. 'p' (proteína) y 'c' (hidratos) se ajustan; lo demás no. */
export type DishPart = [alias: string, grams: number, role?: 'p' | 'c'];

export interface Dish {
  id: string;
  emoji: string;
  name: string;
  slots: MealSlot[];
  parts: DishPart[];
  /** Cómo se hace, en una frase. */
  how: string;
  minutes: number;
}

/** Parte del día que suele llevarse cada comida. */
const SHARE: Record<MealSlot, number> = { breakfast: 0.25, lunch: 0.35, snack: 0.13, dinner: 0.27 };

/** Por mucho que falte, una comida no pasa de esta parte del día: quien no ha apuntado nada no tiene que cenar 2.400 kcal. */
const MAX_SHARE = 0.4;

/**
 * Lo que le toca a esta comida: lo que falta en el día, repartido entre ella y las que quedan por delante. Así la cena cierra
 * el día y el desayuno no se lo come entero.
 */
export function mealTarget(remaining: Macros, slot: MealSlot, eaten: readonly MealSlot[], daily?: Macros): Macros {
  const ahead = SLOTS.slice(SLOTS.indexOf(slot) + 1).filter((s) => !eaten.includes(s));
  const share = SHARE[slot] / (SHARE[slot] + ahead.reduce((n, s) => n + SHARE[s], 0));
  const cap = daily && remaining.kcal > 0 ? Math.min(1, (daily.kcal * MAX_SHARE) / (remaining.kcal * share)) : 1;
  const part = (n: number) => Math.round(n * share * cap);
  return { kcal: part(remaining.kcal), protein: part(remaining.protein), carbs: part(remaining.carbs), fat: part(remaining.fat) };
}

export interface MealSuggestion {
  id: string;
  emoji: string;
  name: string;
  items: MealItem[];
  macros: Macros;
  how: string;
  minutes: number;
  /** Ingredientes del plato que no están entre los que ha dicho que tiene. */
  missing: string[];
}

/** Hay en cualquier cocina: no se cuentan como que faltan. */
const PANTRY = new Set(['Aceite de oliva']);
/** Si tienes lo segundo, te apañas sin lo primero. */
const SWAP: Record<string, string> = { 'Tomate frito': 'Tomate', 'Pan de barra': 'Pan de molde integral', 'Pan de molde integral': 'Pan de barra' };

function roundGrams(food: ParsableFood, grams: number): number {
  // Los huevos van enteros y las rebanadas también: nadie pesa 143 g de huevo.
  if (food.name === 'Huevo' || food.name === 'Pan de molde integral') return Math.max(1, Math.round(grams / food.unitGrams)) * food.unitGrams;
  return Math.max(5, Math.round(grams / (grams >= 50 ? 10 : 5)) * (grams >= 50 ? 10 : 5));
}

interface Resolved {
  food: ParsableFood;
  grams: number;
  role?: 'p' | 'c';
}

const toItems = (parts: readonly Resolved[], p: number, c: number): MealItem[] =>
  parts.map(({ food, grams, role }) => {
    const g = role ? roundGrams(food, grams * (role === 'p' ? p : c)) : grams;
    return { name: food.name, grams: g, ...scaleMacros(food.per100g, g) };
  });

const PROTEIN_STEPS = [0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.35, 1.5, 1.7];
const CARB_STEPS = [0.3, 0.45, 0.6, 0.75, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2];

/**
 * Ajusta la ración: prueba cantidades de la proteína y de los hidratos, siempre dentro de lo que cabe en un plato, y se queda
 * con la que más se acerca a las calorías y la proteína que tocan. Quedarse corto pesa menos que pasarse.
 */
function fit(parts: readonly Resolved[], target: Macros): MealItem[] {
  let best: { items: MealItem[]; error: number } | undefined;
  for (const p of PROTEIN_STEPS)
    for (const c of CARB_STEPS) {
      const items = toItems(parts, p, c);
      const m = sumMacros(items);
      const kcal = (m.kcal - target.kcal) / Math.max(target.kcal, 150);
      const protein = Math.min(0, m.protein - target.protein) / Math.max(target.protein, 15);
      // Un empujón hacia la ración normal, para que a igualdad no salgan cantidades raras.
      const odd = 0.01 * ((p - 1) ** 2 + (c - 1) ** 2);
      const error = kcal * kcal * (kcal > 0 ? 3 : 1) + protein * protein + odd;
      if (!best || error < best.error) best = { items, error };
    }
  return best!.items;
}

const find = (db: readonly ParsableFood[], alias: string) => db.find((f) => f.aliases.includes(alias));

function resolve(dish: Dish, db: readonly ParsableFood[]): Resolved[] {
  return dish.parts.map(([alias, grams, role]) => {
    const food = find(db, alias);
    if (!food) throw new Error(`Alimento desconocido en ${dish.id}: ${alias}`);
    return { food, grams, role };
  });
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Alimentos de la lista que se nombran en el texto, aunque vaya escrito de corrido. Gana siempre el nombre más largo. */
export function foodsIn(text: string, db: readonly ParsableFood[]): ParsableFood[] {
  let rest = ` ${normalize(text).replace(/[^a-z0-9ñ%]+/g, ' ')} `;
  const names = db.flatMap((food) => food.aliases.map((alias) => ({ food, alias }))).sort((a, b) => b.alias.length - a.alias.length);
  const found = new Map<string, { food: ParsableFood; at: number }>();
  for (const { food, alias } of names) {
    const m = new RegExp(`\\b${escape(alias)}(?:s|es)?\\b`).exec(rest);
    if (!m) continue;
    // Se tapa lo encontrado para que "tomate frito" no cuente además como "tomate".
    rest = rest.slice(0, m.index) + '#'.repeat(m[0].length) + rest.slice(m.index + m[0].length);
    const known = found.get(food.name);
    if (!known || known.at > m.index) found.set(food.name, { food, at: m.index });
  }
  return [...found.values()].sort((a, b) => a.at - b.at).map((x) => x.food);
}

type FoodRole = 'protein' | 'carbs' | 'veg' | 'other';

/** Qué papel hace un alimento en un plato, según de dónde salen sus calorías. */
function roleOf({ per100g: m }: ParsableFood): FoodRole {
  if (m.protein >= 10 && m.protein * 4 >= m.kcal * 0.33) return 'protein';
  if (m.kcal < 50 && m.fat < 2) return 'veg';
  return m.carbs * 4 >= m.kcal * 0.55 && m.kcal <= 360 && m.protein >= 1.5 ? 'carbs' : 'other';
}

/** Las que con lo que hay en casa se sirven solas, pero no son un plato. */
const NOT_A_MEAL = /leche|bebida|zumo|cafe|cerveza|refresco|whey|barrita|gazpacho|ketchup|naranja|fresas|melon/;

/** Un plato sencillo solo con lo que hay: una proteína, un hidrato y verdura. */
function improvise(have: readonly ParsableFood[], target: Macros): MealSuggestion | undefined {
  const usable = have.filter((f) => !NOT_A_MEAL.test(normalize(f.name)));
  const protein = usable.find((f) => roleOf(f) === 'protein');
  const carbs = usable.find((f) => roleOf(f) === 'carbs');
  const veg = usable.filter((f) => roleOf(f) === 'veg').slice(0, 2);
  if (!protein || (!carbs && veg.length === 0)) return undefined;
  const parts: Resolved[] = [
    { food: protein, grams: Math.max(protein.unitGrams, protein.name === 'Huevo' ? 120 : 100), role: 'p' },
    ...(carbs ? [{ food: carbs, grams: Math.max(60, carbs.unitGrams), role: 'c' as const }] : []),
    ...veg.map((food) => ({ food, grams: 120 })),
  ];
  const items = fit(parts, target);
  const short = (f: ParsableFood) => normalize(f.aliases[0]!);
  const names = [protein, ...(carbs ? [carbs] : []), ...veg].map((f) => f.name.replace(/ (a la plancha|cocid[oa]s?|\/ ensalada|\(.*\)|de barra).*$/i, '').toLowerCase());
  const title = names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : names[0]!;
  return {
    id: `own_${short(protein)}`,
    emoji: '🍽️',
    name: title.charAt(0).toUpperCase() + title.slice(1),
    items,
    macros: sumMacros(items),
    how: 'La proteína, a la plancha con sal y especias; la verdura, salteada o en crudo; y lo demás, de guarnición.',
    minutes: 15,
    missing: [],
  };
}

export interface IdeasRequest {
  slot: MealSlot;
  target: Macros;
  /** Lo que hay en casa, en texto libre. Vacío = sin restricción. */
  have?: string;
  limit?: number;
}

export function suggestMeals(dishes: readonly Dish[], db: readonly ParsableFood[], { slot, target, have = '', limit = 6 }: IdeasRequest): MealSuggestion[] {
  const own = foodsIn(have, db);
  const names = new Set(own.map((f) => f.name));
  const all = dishes
    .filter((d) => d.slots.includes(slot))
    .map((d): MealSuggestion & { used: number } => {
      const parts = resolve(d, db);
      const items = fit(parts, target);
      const missing = own.length === 0 ? [] : parts.map((p) => p.food.name).filter((n) => !names.has(n) && !names.has(SWAP[n] ?? '') && !PANTRY.has(n));
      const used = parts.filter((p) => names.has(p.food.name)).length;
      return { id: d.id, emoji: d.emoji, name: d.name, items, macros: sumMacros(items), how: d.how, minutes: d.minutes, missing, used };
    })
    // Con ingredientes dichos, solo lo que se puede hacer con ellos o con una sola compra.
    .filter((s) => own.length === 0 || (s.used > 0 && (s.missing.length === 0 || (s.missing.length === 1 && s.used >= 2))));
  const order = new Map(rankByRemaining(all, target).map((r, i) => [r.name, i]));
  const ranked = all
    .sort((a, b) => a.missing.length - b.missing.length || order.get(a.name)! - order.get(b.name)!)
    .map(({ used: _used, ...s }) => s);
  const mine = own.length > 0 ? improvise(own, target) : undefined;
  // Lo improvisado sale con todo lo que hay en casa, así que solo cede el sitio a un plato que tampoco necesite comprar nada.
  if (!mine) return ranked.slice(0, limit);
  const ready = ranked.filter((s) => s.missing.length === 0);
  return [...ready, mine, ...ranked.filter((s) => s.missing.length > 0)].slice(0, limit);
}

const list = (items: readonly MealItem[]) => items.map((i) => (i.name === 'Huevo' ? `${i.grams / 60} ${i.grams === 60 ? 'huevo' : 'huevos'}` : `${i.grams} g de ${i.name.toLowerCase()}`)).join(', ');

/** Respuesta del coach sin IA: qué le toca a esta comida, por qué, y tres maneras de llegar. */
export function explainMeals(slot: MealSlot, target: Macros, ideas: readonly MealSuggestion[], have: readonly ParsableFood[]): string {
  const label = SLOT_LABEL[slot].toLowerCase();
  if (target.kcal < 120) {
    return 'Hoy ya has llegado a tus calorías, así que no hace falta que comas más. Si tienes hambre, algo ligero y con proteína: un yogur proteico, unas claras o una loncha de pavo con tomate.';
  }
  const intro = `Para ${slot === 'snack' ? 'el' : 'la'} ${label}`.replace('la desayuno', 'el desayuno');
  const lines = [
    `${intro} te tocan unas **${target.kcal} kcal** y **${target.protein} g de proteína**: es su parte de lo que te falta hoy.`,
  ];
  if (ideas.length === 0) {
    lines.push('', have.length > 0
      ? `Solo con ${have.map((f) => f.name.toLowerCase()).join(', ')} no me sale un plato completo. Te falta una proteína (huevos, atún, pollo, legumbres…) o algo que la acompañe. ¿Qué más tienes?`
      : 'Dime qué tienes en la nevera y te digo qué hacer con ello.');
    return lines.join('\n');
  }
  lines.push('', have.length > 0 ? 'Con lo que tienes, yo haría:' : 'Tres ideas con las cantidades ya ajustadas a ti:');
  for (const [i, s] of ideas.entries()) {
    lines.push(
      '',
      `**${i + 1}. ${s.name}** (${Math.round(s.macros.kcal)} kcal, ${Math.round(s.macros.protein)} g de proteína, ${s.minutes} min)`,
      `- ${list(s.items)}.`,
      `- ${s.how}`,
      ...(s.missing.length > 0 ? [`- Te faltaría: ${s.missing.join(', ').toLowerCase()}.`] : []),
    );
  }
  lines.push('', '¿Alguno te cuadra? Tócalo aquí abajo para cambiar los gramos y apuntarlo. Si algo no te gusta o no lo tienes, dímelo y busco otra cosa.');
  return lines.join('\n');
}
