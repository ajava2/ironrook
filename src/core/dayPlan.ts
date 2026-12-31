import { addDays } from './dates';
import { searchKey } from './format';
import { defaultTarget, kindOf } from './sets';
import type { Exercise, ISODate, MuscleGroup, TemplateExercise, Workout, WorkoutIdea } from './types';
import type { Catalog } from './volume';

/** Entreno a medida del día: cuánto tiempo hay, qué no apetece, qué molesta y con qué se cuenta. */

export type Zone = 'legs' | 'chest' | 'back' | 'shoulders' | 'arms' | 'core';
export type Sore = 'shoulder' | 'knee' | 'lowback' | 'elbow' | 'ankle';
export type Place = 'gym' | 'dumbbells' | 'none';
export type Style = 'strength' | 'boxing' | 'cardio';

export interface DayRequest {
  minutes: number;
  style: Style;
  place: Place;
  /** Lo que hoy no apetece. */
  skip: Zone[];
  /** Lo que hoy molesta. */
  sore: Sore[];
}

export const DEFAULT_REQUEST: DayRequest = { minutes: 60, style: 'strength', place: 'gym', skip: [], sore: [] };

export const ZONE_LABEL: Record<Zone, string> = { legs: 'Pierna', chest: 'Pecho', back: 'Espalda', shoulders: 'Hombro', arms: 'Brazo', core: 'Abdomen' };
export const SORE_LABEL: Record<Sore, string> = { shoulder: 'Hombro', knee: 'Rodilla', lowback: 'Zona lumbar', elbow: 'Codo o muñeca', ankle: 'Tobillo' };
export const STYLE_LABEL: Record<Style, string> = { strength: 'Fuerza', boxing: 'Boxeo', cardio: 'Cardio' };
export const PLACE_LABEL: Record<Place, string> = { gym: 'Gimnasio', dumbbells: 'Mancuernas', none: 'Sin material' };

const ZONE_OF: Partial<Record<MuscleGroup, Zone>> = {
  quads: 'legs',
  hamstrings: 'legs',
  glutes: 'legs',
  adductors: 'legs',
  calves: 'legs',
  chest: 'chest',
  back: 'back',
  shoulders: 'shoulders',
  rear_delts: 'shoulders',
  arms: 'arms',
  core: 'core',
};

const ids = (text: string) => new Set(text.split(/\s+/));

/**
 * Ejercicios que se quedan fuera con cada molestia. Es una lista prudente, no un diagnóstico: ante la duda, fuera. Los ejercicios
 * creados por el usuario no se sabe cómo son, así que con una molestia nunca se proponen.
 */
const LOADS: Record<Sore, (e: Exercise) => boolean> = {
  shoulder: (e) =>
    e.primary === 'shoulders' ||
    e.primary === 'rear_delts' ||
    kindOf(e) === 'rounds' ||
    SHOULDER.has(e.id) ||
    (kindOf(e) === 'strength' && e.shoulderFriendly !== true && !LEG_NO_SHOULDER.has(e.id) && e.primary !== 'core'),
  knee: (e) => e.primary === 'quads' || kindOf(e) === 'rounds' || KNEE.has(e.id),
  lowback: (e) => kindOf(e) === 'rounds' || LOWBACK.has(e.id),
  elbow: (e) => e.primary === 'arms' || ELBOW.has(e.id) || BOXING_HIT.has(e.id),
  ankle: (e) => e.primary === 'calves' || kindOf(e) === 'rounds' || ANKLE.has(e.id),
};
const BOXING_HIT = ids('heavy_bag pad_work speed_bag sparring boxing_class circuit burpees');
const LEG_NO_SHOULDER = ids('hip_thrust bodyweight_squat glute_bridge step_up lunge');
const SHOULDER = ids('dead_hang plank side_plank swimming rowing_machine boxing_class hanging_leg_raise cable_pullover overhead_triceps_ext elliptical mountain_climber superman');
const KNEE = ids('leg_press_high leg_curl lying_leg_curl seated_leg_curl running treadmill boxing_class cycling stationary_bike elliptical rowing_machine mountain_climber hip_thrust glute_bridge');
const LOWBACK = ids(
  'v_squat hack_squat incline_leg_press leg_press_high smith_squat back_squat goblet_squat bulgarian_split_squat lunge deadlift rdl db_rdl barbell_row db_one_arm_row overhead_press hip_thrust crunch cable_crunch hanging_leg_raise rowing_machine running treadmill boxing_class cable_row db_shoulder_press superman mountain_climber step_up barbell_curl',
);
const ELBOW = ids(
  'bench_press db_flat_press db_neutral_press incline_db_press smith_incline_press machine_chest_press incline_machine_press machine_shoulder_press db_shoulder_press overhead_press push_up dips pull_up lat_pulldown neutral_pulldown deadlift rdl db_rdl barbell_row db_one_arm_row dead_hang plank rowing_machine swimming cable_row mountain_climber',
);
const ANKLE = ids('running treadmill walking boxing_class lunge bulgarian_split_squat step_up smith_squat back_squat goblet_squat bodyweight_squat v_squat hack_squat elliptical wall_sit mountain_climber');

const PLACE_EQUIPMENT: Record<Place, ReadonlySet<Exercise['equipment']>> = {
  gym: new Set(['machine', 'smith', 'dumbbell', 'cable', 'barbell', 'bodyweight', 'other']),
  dumbbells: new Set(['dumbbell', 'bodyweight']),
  none: new Set(['bodyweight']),
};
/** De peso corporal, pero hace falta una barra o unas paralelas. */
const NEEDS_BAR = ids('pull_up dips hanging_leg_raise dead_hang');

/** Por músculo, de más a menos recomendable para empezar. Lo que ya haces va siempre delante. */
const PREFERRED: Partial<Record<MuscleGroup, string>> = {
  quads: 'back_squat incline_leg_press hack_squat goblet_squat leg_extension bulgarian_split_squat lunge step_up bodyweight_squat wall_sit',
  hamstrings: 'rdl seated_leg_curl lying_leg_curl leg_curl db_rdl',
  glutes: 'hip_thrust leg_press_high hip_abduction glute_bridge',
  calves: 'calf_raise seated_calf_raise bodyweight_calf_raise',
  chest: 'bench_press machine_chest_press db_flat_press incline_db_press incline_machine_press db_neutral_press pec_deck push_up',
  back: 'lat_pulldown chest_supported_row cable_row barbell_row neutral_pulldown db_one_arm_row pull_up superman',
  shoulders: 'machine_shoulder_press db_shoulder_press db_lateral_raise cable_lateral_raise overhead_press',
  rear_delts: 'face_pull reverse_fly',
  arms: 'cable_curl triceps_pushdown hammer_curl db_curl overhead_triceps_ext bench_dip barbell_curl',
  core: 'plank cable_crunch crunch side_plank hanging_leg_raise mountain_climber',
};

/** Orden de la sesión: lo grande primero, mientras quedan fuerzas. */
const ORDER: MuscleGroup[] = ['quads', 'chest', 'back', 'hamstrings', 'glutes', 'shoulders', 'rear_delts', 'arms', 'calves', 'core'];

export interface DayPlan extends WorkoutIdea {
  minutes: number;
  /** Por qué sale esto y no otra cosa. */
  why: string;
}

function allowed(e: Exercise, r: DayRequest): boolean {
  const zone = ZONE_OF[e.primary];
  if (zone && r.skip.includes(zone)) return false;
  if (r.sore.length > 0 && e.id.startsWith('custom_')) return false;
  if (r.sore.some((s) => LOADS[s](e))) return false;
  if (e.id === 'spanish_squat_iso') return false;
  return PLACE_EQUIPMENT[r.place].has(e.equipment) && !(r.place !== 'gym' && NEEDS_BAR.has(e.id));
}

/** Lo que tarda un ejercicio, con el descanso y el cambio al siguiente. */
export function planMinutes(list: readonly TemplateExercise[]): number {
  const sec = list.reduce((n, e) => n + e.sets * ((e.workSec ?? 40) + e.restSec) + 45, 0);
  return Math.round(sec / 60);
}

function join(words: string[]): string {
  return words.length > 1 ? `${words.slice(0, -1).join(', ')} y ${words.at(-1)}` : (words[0] ?? '');
}

/**
 * Propone un entreno. Reparte entre los músculos que llevan más tiempo sin trabajar, prefiere los ejercicios que ya haces y
 * llena el tiempo que hay. `variant` cambia la propuesta sin cambiar lo pedido.
 */
export function planDay(r: DayRequest, history: readonly Workout[], catalog: Catalog, today: ISODate, variant = 0): DayPlan {
  const limits = [
    ...(r.skip.length > 0 ? [`sin ${join(r.skip.map((z) => ZONE_LABEL[z].toLowerCase()))}`] : []),
    ...(r.sore.length > 0 ? [`cuidando ${join(r.sore.map((s) => SORE_LABEL[s].toLowerCase()))}`] : []),
  ];
  const name = (base: string) => [base, ...limits].join(' · ').slice(0, 60);
  const options = [...catalog.values()].filter((e) => allowed(e, r));
  const done = new Map<string, number>();
  const lastWorked = new Map<MuscleGroup, ISODate>();
  const since = addDays(today, -60);
  for (const w of history) {
    if (w.date < since) continue;
    for (const ex of w.exercises) {
      done.set(ex.exerciseId, (done.get(ex.exerciseId) ?? 0) + 1);
      const m = catalog.get(ex.exerciseId)?.primary;
      if (m && (lastWorked.get(m) ?? '') < w.date) lastWorked.set(m, w.date);
    }
  }

  if (r.style !== 'strength') return planEndurance(r, options, done, variant, name);

  const quick = r.minutes <= 30;
  const target = (id: string): TemplateExercise => {
    const t = defaultTarget(id, kindOf(catalog.get(id)), quick ? 60 : 90);
    return t.workSec === undefined ? t : { ...t, workSec: 40, restSec: 45 };
  };
  const byMuscle = new Map<MuscleGroup, Exercise[]>();
  for (const m of ORDER) {
    const rank = (PREFERRED[m] ?? '').split(' ');
    const place = (e: Exercise) => (rank.includes(e.id) ? rank.indexOf(e.id) : 99);
    const list = options
      .filter((e) => e.primary === m && ['strength', 'time'].includes(kindOf(e)) && (place(e) < 99 || done.has(e.id)))
      .sort((a, b) => (done.get(b.id) ?? 0) - (done.get(a.id) ?? 0) || place(a) - place(b));
    // Otra propuesta: se empieza por el siguiente de la lista.
    const shift = list.length > 0 ? variant % list.length : 0;
    if (list.length > 0) byMuscle.set(m, [...list.slice(shift), ...list.slice(0, shift)]);
  }
  // Primero lo que más tiempo lleva parado. A partir de cuatro días todos están igual de descansados, y manda lo más grande.
  const restedCap = addDays(today, -4);
  const worked = (m: MuscleGroup) => (lastWorked.has(m) && lastWorked.get(m)! > restedCap ? lastWorked.get(m)! : restedCap);
  const muscles = [...byMuscle.keys()].sort((a, b) => worked(a).localeCompare(worked(b)) || ORDER.indexOf(a) - ORDER.indexOf(b));
  const chosen: { muscle: MuscleGroup; ex: TemplateExercise }[] = [];
  for (let round = 0; round < 3; round++) {
    for (const muscle of muscles) {
      const e = byMuscle.get(muscle)![round];
      // Los músculos pequeños tienen bastante con uno o dos.
      if (!e || chosen.length >= 9 || (round > 0 && ['calves', 'core', 'rear_delts', 'glutes'].includes(muscle))) continue;
      const next = target(e.id);
      if (planMinutes([...chosen.map((c) => c.ex), next]) + WARMUP_MIN <= Math.max(r.minutes, 15)) chosen.push({ muscle, ex: next });
    }
  }
  chosen.sort((a, b) => ORDER.indexOf(a.muscle) - ORDER.indexOf(b.muscle));
  const exercises = chosen.map((c) => c.ex);
  const minutes = exercises.length > 0 ? planMinutes(exercises) + WARMUP_MIN : 0;
  const rested = muscles.filter((m) => chosen.some((c) => c.muscle === m) && !lastWorked.has(m)).length < chosen.length && lastWorked.size > 0;
  return {
    name: name(`Hoy, ${r.minutes} min`),
    exercises,
    minutes,
    why:
      exercises.length === 0
        ? 'Con todo eso fuera no me queda un entreno que merezca la pena. Descansa hoy, o camina un rato si te sienta bien.'
        : [
            `Unos ${minutes} minutos, contando ${WARMUP_MIN} de calentamiento.`,
            rested ? 'He puesto por delante lo que hace más días que no trabajas.' : limits.length > 0 ? 'He repartido el trabajo entre lo que sí puedes hacer.' : 'Es una sesión de cuerpo entero, para que no se quede nada atrás.',
            ...(limits.length > 0 ? [`Va ${join(limits)}.`] : []),
          ].join(' '),
  };
}

const WARMUP_MIN = 5;

function planEndurance(
  r: DayRequest,
  options: readonly Exercise[],
  done: ReadonlyMap<string, number>,
  variant: number,
  name: (base: string) => string,
): DayPlan {
  const has = (id: string) => options.some((e) => e.id === id);
  let exercises: TemplateExercise[] = [];
  if (r.style === 'boxing') {
    // Asaltos de 3 minutos con 1 de descanso: 4 minutos cada uno, más el cambio.
    const rounds = Math.max(3, Math.floor((r.minutes - 4) / 4));
    const main = r.place === 'gym' && has('heavy_bag') ? 'heavy_bag' : 'shadow_boxing';
    const skipRope = has('jump_rope') ? Math.max(1, Math.round(rounds * 0.25)) : 0;
    const shadow = has('shadow_boxing') && main !== 'shadow_boxing' ? Math.max(1, Math.round(rounds * 0.25)) : 0;
    const make = (id: string, sets: number) => ({ ...defaultTarget(id, 'rounds'), sets });
    exercises = [
      ...(skipRope ? [make('jump_rope', skipRope)] : []),
      ...(shadow ? [make('shadow_boxing', shadow)] : []),
      ...(has(main) ? [make(main, Math.max(1, rounds - skipRope - shadow))] : []),
    ];
  } else {
    const list = options.filter((e) => kindOf(e) === 'cardio' && e.id !== 'boxing_class').sort((a, b) => (done.get(b.id) ?? 0) - (done.get(a.id) ?? 0));
    // Fuera del gimnasio siempre se puede salir a andar o a correr.
    const pick = list[variant % Math.max(1, list.length)];
    if (pick) exercises = [{ ...defaultTarget(pick.id, 'cardio'), workSec: Math.max(10, r.minutes - 5) * 60 }];
  }
  const minutes = exercises.length > 0 ? planMinutes(exercises) : 0;
  return {
    name: name(`${STYLE_LABEL[r.style]}, ${r.minutes} min`),
    exercises,
    minutes,
    why:
      exercises.length === 0
        ? `Con esa molestia, hoy mejor nada de ${STYLE_LABEL[r.style].toLowerCase()}. Prueba con fuerza, que hay más donde elegir, o descansa.`
        : r.style === 'boxing'
          ? `Unos ${minutes} minutos en asaltos de 3 con 1 de descanso. El reloj te avisa de cada cambio.`
          : `${r.minutes} minutos a un ritmo en el que puedas hablar. Los últimos 5, suaves.`,
  };
}

export const SORE_NOTE = 'Si el dolor es fuerte, va a más o no se quita en unos días, no entrenes esa zona y que te lo mire un profesional.';

/* ---------- Entender lo que se escribe ---------- */

const ZONE_WORDS: Record<Zone, RegExp> = {
  legs: /\bpiernas?\b|\bcuadriceps\b|\bgluteos?\b|\bfemoral(es)?\b/,
  chest: /\bpecho\b|\bpectoral(es)?\b/,
  back: /\bespalda\b/,
  shoulders: /\bhombros?\b/,
  arms: /\bbrazos?\b|\bbiceps\b|\btriceps\b/,
  core: /\babdomen\b|\babdominales\b|\babs\b/,
};
const SORE_WORDS: Record<Sore, RegExp> = {
  shoulder: /\bhombros?\b/,
  knee: /\brodillas?\b/,
  lowback: /\blumbar(es)?\b|\blumbago\b|\bespalda\b|\brinon(es)?\b/,
  elbow: /\bcodos?\b|\bmunecas?\b/,
  ankle: /\btobillos?\b|\bpies?\b/,
};
const PAIN = /\bmolest|\bduel|\bdolor|\blesion|\btocad[oa]\b|\bcargad[oa]\b|\bresentid|\bpinchaz|\btiron\b/;
const REJECT = /\bno me apetece\b|\bno quiero\b|\bsin\b|\bnada de\b|\bpaso de\b|\bmenos\b|\bevitar?\b|\bno (?:tengo ganas de )?(?:hacer|entrenar|toca)\b|\bno tengo ganas\b/;

/** Lo que se pueda sacar de "me molesta el hombro, no quiero pierna y tengo una hora". Lo que no se dice queda como en `base`. */
export function readRequest(text: string, base: DayRequest = DEFAULT_REQUEST): DayRequest {
  const t = searchKey(text);
  const r: DayRequest = { ...base, skip: [...base.skip], sore: [...base.sore] };

  const min = t.match(/(\d{2,3})\s*(?:min|')/);
  const hours = t.match(/(\d(?:[.,]\d)?)\s*(?:h\b|horas?\b)/);
  if (min) r.minutes = Number(min[1]);
  else if (/hora y media/.test(t)) r.minutes = 90;
  else if (/media hora/.test(t)) r.minutes = 30;
  else if (/tres cuartos/.test(t)) r.minutes = 45;
  else if (hours) r.minutes = Math.round(Number(hours[1]!.replace(',', '.')) * 60);
  else if (/\buna hora\b|\b1 hora\b/.test(t)) r.minutes = 60;
  else if (/\bdos horas\b/.test(t)) r.minutes = 120;
  else if (/poco tiempo|rapid[oa]/.test(t)) r.minutes = 30;
  r.minutes = Math.min(120, Math.max(15, r.minutes));

  if (/\bboxe|\bsaco\b|\basaltos\b/.test(t)) r.style = 'boxing';
  else if (/\bcardio\b|\bcorrer\b|\bbici/.test(t)) r.style = 'cardio';
  if (/sin (?:material|nada|pesas|maquinas)|peso corporal/.test(t)) r.place = 'none';
  else if (/mancuernas/.test(t)) r.place = 'dumbbells';
  else if (/\ben casa\b/.test(t)) r.place = 'none';

  // Por trozos: "me duele el hombro y no quiero pierna" habla de dos cosas distintas.
  let mode: 'pain' | 'reject' | undefined;
  for (const part of t.split(/[,.;]|\by\b|\bpero\b|\bni\b/)) {
    if (PAIN.test(part)) mode = 'pain';
    else if (REJECT.test(part)) mode = 'reject';
    else if (part.trim().split(/\s+/).length > 3) mode = undefined;
    if (mode === 'pain') for (const s of Object.keys(SORE_WORDS) as Sore[]) if (SORE_WORDS[s].test(part) && !r.sore.includes(s)) r.sore.push(s);
    // Si lo que duele es un músculo, basta con no trabajarlo. «La espalda» puede ser la zona lumbar o el dorsal: fuera las dos.
    if (mode === 'pain' && /\bpiernas?\b|\bpecho\b|\bbrazos?\b|\bespalda\b/.test(part)) mode = 'reject';
    if (mode === 'reject') for (const z of Object.keys(ZONE_WORDS) as Zone[]) if (ZONE_WORDS[z].test(part) && !r.skip.includes(z)) r.skip.push(z);
  }
  return r;
}
