import type { Exercise, MuscleGroup, WorkoutTemplate } from '../core/types';

export const EXERCISES: Exercise[] = [
  { id: 'v_squat', name: 'V-Squat', primary: 'quads', secondary: ['glutes'], equipment: 'machine', shoulderFriendly: true, increment: 5 },
  { id: 'hack_squat', name: 'Sentadilla Hack', primary: 'quads', secondary: ['glutes'], equipment: 'machine', shoulderFriendly: true, increment: 5 },
  { id: 'incline_leg_press', name: 'Prensa inclinada', primary: 'quads', secondary: ['glutes'], equipment: 'machine', shoulderFriendly: true, increment: 10 },
  { id: 'smith_squat', name: 'Sentadilla en Multipower', primary: 'quads', secondary: ['glutes'], equipment: 'smith', shoulderFriendly: false, increment: 2.5 },
  { id: 'hip_abduction', name: 'Máquina de abductores', primary: 'glutes', equipment: 'machine', shoulderFriendly: true, increment: 5 },
  { id: 'leg_extension', name: 'Extensión de cuádriceps', primary: 'quads', equipment: 'machine', shoulderFriendly: true, increment: 5 },
  { id: 'leg_curl', name: 'Curl femoral', primary: 'hamstrings', equipment: 'machine', shoulderFriendly: true, increment: 5 },
  { id: 'calf_raise', name: 'Gemelo en máquina', primary: 'calves', equipment: 'machine', shoulderFriendly: true, increment: 5 },
  { id: 'smith_incline_press', name: 'Press inclinado en Multipower', primary: 'chest', secondary: ['shoulders', 'arms'], equipment: 'smith', shoulderFriendly: false, increment: 2.5 },
  { id: 'db_neutral_press', name: 'Press neutro con mancuernas', primary: 'chest', secondary: ['arms'], equipment: 'dumbbell', shoulderFriendly: true, increment: 2 },
  { id: 'lat_pulldown', name: 'Jalón al pecho', primary: 'back', secondary: ['arms'], equipment: 'cable', shoulderFriendly: true, increment: 5 },
  { id: 'chest_supported_row', name: 'Remo con soporte en pecho', primary: 'back', secondary: ['rear_delts'], equipment: 'machine', shoulderFriendly: true, increment: 5 },
  { id: 'cable_lateral_raise', name: 'Elevaciones laterales en polea', primary: 'shoulders', equipment: 'cable', shoulderFriendly: true, increment: 1.25 },
  { id: 'face_pull', name: 'Facepull / rotación externa', primary: 'rear_delts', equipment: 'cable', shoulderFriendly: true, increment: 2.5 },
  { id: 'machine_chest_press', name: 'Press de pecho en máquina (agarre neutro)', primary: 'chest', equipment: 'machine', shoulderFriendly: true, increment: 5 },
  { id: 'pec_deck', name: 'Contractora (pec deck)', primary: 'chest', equipment: 'machine', shoulderFriendly: true, increment: 5 },
  { id: 'belt_squat', name: 'Belt squat', primary: 'quads', secondary: ['glutes'], equipment: 'machine', shoulderFriendly: true, increment: 5 },
  { id: 'single_arm_cable_row', name: 'Remo unilateral en polea', primary: 'back', equipment: 'cable', shoulderFriendly: true, increment: 2.5 },
  { id: 'cable_curl', name: 'Curl de bíceps en polea', primary: 'arms', equipment: 'cable', shoulderFriendly: true, increment: 2.5 },
  { id: 'triceps_pushdown', name: 'Extensión de tríceps en polea', primary: 'arms', equipment: 'cable', shoulderFriendly: true, increment: 2.5 },
  { id: 'rdl', name: 'Peso muerto rumano', primary: 'hamstrings', secondary: ['glutes'], equipment: 'barbell', shoulderFriendly: false, increment: 2.5 },
  { id: 'leg_press_high', name: 'Prensa pies altos', primary: 'glutes', secondary: ['hamstrings', 'quads'], equipment: 'machine', shoulderFriendly: true, increment: 10 },
  { id: 'bulgarian_split_squat', name: 'Sentadilla búlgara', primary: 'quads', secondary: ['glutes'], equipment: 'dumbbell', shoulderFriendly: false, increment: 2 },
  { id: 'lying_leg_curl', name: 'Curl femoral tumbado', primary: 'hamstrings', equipment: 'machine', shoulderFriendly: true, increment: 5 },
  { id: 'seated_leg_curl', name: 'Curl femoral sentado', primary: 'hamstrings', equipment: 'machine', shoulderFriendly: true, increment: 5 },
  { id: 'seated_calf_raise', name: 'Gemelo sentado', primary: 'calves', equipment: 'machine', shoulderFriendly: true, increment: 5 },
  { id: 'hip_adduction', name: 'Máquina de aductores', primary: 'adductors', equipment: 'machine', shoulderFriendly: true, increment: 5 },
  { id: 'cable_crunch', name: 'Crunch en polea', primary: 'core', equipment: 'cable', shoulderFriendly: true, increment: 2.5 },
  { id: 'incline_machine_press', name: 'Press inclinado en máquina', primary: 'chest', secondary: ['shoulders', 'arms'], equipment: 'machine', shoulderFriendly: true, increment: 5 },
  { id: 'db_flat_press', name: 'Press plano con mancuernas', primary: 'chest', secondary: ['arms'], equipment: 'dumbbell', shoulderFriendly: false, increment: 2 },
  { id: 'machine_shoulder_press', name: 'Press militar en máquina', primary: 'shoulders', secondary: ['arms'], equipment: 'machine', shoulderFriendly: false, increment: 5 },
  { id: 'overhead_triceps_ext', name: 'Extensión de tríceps sobre la cabeza', primary: 'arms', equipment: 'cable', shoulderFriendly: true, increment: 2.5 },
  { id: 'neutral_pulldown', name: 'Jalón neutro', primary: 'back', secondary: ['arms'], equipment: 'cable', shoulderFriendly: true, increment: 5 },
  { id: 'cable_pullover', name: 'Pullover en polea', primary: 'back', equipment: 'cable', shoulderFriendly: true, increment: 2.5 },
  { id: 'incline_db_curl', name: 'Curl inclinado con mancuernas', primary: 'arms', equipment: 'dumbbell', shoulderFriendly: true, increment: 1 },
  { id: 'hammer_curl', name: 'Curl martillo', primary: 'arms', equipment: 'dumbbell', shoulderFriendly: true, increment: 2 },
  { id: 'db_one_arm_row', name: 'Remo unilateral con mancuerna', primary: 'back', secondary: ['rear_delts'], equipment: 'dumbbell', shoulderFriendly: true, increment: 2 },
  { id: 'spanish_squat_iso', name: 'Sentadilla española isométrica (reps = segundos)', primary: 'quads', equipment: 'bodyweight', shoulderFriendly: true, increment: 5 },
  // Básicos con barra y peso corporal
  { id: 'bench_press', name: 'Press de banca', primary: 'chest', secondary: ['shoulders', 'arms'], equipment: 'barbell', increment: 2.5 },
  { id: 'back_squat', name: 'Sentadilla con barra', primary: 'quads', secondary: ['glutes', 'core'], equipment: 'barbell', increment: 2.5 },
  { id: 'deadlift', name: 'Peso muerto', primary: 'back', secondary: ['hamstrings', 'glutes'], equipment: 'barbell', increment: 2.5 },
  { id: 'overhead_press', name: 'Press militar con barra', primary: 'shoulders', secondary: ['arms'], equipment: 'barbell', increment: 2.5 },
  { id: 'barbell_row', name: 'Remo con barra', primary: 'back', secondary: ['rear_delts', 'arms'], equipment: 'barbell', increment: 2.5 },
  { id: 'hip_thrust', name: 'Hip thrust', primary: 'glutes', secondary: ['hamstrings'], equipment: 'barbell', increment: 5 },
  { id: 'barbell_curl', name: 'Curl de bíceps con barra', primary: 'arms', equipment: 'barbell', increment: 2.5 },
  { id: 'db_lateral_raise', name: 'Elevaciones laterales con mancuernas', primary: 'shoulders', equipment: 'dumbbell', increment: 1 },
  { id: 'goblet_squat', name: 'Sentadilla goblet', primary: 'quads', secondary: ['glutes'], equipment: 'dumbbell', increment: 2 },
  { id: 'lunge', name: 'Zancadas', primary: 'quads', secondary: ['glutes'], equipment: 'dumbbell', increment: 2 },
  { id: 'pull_up', name: 'Dominadas', primary: 'back', secondary: ['arms'], equipment: 'bodyweight', increment: 2.5 },
  { id: 'push_up', name: 'Flexiones', primary: 'chest', secondary: ['arms', 'core'], equipment: 'bodyweight', increment: 2.5 },
  { id: 'dips', name: 'Fondos en paralelas', primary: 'chest', secondary: ['arms'], equipment: 'bodyweight', increment: 2.5 },
  { id: 'crunch', name: 'Abdominales', primary: 'core', equipment: 'bodyweight', increment: 2.5 },
  { id: 'hanging_leg_raise', name: 'Elevaciones de piernas colgado', primary: 'core', equipment: 'bodyweight', increment: 2.5 },
  // Con mancuernas, polea o el propio peso, para poder entrenar en cualquier sitio
  { id: 'incline_db_press', name: 'Press inclinado con mancuernas', primary: 'chest', secondary: ['shoulders', 'arms'], equipment: 'dumbbell', increment: 2 },
  { id: 'cable_row', name: 'Remo sentado en polea', tags: 'gironda', primary: 'back', secondary: ['rear_delts', 'arms'], equipment: 'cable', shoulderFriendly: true, increment: 5 },
  { id: 'db_shoulder_press', name: 'Press de hombro con mancuernas', primary: 'shoulders', secondary: ['arms'], equipment: 'dumbbell', increment: 2 },
  { id: 'reverse_fly', name: 'Pájaros con mancuernas', primary: 'rear_delts', equipment: 'dumbbell', increment: 1 },
  { id: 'db_curl', name: 'Curl de bíceps con mancuernas', primary: 'arms', equipment: 'dumbbell', shoulderFriendly: true, increment: 1 },
  { id: 'french_press', name: 'Press francés', primary: 'arms', equipment: 'barbell', increment: 2.5 },
  { id: 'db_rdl', name: 'Peso muerto rumano con mancuernas', primary: 'hamstrings', secondary: ['glutes'], equipment: 'dumbbell', increment: 2 },
  { id: 'step_up', name: 'Subidas al cajón', primary: 'quads', secondary: ['glutes'], equipment: 'dumbbell', increment: 2 },
  { id: 'bodyweight_squat', name: 'Sentadilla sin peso', primary: 'quads', secondary: ['glutes'], equipment: 'bodyweight', increment: 2.5 },
  { id: 'glute_bridge', name: 'Puente de glúteo', primary: 'glutes', secondary: ['hamstrings'], equipment: 'bodyweight', increment: 2.5 },
  { id: 'bodyweight_calf_raise', name: 'Elevación de talones', tags: 'gemelo', primary: 'calves', equipment: 'bodyweight', shoulderFriendly: true, increment: 2.5 },
  { id: 'bench_dip', name: 'Fondos en banco', tags: 'triceps', primary: 'arms', equipment: 'bodyweight', increment: 2.5 },
  { id: 'superman', name: 'Superman', tags: 'lumbar', primary: 'back', equipment: 'bodyweight', increment: 2.5 },
  { id: 'burpees', name: 'Burpees', kind: 'rounds', primary: 'full_body', equipment: 'bodyweight', increment: 1 },
  { id: 'mountain_climber', name: 'Escaladores', kind: 'time', primary: 'core', equipment: 'bodyweight', increment: 1 },

  // Boxeo y otros trabajos por asaltos
  { id: 'heavy_bag', name: 'Saco de boxeo', tags: 'boxeo golpeo', kind: 'rounds', primary: 'full_body', equipment: 'other', increment: 1 },
  { id: 'shadow_boxing', name: 'Sombra', tags: 'boxeo', kind: 'rounds', primary: 'full_body', equipment: 'bodyweight', increment: 1 },
  { id: 'pad_work', name: 'Manoplas', tags: 'boxeo', kind: 'rounds', primary: 'full_body', equipment: 'other', increment: 1 },
  { id: 'speed_bag', name: 'Pera de velocidad', tags: 'boxeo', kind: 'rounds', primary: 'full_body', equipment: 'other', increment: 1 },
  { id: 'sparring', name: 'Sparring', tags: 'boxeo', kind: 'rounds', primary: 'full_body', equipment: 'other', increment: 1 },
  { id: 'jump_rope', name: 'Saltar a la comba', tags: 'boxeo cuerda', kind: 'rounds', primary: 'cardio', equipment: 'other', increment: 1 },
  { id: 'circuit', name: 'Circuito por intervalos', tags: 'hiit tabata', kind: 'rounds', primary: 'full_body', equipment: 'bodyweight', increment: 1 },

  // Por tiempo
  { id: 'plank', name: 'Plancha', kind: 'time', primary: 'core', equipment: 'bodyweight', increment: 1 },
  { id: 'side_plank', name: 'Plancha lateral', kind: 'time', primary: 'core', equipment: 'bodyweight', increment: 1 },
  { id: 'wall_sit', name: 'Sentadilla en la pared', kind: 'time', primary: 'quads', equipment: 'bodyweight', increment: 1 },
  { id: 'dead_hang', name: 'Colgarse de la barra', kind: 'time', primary: 'back', equipment: 'bodyweight', increment: 1 },
  { id: 'stretching', name: 'Estiramientos', tags: 'movilidad', kind: 'time', primary: 'full_body', equipment: 'bodyweight', increment: 1 },

  // Cardio
  { id: 'running', name: 'Correr', tags: 'running carrera', kind: 'cardio', primary: 'cardio', equipment: 'other', increment: 1 },
  { id: 'treadmill', name: 'Cinta de correr', kind: 'cardio', primary: 'cardio', equipment: 'machine', increment: 1 },
  { id: 'walking', name: 'Caminar', kind: 'cardio', primary: 'cardio', equipment: 'other', increment: 1 },
  { id: 'cycling', name: 'Bicicleta', kind: 'cardio', primary: 'cardio', equipment: 'other', increment: 1 },
  { id: 'stationary_bike', name: 'Bici estática', kind: 'cardio', primary: 'cardio', equipment: 'machine', increment: 1 },
  { id: 'elliptical', name: 'Elíptica', kind: 'cardio', primary: 'cardio', equipment: 'machine', increment: 1 },
  { id: 'rowing_machine', name: 'Remo en máquina (cardio)', kind: 'cardio', primary: 'cardio', equipment: 'machine', increment: 1 },
  { id: 'swimming', name: 'Natación', kind: 'cardio', primary: 'cardio', equipment: 'other', increment: 1 },
  { id: 'boxing_class', name: 'Clase de boxeo', tags: 'entrenamiento', kind: 'cardio', primary: 'full_body', equipment: 'other', increment: 1 },
];

export const EXERCISE_MAP: Map<string, Exercise> = new Map(EXERCISES.map((e) => [e.id, e]));

export const TEMPLATES: WorkoutTemplate[] = [
  {
    id: 'tpl_legs',
    name: 'Pierna · Énfasis cuádriceps',
    focus: 'legs',
    exercises: [
      { exerciseId: 'v_squat', sets: 3, repMin: 6, repMax: 10, restSec: 180 },
      { exerciseId: 'hack_squat', sets: 3, repMin: 8, repMax: 12, restSec: 150, note: 'Alterna con prensa inclinada' },
      { exerciseId: 'smith_squat', sets: 2, repMin: 8, repMax: 12, restSec: 150 },
      { exerciseId: 'hip_abduction', sets: 3, repMin: 12, repMax: 15, restSec: 90 },
      { exerciseId: 'leg_extension', sets: 3, repMin: 10, repMax: 15, restSec: 90 },
      { exerciseId: 'leg_curl', sets: 3, repMin: 10, repMax: 12, restSec: 90 },
      { exerciseId: 'calf_raise', sets: 3, repMin: 10, repMax: 15, restSec: 90 },
    ],
  },
  {
    id: 'tpl_upper',
    name: 'Torso · Hombro seguro',
    focus: 'upper',
    exercises: [
      { exerciseId: 'smith_incline_press', sets: 3, repMin: 6, repMax: 10, restSec: 150, note: 'Bajada controlada 3 s, codos a ~45°' },
      { exerciseId: 'db_neutral_press', sets: 3, repMin: 8, repMax: 12, restSec: 120 },
      { exerciseId: 'lat_pulldown', sets: 3, repMin: 8, repMax: 12, restSec: 120 },
      { exerciseId: 'chest_supported_row', sets: 3, repMin: 8, repMax: 12, restSec: 120 },
      { exerciseId: 'cable_lateral_raise', sets: 3, repMin: 12, repMax: 20, restSec: 90 },
      { exerciseId: 'face_pull', sets: 3, repMin: 12, repMax: 20, restSec: 90 },
    ],
  },
];

/**
 * Añade ejercicios creados por el usuario al catálogo en memoria. Se llama al arrancar la app
 * (con los guardados) y cada vez que se crea uno. Ignora ids que ya existen, así que
 * nunca puede pisar un ejercicio del catálogo base.
 */
export function registerExercises(list: readonly Exercise[]): void {
  for (const e of list) {
    if (EXERCISE_MAP.has(e.id)) continue;
    EXERCISES.push(e);
    EXERCISE_MAP.set(e.id, e);
  }
}

/**
 * Deja en el catálogo solo estos ejercicios propios. Hace falta al importar una copia o borrar los
 * datos: si no, seguirían los de antes o faltarían los nuevos hasta recargar.
 */
export function setCustomExercises(list: readonly Exercise[]): void {
  for (let i = EXERCISES.length - 1; i >= 0; i--) {
    const e = EXERCISES[i]!;
    if (!e.id.startsWith('custom_')) continue;
    EXERCISES.splice(i, 1);
    EXERCISE_MAP.delete(e.id);
  }
  registerExercises(list);
}

export function exerciseName(id: string): string {
  return EXERCISE_MAP.get(id)?.name ?? id;
}

export const GROUP_LABEL: Record<MuscleGroup, string> = {
  quads: 'Cuádriceps',
  hamstrings: 'Femoral',
  glutes: 'Glúteo',
  adductors: 'Aductores',
  calves: 'Gemelo',
  chest: 'Pecho',
  back: 'Espalda',
  shoulders: 'Hombro',
  rear_delts: 'Deltoides posterior',
  arms: 'Brazos',
  core: 'Core',
  full_body: 'Cuerpo entero',
  cardio: 'Cardio',
};
