import type { TemplateExercise, WorkoutTemplate } from '../core/types';

/** Rutinas típicas para no empezar de cero. Al añadirlas pasan a ser del usuario: se editan como cualquier otra. */
export interface Starter {
  name: string;
  text: string;
  routines: Pick<WorkoutTemplate, 'name' | 'exercises' | 'weekday' | 'weekdays'>[];
}

const w = (list: string, sets = 3, repMin = 8, repMax = 12, restSec = 90): TemplateExercise[] =>
  list.split(' ').map((exerciseId) => ({ exerciseId, sets, repMin, repMax, restSec }));
const t = (exerciseId: string, sets: number, workSec: number, restSec: number): TemplateExercise => ({ exerciseId, sets, repMin: 1, repMax: 1, workSec, restSec });

export const STARTERS: Starter[] = [
  {
    name: 'Cuerpo entero',
    text: 'La misma sesión lunes, miércoles y viernes. La mejor para empezar.',
    routines: [
      {
        name: 'Cuerpo entero',
        weekday: 0,
        weekdays: [0, 2, 4],
        exercises: [...w('back_squat bench_press lat_pulldown', 3, 6, 10, 120), ...w('rdl db_lateral_raise cable_curl'), t('plank', 3, 30, 60)],
      },
    ],
  },
  {
    name: 'Torso y pierna',
    text: 'Dos rutinas, cuatro días: cada una se repite dos veces.',
    routines: [
      {
        name: 'Torso',
        weekday: 0,
        weekdays: [0, 3],
        exercises: [...w('bench_press lat_pulldown', 3, 6, 10, 120), ...w('incline_db_press cable_row db_lateral_raise cable_curl triceps_pushdown')],
      },
      {
        name: 'Pierna',
        weekday: 1,
        weekdays: [1, 4],
        exercises: [...w('back_squat rdl', 3, 6, 10, 150), ...w('incline_leg_press leg_curl calf_raise'), ...w('cable_crunch', 3, 10, 15, 60)],
      },
    ],
  },
  {
    name: 'Empuje, tirón y pierna',
    text: 'Tres rutinas, una por día.',
    routines: [
      { name: 'Empuje', weekday: 0, weekdays: [0], exercises: [...w('bench_press', 3, 6, 10, 120), ...w('incline_db_press machine_shoulder_press db_lateral_raise triceps_pushdown')] },
      { name: 'Tirón', weekday: 2, weekdays: [2], exercises: [...w('lat_pulldown', 3, 6, 10, 120), ...w('cable_row chest_supported_row face_pull cable_curl hammer_curl')] },
      { name: 'Pierna', weekday: 4, weekdays: [4], exercises: [...w('back_squat rdl', 3, 6, 10, 150), ...w('leg_extension leg_curl calf_raise')] },
    ],
  },
  {
    name: 'En casa, sin material',
    text: 'Media hora con tu propio peso.',
    routines: [
      {
        name: 'En casa',
        exercises: [...w('bodyweight_squat push_up glute_bridge bench_dip superman', 3, 10, 20, 60), t('plank', 3, 30, 45)],
      },
    ],
  },
  {
    name: 'Boxeo',
    text: 'Comba, sombra y saco por asaltos, con reloj.',
    routines: [{ name: 'Boxeo', exercises: [t('jump_rope', 3, 180, 60), t('shadow_boxing', 3, 180, 60), t('heavy_bag', 6, 180, 60), ...w('crunch', 3, 15, 20, 45)] }],
  },
];
