import { describe, expect, it } from 'vitest';
import { DEFAULT_REQUEST, planDay, readRequest, type Place, type Sore, type Style, type Zone } from '../../src/core/dayPlan';
import { TemplateSchema } from '../../src/core/schemas';
import type { Workout } from '../../src/core/types';
import { EXERCISE_MAP } from '../../src/data/catalog';
import { STARTERS } from '../../src/data/starters';

const TODAY = '2026-12-30';
const plan = (over: Partial<typeof DEFAULT_REQUEST> = {}, history: Workout[] = [], variant = 0) => planDay({ ...DEFAULT_REQUEST, ...over }, history, EXERCISE_MAP, TODAY, variant);
const idsOf = (p: ReturnType<typeof plan>) => p.exercises.map((e) => e.exerciseId);
const primaries = (p: ReturnType<typeof plan>) => idsOf(p).map((id) => EXERCISE_MAP.get(id)!.primary);

describe('entreno del día', () => {
  it('cabe en el tiempo que hay y lo aprovecha', () => {
    for (const minutes of [20, 30, 45, 60, 90]) {
      const p = plan({ minutes });
      expect(p.minutes, `${minutes}`).toBeLessThanOrEqual(minutes);
      expect(p.minutes, `${minutes}`).toBeGreaterThan(minutes * 0.6);
    }
  });

  it('sin pierna no sale nada de pierna', () => {
    expect(primaries(plan({ skip: ['legs'] })).some((m) => ['quads', 'hamstrings', 'glutes', 'adductors', 'calves'].includes(m))).toBe(false);
  });

  it('con molestias fuera lo que carga esa zona', () => {
    const risky: Record<Sore, string[]> = {
      shoulder: ['bench_press', 'overhead_press', 'dips', 'push_up', 'pull_up', 'back_squat', 'db_lateral_raise', 'heavy_bag'],
      knee: ['back_squat', 'lunge', 'leg_extension', 'running', 'jump_rope'],
      lowback: ['deadlift', 'rdl', 'back_squat', 'barbell_row', 'heavy_bag'],
      elbow: ['cable_curl', 'triceps_pushdown', 'push_up', 'pull_up', 'heavy_bag'],
      ankle: ['running', 'jump_rope', 'calf_raise', 'lunge'],
    };
    for (const sore of Object.keys(risky) as Sore[])
      for (const place of ['gym', 'dumbbells', 'none'] as Place[])
        for (const style of ['strength', 'boxing', 'cardio'] as Style[])
          for (let v = 0; v < 6; v++) expect(idsOf(plan({ sore: [sore], place, style }, [], v)).filter((id) => risky[sore].includes(id)), `${sore} ${place} ${style}`).toEqual([]);
  });

  it('en casa solo propone lo que se puede hacer en casa', () => {
    for (let v = 0; v < 6; v++) {
      const ids = idsOf(plan({ place: 'none' }, [], v));
      expect(ids.length).toBeGreaterThan(2);
      expect(ids.every((id) => EXERCISE_MAP.get(id)!.equipment === 'bodyweight' && !['pull_up', 'dips'].includes(id))).toBe(true);
    }
  });

  it('empieza por lo que lleva más días parado y usa tus ejercicios', () => {
    const history: Workout[] = [
      { id: 'a', date: '2026-12-29', name: 'x', startedAt: 0, updatedAt: 0, exercises: ['back_squat', 'bench_press'].map((exerciseId) => ({ exerciseId, restSec: 90, sets: [{ weight: 50, reps: 5, done: true }] })) },
      { id: 'b', date: '2026-12-20', name: 'x', startedAt: 0, updatedAt: 0, exercises: [{ exerciseId: 'pull_up', restSec: 90, sets: [{ weight: 0, reps: 5, done: true }] }] },
    ];
    const ids = idsOf(plan({ minutes: 45 }, history));
    expect(ids).not.toContain('back_squat');
    expect(ids).not.toContain('bench_press');
    expect(idsOf(plan({}, history))).toContain('pull_up');
  });

  it('«otra propuesta» cambia y todo lo propuesto se puede guardar como rutina', () => {
    expect(idsOf(plan({}, [], 1))).not.toEqual(idsOf(plan()));
    for (const style of ['strength', 'boxing', 'cardio'] as Style[]) {
      const p = plan({ style, skip: ['legs', 'arms'] as Zone[], sore: ['ankle'] });
      if (p.exercises.length > 0) TemplateSchema.parse({ id: 'x', name: p.name, exercises: p.exercises });
      else expect(p.why).toMatch(/mejor nada|Descansa/);
    }
  });

  it('las rutinas típicas usan ejercicios que existen', () => {
    for (const r of STARTERS.flatMap((s) => s.routines)) {
      TemplateSchema.parse({ id: 'x', ...r });
      expect(r.exercises.filter((e) => !EXERCISE_MAP.has(e.exerciseId)).map((e) => e.exerciseId)).toEqual([]);
    }
  });
});

describe('leer lo que se pide', () => {
  const read = (t: string) => {
    const { minutes, skip, sore, place, style } = readRequest(t);
    return { minutes, skip, sore, place, style };
  };
  it('tiempo, molestia y lo que no apetece', () => {
    expect(read('Me molesta el hombro, no me apetece entrenar pierna y tengo una hora')).toEqual({ minutes: 60, skip: ['legs'], sore: ['shoulder'], place: 'gym', style: 'strength' });
    expect(read('tengo 40 min, en casa, y me duelen las rodillas')).toMatchObject({ minutes: 40, sore: ['knee'], skip: [], place: 'none' });
    expect(read('hoy boxeo, hora y media')).toMatchObject({ minutes: 90, style: 'boxing' });
  });
  it('con la espalda, fuera la zona lumbar y el dorsal', () => {
    expect(read('me duele la espalda')).toMatchObject({ skip: ['back'], sore: ['lowback'] });
  });
  it('pedir una zona no es rechazarla', () => {
    expect(read('quiero hacer pierna, tengo media hora')).toMatchObject({ skip: [], sore: [], minutes: 30 });
  });
});
