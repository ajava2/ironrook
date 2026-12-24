import { describe, expect, it } from 'vitest';
import { setsToCSV } from '../../src/core/exportCsv';
import { CustomExerciseSchema, TemplateSchema } from '../../src/core/schemas';
import { createWorkout, finalizeWorkout, newWorkoutExercise } from '../../src/core/session';
import { defaultTarget, describeSet, describeTarget, describeTimed, kindOf } from '../../src/core/sets';
import { copyName, decodeTemplate, duplicateTemplate, encodeTemplate } from '../../src/core/templates';
import type { Exercise, Workout, WorkoutTemplate } from '../../src/core/types';
import { mostTrained, personalRecords, previousSets, weeklyMinutes, weeklyVolume } from '../../src/core/volume';
import { EXERCISE_MAP, EXERCISES } from '../../src/data/catalog';
import { filterExercises } from '../../src/features/workout/ExercisePicker';
import { workoutSummary } from '../../src/features/workout/WorkoutDetailSheet';

const boxing: WorkoutTemplate = {
  id: 'box',
  name: 'Boxeo del lunes',
  exercises: [
    { ...defaultTarget('heavy_bag', 'rounds'), sets: 6 },
    { ...defaultTarget('running', 'cardio'), workSec: 1500, distanceKm: 5 },
    { exerciseId: 'pull_up', sets: 2, repMin: 8, repMax: 10, restSec: 90 },
  ],
};

/** El entreno de boxeo con todo hecho y 10 kg de lastre en las dominadas. */
function done(date = '2026-12-21', id = 'w'): Workout {
  const w = createWorkout(boxing, [], date, 0);
  const all = w.exercises.map((ex) => ({
    ...ex,
    timer: { startedAt: 0, from: 0 },
    sets: ex.sets.map((s) => ({ ...s, weight: s.seconds ? 0 : 10, done: true })),
  }));
  return finalizeWorkout({ ...w, id, exercises: all }, 60 * 60_000);
}

describe('entrenos que no son de pesas', () => {
  it('la rutina prepara asaltos, cardio y pesas en el mismo entreno', () => {
    const w = createWorkout(boxing, [], '2026-12-21');
    expect(w.exercises[0]!.sets).toHaveLength(6);
    expect(w.exercises[0]!.sets[0]).toEqual({ weight: 0, reps: 0, seconds: 180, done: false });
    expect(w.exercises[1]!.sets).toEqual([{ weight: 0, reps: 0, seconds: 1500, distanceKm: 5, done: false }]);
    expect(w.exercises[2]!.sets[0]).toEqual({ weight: 0, reps: 8, done: false });
    expect('focus' in w).toBe(false);
  });

  it('al terminar se guardan, sin el reloj', () => {
    const w = done();
    expect(w.exercises).toHaveLength(3);
    expect(w.exercises.every((ex) => !('timer' in ex))).toBe(true);
  });

  it('no cuentan como volumen, récord ni ejercicio de fuerza', () => {
    const w = done();
    expect(weeklyVolume([w], EXERCISE_MAP, 'all')).toEqual([{ weekStart: '2026-12-21', sets: 2, tonnage: 160 }]);
    expect([...personalRecords([w]).keys()]).toEqual(['pull_up']);
    expect(mostTrained([w])).toEqual(['pull_up']);
  });

  it('suman minutos por semana', () => {
    expect(weeklyMinutes([done('2026-12-21', 'a'), done('2026-12-23', 'b')])).toEqual([{ weekStart: '2026-12-21', minutes: 86 }]);
  });

  it('recuerda la última vez y la repite al añadirlo suelto', () => {
    const w = done();
    expect(previousSets([w], 'heavy_bag')).toHaveLength(6);
    const again = newWorkoutExercise(defaultTarget('heavy_bag', 'rounds'), [w]);
    expect(again.sets).toHaveLength(6);
    expect(again.sets.every((s) => !s.done && s.seconds === 180)).toBe(true);
  });

  it('se leen bien', () => {
    expect(describeTimed(done().exercises[0]!.sets)).toBe('6 × 3:00');
    expect(describeSet({ weight: 0, reps: 0, seconds: 1500, distanceKm: 5, done: true })).toBe('5 km · 25:00 · 5:00 /km');
    expect(describeSet({ weight: 0, reps: 12, done: true })).toBe('12 reps');
    expect(describeTarget(boxing.exercises[0]!)).toBe('6 × 3:00');
    expect(workoutSummary(done())).toBe('6 asaltos · 2 series · 160 kg · 5 km · 60 min');
  });

  it('un ejercicio antiguo, sin clase, es de pesas', () => {
    expect(kindOf(EXERCISE_MAP.get('v_squat'))).toBe('strength');
    expect(kindOf(undefined, [{ weight: 0, reps: 0, seconds: 30, done: true }])).toBe('time');
  });

  it('el CSV añade duración y distancia solo si hacen falta', () => {
    expect(setsToCSV([done()], EXERCISE_MAP)).toContain('duracion_s,distancia_km');
    const onlyWeights = { ...done(), exercises: [done().exercises[2]!] };
    expect(setsToCSV([onlyWeights], EXERCISE_MAP)).not.toContain('duracion_s');
  });

  it('buscar «boxeo» encuentra el saco, la sombra y la comba', () => {
    const names = filterExercises(EXERCISES, 'boxeo').map((e) => e.name);
    expect(names).toEqual(expect.arrayContaining(['Saco de boxeo', 'Sombra', 'Saltar a la comba', 'Manoplas']));
  });
});

describe('rutinas libres', () => {
  it('no hace falta elegir pierna o tren superior, y las antiguas siguen valiendo', () => {
    expect(TemplateSchema.safeParse(boxing).success).toBe(true);
    expect(TemplateSchema.safeParse({ ...boxing, focus: 'legs' }).success).toBe(true);
  });

  it('duplicar crea una copia independiente con otro nombre', () => {
    const copy = duplicateTemplate(boxing, 'nuevo', ['Boxeo del lunes', 'Boxeo del lunes (copia)']);
    expect(copy.id).toBe('nuevo');
    expect(copy.name).toBe('Boxeo del lunes (copia 2)');
    copy.exercises[0]!.sets = 1;
    expect(boxing.exercises[0]!.sets).toBe(6);
  });

  it('copiar una copia no encadena «(copia) (copia)» ni pasa de 60 letras', () => {
    expect(copyName('X (copia)', ['X', 'X (copia)'])).toBe('X (copia 2)');
    expect(copyName('a'.repeat(60), []).length).toBe(60);
  });

  it('el código lleva los ejercicios propios que usa, y solo esos', () => {
    const mine: Exercise = { id: 'custom_paos', name: 'Paos', kind: 'rounds', primary: 'full_body', equipment: 'other', increment: 1 };
    const other: Exercise = { ...mine, id: 'custom_otro', name: 'Otro' };
    const t = { ...boxing, exercises: [...boxing.exercises, defaultTarget('custom_paos', 'rounds')] };
    const r = decodeTemplate(encodeTemplate(t, [mine, other]), 'x', new Set(EXERCISES.map((e) => e.id)));
    expect(r.ok && r.custom).toEqual([mine]);
    expect(r.ok && r.unknown).toEqual([]);
    expect(r.ok && r.template.exercises).toEqual(t.exercises);
  });

  it('un ejercicio propio mal formado en el código se descarta', () => {
    const bad = { id: 'custom_x', name: '', primary: 'full_body', equipment: 'other', increment: 1 } as Exercise;
    const t = { ...boxing, exercises: [defaultTarget('custom_x', 'rounds')] };
    const r = decodeTemplate(encodeTemplate(t, [bad]), 'x', new Set());
    expect(r.ok && r.custom).toEqual([]);
    expect(r.ok && r.unknown).toEqual(['custom_x']);
  });

  it('un ejercicio propio puede ser de cualquier clase', () => {
    const base = { id: 'custom_a', name: 'Paos', primary: 'full_body', equipment: 'other', increment: 1 };
    expect(CustomExerciseSchema.safeParse({ ...base, kind: 'rounds' }).success).toBe(true);
    expect(CustomExerciseSchema.safeParse({ ...base, kind: 'baile' }).success).toBe(false);
  });
});
