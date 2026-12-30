import { describe, expect, it } from 'vitest';
import { nextTemplate, setsByMuscle, weekDays, weekStreak } from '../../src/core/habits';
import { detectPR } from '../../src/core/oneRepMax';
import { setsToCSV } from '../../src/core/exportCsv';
import { BackupSchema } from '../../src/core/schemas';
import { createWorkout, prefillSets, templateFromWorkout } from '../../src/core/session';
import { setLabels } from '../../src/core/sets';
import { dayFields, daysOf, decodeTemplate, describeDays, encodeTemplate } from '../../src/core/templates';
import type { Workout, WorkoutSet, WorkoutTemplate } from '../../src/core/types';
import { personalRecords } from '../../src/core/volume';
import { EXERCISE_MAP } from '../../src/data/catalog';
import { DEFAULT_PROFILE } from '../../src/data/defaults';

const s = (weight: number, reps: number, type?: WorkoutSet['type']): WorkoutSet => ({ weight, reps, done: true, ...(type && { type }) });
const w = (date: string, sets: WorkoutSet[] = [s(100, 5)], templateId?: string): Workout => ({
  id: date, date, name: 'Pierna', startedAt: 0, finishedAt: 1, updatedAt: 0, templateId, exercises: [{ exerciseId: 'back_squat', restSec: 120, sets }],
});
const tpl = (id: string, weekday?: number): WorkoutTemplate => ({ id, name: id, weekday, exercises: [] });

describe('semana y racha', () => {
  it('la semana va de lunes a domingo', () => {
    expect(weekDays('2026-12-24')).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']);
  });
  it('la semana en curso sin entrenar no rompe la racha, pero un hueco sí', () => {
    expect(weekStreak([w('2026-12-08'), w('2026-12-16')], '2026-12-24')).toBe(2);
    expect(weekStreak([w('2026-12-08'), w('2026-12-16'), w('2026-12-22')], '2026-12-24')).toBe(3);
    expect(weekStreak([w('2026-12-08')], '2026-12-24')).toBe(0);
  });
});

describe('nextTemplate', () => {
  it('manda el día de la semana; si no, la que hace más que no haces', () => {
    // 24/12/2026 es jueves (3).
    expect(nextTemplate([tpl('a'), tpl('b', 3)], [], '2026-12-24')!.id).toBe('b');
    expect(nextTemplate([tpl('a'), tpl('b')], [w('2026-12-22', [], 'a'), w('2026-12-20', [], 'b')], '2026-12-24')!.id).toBe('b');
    expect(nextTemplate([tpl('a', 0)], [], '2026-12-24')).toBeUndefined();
  });
});

describe('tipos de serie', () => {
  const past = w('2026-12-20', [s(60, 10, 'warmup'), s(100, 5), s(100, 5, 'failure')]);

  it('el calentamiento no cuenta para marcas, músculos ni la próxima rutina', () => {
    const heavyWarmup = w('2026-12-21', [s(200, 5, 'warmup'), s(100, 5)]);
    expect(personalRecords([heavyWarmup]).get('back_squat')!.bestWeight).toBe(100);
    const rec = personalRecords([past]).get('back_squat');
    expect(detectPR(s(150, 5, 'warmup'), [s(150, 5, 'warmup')], rec).any).toBe(false);
    expect(detectPR(s(150, 5, 'failure'), [s(150, 5, 'failure')], rec).any).toBe(true);
    expect(setsByMuscle(past, EXERCISE_MAP)).toEqual([{ muscle: 'quads', sets: 2 }]);
    expect(prefillSets({ exerciseId: 'back_squat', sets: 2, repMin: 8 }, [past]).map((x) => x.weight)).toEqual([100, 100]);
  });

  it('se numeran sin contar el calentamiento', () => {
    expect(setLabels([s(1, 1, 'warmup'), s(1, 1), s(1, 1, 'failure'), s(1, 1)])).toEqual(['C', '1', 'F', '3']);
  });

  it('el tipo, la nota y el momento sobreviven a una copia y salen en el CSV', () => {
    const copy = BackupSchema.parse({
      app: 'fit-ai-tracker', version: 1, exportedAt: '', profile: DEFAULT_PROFILE,
      workouts: [{ ...past, templateId: undefined, note: 'Bien' }],
      meals: [{ id: 'm', date: '2026-12-24', time: '10:00', slot: 'dinner', name: 'x', source: 'manual', items: [], updatedAt: 0 }],
      weights: [], foods: [], favorites: [],
    });
    expect(copy.workouts[0]!.exercises[0]!.sets.map((x) => x.type)).toEqual(['warmup', undefined, 'failure']);
    expect([copy.workouts[0]!.note, copy.meals[0]!.slot]).toEqual(['Bien', 'dinner']);
    expect(setsToCSV([past], EXERCISE_MAP)).toContain('Calentar');
  });
});

describe('templateFromWorkout', () => {
  it('recupera series, repeticiones y tiempos de un entreno', () => {
    const src: Workout = { ...w('2026-12-20', [s(60, 10, 'warmup'), s(100, 8), s(100, 6)]) };
    src.exercises.push({ exerciseId: 'heavy_bag', restSec: 60, sets: [{ weight: 0, reps: 0, seconds: 180, done: true }] });
    const t = templateFromWorkout(src, 'n');
    expect(t.exercises).toEqual([
      { exerciseId: 'back_squat', sets: 2, repMin: 6, repMax: 8, restSec: 120 },
      { exerciseId: 'heavy_bag', sets: 1, repMin: 1, repMax: 1, workSec: 180, restSec: 60 },
    ]);
    expect(createWorkout(t, [src], '2026-12-24').exercises[0]!.sets).toHaveLength(2);
  });
});

describe('rutinas de varios días', () => {
  const both = (id: string): WorkoutTemplate => ({ ...tpl(id), ...dayFields([2, 0]) });
  it('tocan cada uno de sus días y, si coinciden, primero la que hace más que no se hace', () => {
    // 2026-12-28 es lunes y 2026-12-30, miércoles.
    expect(nextTemplate([both('a')], [], '2026-12-28')?.id).toBe('a');
    expect(nextTemplate([both('a')], [], '2026-12-29')).toBeUndefined();
    expect(nextTemplate([both('a'), both('b')], [w('2026-12-28', undefined, 'a')], '2026-12-30')?.id).toBe('b');
  });
  it('se comparten con sus días y las antiguas siguen valiendo', () => {
    const t = { ...both('a'), exercises: [{ exerciseId: 'back_squat', sets: 3, repMin: 5, repMax: 5, restSec: 90 }] };
    const r = decodeTemplate(encodeTemplate(t), 'n', new Set(['back_squat']));
    expect(r.ok && daysOf(r.template)).toEqual([0, 2]);
    expect(daysOf(tpl('vieja', 3))).toEqual([3]);
    expect(describeDays([0, 2, 4])).toBe('Lun, mié y vie');
  });
});
