/** Modelo de dominio compartido por la capa de datos, los servicios y la UI. */

export interface Macros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export type ISODate = string; // YYYY-MM-DD en hora local

export type MuscleGroup =
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'adductors'
  | 'calves'
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'rear_delts'
  | 'arms'
  | 'core'
  | 'full_body'
  | 'cardio';

/**
 * Qué se apunta en cada serie:
 * strength = peso y repeticiones · rounds = asaltos con descanso · time = series por tiempo ·
 * cardio = duración y distancia.
 */
export type ExerciseKind = 'strength' | 'rounds' | 'time' | 'cardio';

export interface Exercise {
  id: string;
  name: string;
  /** Sin clase = pesas, que es lo que eran todos los ejercicios antes de existir este campo. */
  kind?: ExerciseKind;
  primary: MuscleGroup;
  secondary?: MuscleGroup[];
  /** Otras palabras con las que se puede buscar. */
  tags?: string;
  equipment: 'machine' | 'smith' | 'dumbbell' | 'cable' | 'barbell' | 'bodyweight' | 'other';
  /** Carga baja sobre la articulación glenohumeral (sin rotación interna forzada ni overhead). */
  shoulderFriendly?: boolean;
  /** Paso de carga típico de la máquina/barra, usado por los botones rápidos. */
  increment: number;
}

export interface TemplateExercise {
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  /** Duración de cada asalto o serie. Si existe, el ejercicio va por tiempo y repMin/repMax valen 1. */
  workSec?: number;
  distanceKm?: number;
  note?: string;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  /** Solo en rutinas antiguas, de cuando había que elegir pierna o tren superior. Ya no se usa. */
  focus?: 'legs' | 'upper';
  /** Día habitual (0 = lunes … 6 = domingo). */
  weekday?: number;
  /** Varios días a la semana. Manda sobre `weekday`, que queda como el primero para las versiones anteriores: ver `daysOf`. */
  weekdays?: number[];
  /** Posición en la lista (menor = antes). */
  order?: number;
  updatedAt?: number;
  exercises: TemplateExercise[];
}

/** Sin tipo = serie normal. Las de calentamiento no cuentan para récords, volumen ni 1RM. */
export type SetType = 'warmup' | 'failure' | 'drop';

export interface WorkoutSet {
  type?: SetType;
  weight: number;
  reps: number;
  done: boolean;
  completedAt?: number;
  /** Series por tiempo: segundos de trabajo. En ellas reps = 0, para no contar como volumen ni récord. */
  seconds?: number;
  distanceKm?: number;
}

/** Reloj en marcha de un ejercicio por asaltos, por tiempo o de cardio. Ver `core/intervals.ts`. */
export interface ExerciseTimer {
  startedAt: number;
  pausedAt?: number;
  /** Primera serie que cubre el reloj: las anteriores ya estaban hechas. */
  from: number;
}

export interface WorkoutExercise {
  exerciseId: string;
  restSec: number;
  sets: WorkoutSet[];
  /** Nota de la rutina, para tenerla delante al entrenar. */
  note?: string;
  /** Solo mientras corre; no pasa al historial. */
  timer?: ExerciseTimer;
}

export interface Workout {
  id: string;
  date: ISODate;
  name: string;
  templateId?: string;
  focus?: WorkoutTemplate['focus'];
  startedAt: number;
  finishedAt?: number;
  exercises: WorkoutExercise[];
  /** Comentario libre al terminar. */
  note?: string;
  updatedAt: number;
  demo?: boolean;
}

export interface FoodItem {
  id: string;
  name: string;
  brand?: string;
  barcode?: string;
  per100g: Macros;
  source: 'openfoodfacts' | 'label' | 'ai' | 'manual' | 'builtin';
  updatedAt: number;
}

export interface MealItem extends Macros {
  name: string;
  grams: number;
}

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type MealSource = 'quick' | 'photo' | 'barcode' | 'label' | 'text' | 'manual';

export interface MealEntry {
  id: string;
  date: ISODate;
  time: string; // HH:MM
  /** Sin momento (comidas antiguas) se deduce de la hora: ver `slotOf`. */
  slot?: MealSlot;
  name: string;
  source: MealSource;
  items: MealItem[];
  updatedAt: number;
  demo?: boolean;
}

export interface Favorite {
  id: string;
  name: string;
  emoji: string;
  items: MealItem[];
  updatedAt: number;
}

export interface BodyWeight {
  date: ISODate;
  kg: number;
  updatedAt: number;
  demo?: boolean;
}

export type Sex = 'male' | 'female';
export type Activity = 'low' | 'light' | 'medium' | 'high';
export type GoalPace = 'lose' | 'keep' | 'gain';

/** Respuestas de la calculadora de objetivos, para no preguntarlas cada vez. */
export interface BodyInfo {
  sex: Sex;
  age: number;
  activity: Activity;
  /** Días de entreno por semana (0-7). Sin él, el dato viene de la calculadora antigua, que preguntaba la actividad. */
  days?: number;
  pace: GoalPace;
}

export interface Profile {
  body?: BodyInfo;
  heightCm: number;
  weightKg: number;
  goal: string;
  targets: Macros;
  /** kcal extra que se suman (en carbohidratos) un día de pierna de alto volumen. */
  legDayBonusKcal: number;
  /** Series efectivas de tren inferior a partir de las cuales el día cuenta como "pierna pesada". */
  legDaySetThreshold: number;
  restSec: number;
}

/** Comida propuesta en el chat, lista para revisar y apuntar. */
export interface MealIdea {
  name: string;
  items: MealItem[];
}

/** Entreno propuesto en el chat, listo para empezar. */
export interface WorkoutIdea {
  name: string;
  exercises: TemplateExercise[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  meals?: MealIdea[];
  workout?: WorkoutIdea;
}
