import { addDays, formatWeekday } from './dates';
import { fmtNum, fmtSigned } from './format';
import { sumMacros } from './macros';
import { completedSets, estimate1RM } from './oneRepMax';
import { rankByRemaining } from './suggest';
import type { DailyTargets } from './targets';
import { describeTimed, kindOf } from './sets';
import { emaTrend, weeklyRate, type DatedValue } from './trend';
import type { BodyWeight, Exercise, Favorite, ISODate, Macros, MealEntry, Profile, Workout } from './types';
import { e1rmHistory, mostTrained, workoutVolume, type Catalog } from './volume';

export interface CoachSnapshot {
  date: ISODate;
  profile: Profile;
  day: DailyTargets & { consumed: Macros; remaining: Macros };
  mealsToday: MealEntry[];
  recentWorkouts: Workout[];
  weights: BodyWeight[];
  favorites: Favorite[];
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
  lines.push(
    `Eres el coach personal de entrenamiento y nutrición de una persona de ${profile.heightCm} cm y ${profile.weightKg} kg. Lo que busca, en sus palabras: ${profile.goal}.`,
    'Responde en español, directo y concreto, sin relleno, en menos de 180 palabras salvo que te pidan detalle. Usa los números del contexto.',
    'No des por hecho lesiones, gustos ni experiencia: si importan para la respuesta y no están aquí, pregunta. Ante dolor o lesión, recomienda consultar con un profesional.',
    '',
    `## Hoy (${formatWeekday(s.date)})`,
    `Objetivo: ${fmt(day.targets)}${day.legDay ? ` (incluye +${day.bonusKcal} kcal en carbos por día de pierna pesada, ${day.lowerBodySets} series)` : ''}`,
    `Consumido: ${fmt(day.consumed)}`,
    `Falta: ${fmt(day.remaining)}`,
  );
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
