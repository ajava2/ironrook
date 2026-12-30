import { z } from 'zod';
import { addDays, formatWeekday } from './dates';
import { planMinutes, SORE_NOTE, type DayPlan, type DayRequest } from './dayPlan';
import { ADULT_AGE, PACE } from './energy';
import { fmtNum, fmtSigned, searchKey } from './format';
import { mealTarget } from './mealIdeas';
import { SLOT_LABEL, slotOf } from './meals';
import { sumMacros } from './macros';
import { completedSets, estimate1RM } from './oneRepMax';
import { rankByRemaining } from './suggest';
import type { DailyTargets } from './targets';
import { MealItemSchema } from './schemas';
import { describeTarget, describeTimed, kindOf } from './sets';
import { emaTrend, weeklyRate, type DatedValue } from './trend';
import type { BodyWeight, Exercise, Favorite, ISODate, Macros, MealEntry, MealIdea, MealSlot, Profile, Workout } from './types';
import { e1rmHistory, mostTrained, workoutVolume, type Catalog } from './volume';

export interface CoachSnapshot {
  date: ISODate;
  profile: Profile;
  day: DailyTargets & { consumed: Macros; remaining: Macros };
  mealsToday: MealEntry[];
  recentWorkouts: Workout[];
  weights: BodyWeight[];
  favorites: Favorite[];
  /** La comida que toca ahora: se le dice cuánto le corresponde. */
  slot?: MealSlot;
}

const fmt = (m: Macros) => `${Math.round(m.kcal)} kcal · P ${Math.round(m.protein)} g · C ${Math.round(m.carbs)} g · G ${Math.round(m.fat)} g`;

/** Lo más destacado de un entreno: la mejor serie de cada ejercicio, o el tiempo en los que no son de pesas. */
function bestSetLine(w: Workout, catalog: Catalog): string {
  const tops = w.exercises
    .map((ex) => {
      const timed = ex.sets.filter((s) => s.done && (s.seconds || s.distanceKm));
      if (timed.length > 0) return `${catalog.get(ex.exerciseId)?.name ?? ex.exerciseId} ${describeTimed(timed)}`;
      const best = completedSets(ex.sets).sort((a, b) => estimate1RM(b) - estimate1RM(a))[0];
      return best ? `${catalog.get(ex.exerciseId)?.name ?? ex.exerciseId} ${best.weight}×${best.reps}` : null;
    })
    .filter(Boolean)
    .slice(0, 4);
  return tops.join(', ');
}

export function weightTrendSummary(weights: readonly BodyWeight[]): { trend?: number; weekly?: number } {
  if (weights.length === 0) return {};
  const points: DatedValue[] = weights.map((w) => ({ date: w.date, value: w.kg }));
  const ema = emaTrend(points);
  return { trend: ema.at(-1)!.value, weekly: weeklyRate(ema.slice(-14)) };
}

/**
 * Prompt de sistema con el estado real del usuario. Se regenera en cada mensaje, así el modelo
 * siempre razona con los macros que faltan *ahora*, no con los de cuando empezó la conversación.
 */
export function buildCoachSystemPrompt(s: CoachSnapshot, catalog: Catalog): string {
  const { profile, day } = s;
  const lines: string[] = [];
  const { body } = profile;
  lines.push(
    `Eres el coach de entrenamiento y nutrición de una persona de ${profile.heightCm} cm y ${profile.weightKg} kg${body ? `, ${body.age} años, ${body.sex === 'female' ? 'mujer' : 'hombre'}` : ''}. Lo que busca, en sus palabras: ${profile.goal}.`,
    ...(body ? [`Objetivo elegido: ${PACE[body.pace].label.toLowerCase()}${body.days === undefined ? '' : `, entrenando ${body.days} días por semana`}.`] : []),
    '',
    '## Cómo respondes',
    'En español, como en una conversación normal: cercano, claro y sin prisa. Primero la respuesta y después el porqué, en palabras sencillas, para que la persona aprenda. Unas 250 palabras como mucho, salvo que pida más.',
    'Usa los números de abajo. Si te falta un dato que cambia la respuesta, da ya una propuesta y pregunta una sola cosa al final.',
    'No des por hecho lesiones, gustos ni experiencia. Ante dolor o lesión, propón solo lo que no cargue la zona y recomienda consultar con un profesional.',
    ...(body && body.age < ADULT_AGE ? ['Es menor de edad: nunca le propongas comer menos de lo que gasta ni perder peso. Si lo pide, que lo hable con su médico.'] : []),
    '',
    '## Cuando pregunte qué comer',
    'Da 2 o 3 opciones concretas y distintas, con los gramos de cada ingrediente ajustados a lo que toca en esa comida, y cómo se hace cada una en una frase. Si dice lo que tiene en la nevera, usa solo eso y cosas de cualquier despensa (aceite, sal, especias, ajo, limón), y avisa si falta algo.',
    'Termina ese mensaje con un bloque que la app convierte en botones para apuntarlo. Una entrada por opción, macros del total de esos gramos y nada después:',
    '```comidas',
    '[{"name":"Tortilla con pan","items":[{"name":"Huevo","grams":120,"kcal":172,"protein":15,"carbs":1,"fat":12}]}]',
    '```',
    'No menciones el bloque y no lo pongas si no propones comida.',
    '',
    `## Hoy (${formatWeekday(s.date)})`,
    `Objetivo: ${fmt(day.targets)}${day.legDay ? ` (incluye +${day.bonusKcal} kcal en carbos por día de pierna pesada, ${day.lowerBodySets} series)` : ''}`,
    `Consumido: ${fmt(day.consumed)}`,
    `Falta: ${fmt(day.remaining)}`,
  );
  if (s.slot) {
    const target = mealTarget(day.remaining, s.slot, s.mealsToday.map(slotOf), day.targets);
    lines.push(`Para ${SLOT_LABEL[s.slot].toLowerCase()} (lo próximo) le corresponden unas: ${fmt(target)}`);
  }
  if (s.mealsToday.length) {
    lines.push('Comidas de hoy:');
    for (const m of s.mealsToday) lines.push(`- ${m.time} ${m.name}: ${fmt(sumMacros(m.items))}`);
  } else {
    lines.push('Comidas de hoy: ninguna registrada.');
  }

  lines.push('', '## Entrenos últimos 7 días');
  const since = addDays(s.date, -7);
  const week = s.recentWorkouts.filter((w) => w.date > since);
  if (week.length === 0) lines.push('Ninguno.');
  for (const w of week) {
    const { sets } = workoutVolume(w, catalog, 'all');
    lines.push(`- ${formatWeekday(w.date)} ${w.name}: ${sets > 0 ? `${sets} series de pesas; ` : ''}lo mejor: ${bestSetLine(w, catalog)}`);
  }

  const { trend, weekly } = weightTrendSummary(s.weights);
  if (trend !== undefined) {
    lines.push('', '## Peso', `Tendencia (EMA 7 días): ${trend} kg, ritmo ${weekly! >= 0 ? '+' : ''}${weekly} kg/semana.`);
  }

  if (s.favorites.length) {
    lines.push('', '## Comidas favoritas que suele comer');
    for (const f of s.favorites) lines.push(`- ${f.name}: ${fmt(sumMacros(f.items))}`);
  }
  return lines.join('\n');
}

/* ---------- Entender lo que se pide y lo que contesta la IA ---------- */

export type CoachTopic = 'meal' | 'workout' | 'progress' | 'free';

const MEAL = /\bnevera\b|\bdespensa\b|\breceta|\bque (?:puedo |podria |me )?(?:como|comer|ceno|cenar|cocino|cocinar|desayuno|desayunar|meriendo|merendar|preparo|hago de (?:comer|cenar))\b|\bideas? (?:para|de) (?:comer|comida|cena|cenar|desayun|meri)|\btengo hambre\b/;
const WORKOUT =
  /\bque (?:puedo |podria )?(?:entreno|entrenar)\b|\bentreno de hoy\b|\b(?:monta|hazme|dame|prepara)\w* (?:un|el) entren|\b(?:me |tengo )?(?:molest|duel|dolor)\w*.*\b(?:entren|hoy|gimnasio)|\bno me apetece (?:hacer |entrenar )?(?:pierna|pecho|espalda|hombro|brazo|abdomen)|\btengo (?:solo |esta |unos |una |media |un )*(?:\d+ ?(?:min|h)|hora|rato).*\b(?:entren|libre|gimnasio)|\btengo (?:una )?molestias?\b/;
const PROGRESS = /\bprogres|\bcomo voy\b|\bhe mejorado\b/;

/** De qué va la pregunta. Sirve para contestar sin IA y para darle a la IA los números ya hechos. */
export function topicOf(text: string): CoachTopic {
  const t = searchKey(text);
  if (WORKOUT.test(t)) return 'workout';
  if (MEAL.test(t)) return 'meal';
  return PROGRESS.test(t) ? 'progress' : 'free';
}

/** Comida de la que se habla, si se nombra. */
export function slotInText(text: string): MealSlot | undefined {
  const t = searchKey(text);
  if (/\bcen(?:a|o|ar)\b/.test(t)) return 'dinner';
  if (/\bdesayun/.test(t)) return 'breakfast';
  if (/\bmerend|\bmeriend|\bpicoteo\b|\bpicar\b|\bsnack\b/.test(t)) return 'snack';
  return /\balmuerzo\b|\bpara comer\b|\bmediodia\b/.test(t) ? 'lunch' : undefined;
}

const IdeasSchema = z.array(z.object({ name: z.string().trim().min(1).max(80), items: z.array(MealItemSchema).min(1).max(20) })).max(6);
const MEAL_BLOCK = /```\s*(?:comidas?|json)\b([\s\S]*?)(?:```|$)/gi;

/** Separa lo que se lee de las comidas que van en el bloque. Un bloque mal hecho se quita sin más: el texto sigue valiendo. */
export function splitReply(reply: string): { text: string; meals?: MealIdea[] } {
  const meals: MealIdea[] = [];
  const text = reply
    .replace(MEAL_BLOCK, (_all, json: string) => {
      try {
        meals.push(...IdeasSchema.parse(JSON.parse(json)));
      } catch {
        /* sin botones, pero con respuesta */
      }
      return '';
    })
    .trim();
  return { text: text || (meals.length > 0 ? 'Aquí tienes unas ideas:' : reply.trim()), ...(meals.length > 0 && { meals: meals.slice(0, 6) }) };
}

/** Lo que se le cuenta a la IA del entreno que ya ha montado la app, para que lo explique en vez de inventar otro. */
export function workoutBrief(plan: DayPlan, catalog: Catalog): string {
  if (plan.exercises.length === 0) return `## Entreno de hoy\nLa app no encuentra un entreno que merezca la pena: ${plan.why}`;
  const list = plan.exercises.map((e) => `${catalog.get(e.exerciseId)?.name ?? e.exerciseId} ${describeTarget(e)}`).join('; ');
  return [
    '## Entreno que propone la app para lo que acaba de pedir',
    `${plan.name}: ${list}.`,
    plan.why,
    'Debajo de tu respuesta sale esta lista con un botón para empezar. No propongas otra distinta: explica por qué encaja con lo que pide y en qué fijarse.',
  ].join('\n');
}

/* ---------- Coach local (sin IA): respuestas deterministas para las consultas rápidas ---------- */

export function localDinnerAdvice(s: CoachSnapshot): string {
  const r = s.day.remaining;
  if (r.kcal < 150) {
    return `Hoy ya estás en ${Math.round(s.day.consumed.kcal)} de ${s.day.targets.kcal} kcal. Si tienes hambre, tira de algo casi solo proteína: skyr o queso batido 0 % (~60 kcal y 10 g de proteína por 100 g).`;
  }
  const ranked = rankByRemaining(
    s.favorites.map((f) => ({ name: f.name, macros: sumMacros(f.items) })),
    r,
  );
  const top = ranked.slice(0, 3);
  const lines = [
    `Te faltan **${Math.round(r.kcal)} kcal**, **${Math.round(r.protein)} g de proteína**, ${Math.round(r.carbs)} g de carbos y ${Math.round(r.fat)} g de grasa.`,
    '',
    'Lo que mejor encaja de tus favoritos:',
    ...top.map(
      (c, i) =>
        `${i + 1}. **${c.name}** — ${Math.round(c.macros.kcal)} kcal, P ${Math.round(c.macros.protein)} g${c.fitsKcal ? '' : ' (te pasarías un poco: ponte menos cantidad)'}`,
    ),
  ];
  const best = top[0];
  if (best) {
    const proteinGap = r.protein - best.macros.protein;
    if (proteinGap > 20) lines.push('', `Aun así te quedarían ~${Math.round(proteinGap)} g de proteína: añade un skyr o un batido de whey.`);
  }
  return lines.join('\n');
}

const PROGRESS_SHOWN = 15;

/** Progresión del último mes en los ejercicios de pesas que más haces, y tiempo del resto. */
export function localProgress(s: CoachSnapshot, catalog: Catalog): string {
  const since = addDays(s.date, -30);
  const monthly = s.recentWorkouts.filter((w) => w.date >= since);
  const rows: string[] = [];
  for (const id of mostTrained(monthly)) {
    const hist = e1rmHistory(monthly, id).filter((p) => p.e1rm > 0);
    if (hist.length < 2) continue;
    const first = hist[0]!;
    const last = hist.at(-1)!;
    const delta = Math.round((last.e1rm - first.e1rm) * 10) / 10;
    const pct = Math.round((delta / first.e1rm) * 1000) / 10;
    rows.push(
      `- **${catalog.get(id)?.name ?? id}**: máximo estimado ${fmtNum(first.e1rm)} → ${fmtNum(last.e1rm)} kg (${fmtSigned(pct)} %), última ${fmtNum(last.weight)} × ${last.reps}`,
    );
    if (rows.length === PROGRESS_SHOWN) break;
  }
  const minutes = Math.round(
    monthly.reduce((n, w) => n + w.exercises.reduce((m, ex) => m + ex.sets.reduce((k, x) => k + (x.done ? (x.seconds ?? 0) : 0), 0), 0), 0) / 60,
  );
  if (rows.length === 0 && minutes === 0) {
    return 'Aún no hay dos sesiones del mismo ejercicio en los últimos 30 días para comparar. Registra al menos dos y vuelve a preguntar.';
  }
  return [
    `Últimos 30 días: ${monthly.length} ${monthly.length === 1 ? 'entreno' : 'entrenos'}${minutes > 0 ? `, con ${minutes} min de boxeo, cardio o trabajo por tiempo` : ''}.`,
    ...(rows.length > 0
      ? [
          '',
          ...rows,
          '',
          'Regla práctica: si un ejercicio sube <1 % en un mes con el mismo rango de reps, añade 1 serie o cambia el rango; si sube >5 %, mantén y no toques nada.',
        ]
      : []),
  ].join('\n');
}

const SWAPS_SHOWN = 4;

/** Ejercicios de la misma clase y músculo. Primero, los que además comparten músculos secundarios. */
export function similarExercises(ex: Exercise, catalog: Catalog): Exercise[] {
  const shared = (o: Exercise) => (o.secondary ?? []).filter((m) => ex.secondary?.includes(m)).length;
  return [...catalog.values()]
    .filter((o) => o.id !== ex.id && o.primary === ex.primary && kindOf(o) === kindOf(ex))
    .sort((a, b) => shared(b) - shared(a) || a.name.localeCompare(b.name, 'es'))
    .slice(0, SWAPS_SHOWN);
}

const UPPER_PUSH_PULL = new Set(['chest', 'back', 'shoulders', 'rear_delts']);

export function localSwap(exerciseId: string, catalog: Catalog): string {
  const ex = catalog.get(exerciseId);
  if (!ex) return 'No encuentro ese ejercicio en el catálogo.';
  const options = similarExercises(ex, catalog);
  if (options.length === 0) return `No tengo otro parecido a **${ex.name}**. Puedes crear el tuyo al añadir un ejercicio.`;
  const strength = kindOf(ex) === 'strength';
  return [
    `En lugar de **${ex.name}** puedes hacer:`,
    ...options.map((o, i) => `${i + 1}. **${o.name}**${o.shoulderFriendly && UPPER_PUSH_PULL.has(o.primary) ? ' (más suave para el hombro)' : ''}`),
    '',
    strength
      ? 'Trabajan el mismo músculo principal. Empieza con menos peso del que crees y las mismas repeticiones.'
      : 'Puedes mantener la misma duración y el mismo descanso.',
  ].join('\n');
}

/** Presenta el entreno del día con sus motivos. La lista de ejercicios la pinta la pantalla. */
export function localWorkout(plan: DayPlan, request: DayRequest): string {
  const lines = [plan.exercises.length > 0 ? `Te propongo **${plan.exercises.length} ejercicios** en unos ${Math.max(plan.minutes, planMinutes(plan.exercises))} minutos.` : '', plan.why];
  if (plan.exercises.length > 0) lines.push('Las dos últimas repeticiones de cada serie tienen que costar, pero sin perder la técnica. Si algo te molesta al hacerlo, cámbialo.');
  if (request.sore.length > 0) lines.push(SORE_NOTE);
  if (plan.exercises.length > 0) lines.push('¿Te cuadra? Si tienes menos tiempo, otra molestia o entrenas en casa, dímelo y lo cambio.');
  return lines.filter(Boolean).join('\n\n');
}
