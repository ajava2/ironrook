import { describe, expect, it } from 'vitest';
import { engelsConfigError, engelsSummary } from '../../src/core/engels';
import type { Workout, WorkoutSet } from '../../src/core/types';
import { EXERCISE_MAP } from '../../src/data/catalog';

const set = (patch: Partial<WorkoutSet> = {}): WorkoutSet => ({ weight: 0, reps: 0, done: true, ...patch });
const workout = (exercises: [string, WorkoutSet[]][]): Workout => ({
  id: 'w1',
  date: '2026-12-24',
  name: 'Rutina con nombre privado',
  startedAt: 0,
  finishedAt: 47 * 60_000,
  updatedAt: 0,
  exercises: exercises.map(([exerciseId, sets]) => ({ exerciseId, restSec: 60, sets })),
});

describe('engelsSummary', () => {
  it('lleva solo fecha, tipo, series hechas y duración', () => {
    const w = workout([['heavy_bag', [set({ seconds: 180 }), set({ seconds: 180 }), set({ seconds: 180, done: false })]]]);
    // toEqual con el objeto entero: un campo de más también tiene que romper el test.
    expect(engelsSummary(w, EXERCISE_MAP)).toEqual({ fecha: '2026-12-24', tipo: 'asaltos', series: 2, duracionMin: 47 });
  });

  it('el tipo sale de los ejercicios, y es mixto si hay varios', () => {
    const tipo = (...e: [string, WorkoutSet[]][]) => engelsSummary(workout(e), EXERCISE_MAP).tipo;
    expect(tipo(['running', [set({ seconds: 1200 })]])).toBe('cardio');
    expect(tipo(['running', [set({ seconds: 1200 })]], ['heavy_bag', [set({ seconds: 180 })]])).toBe('mixto');
    expect(tipo(['ya_no_existe', [set({ weight: 50, reps: 8 })]])).toBe('pesas');
  });
});

describe('engelsConfigError', () => {
  const ok = 'https://engels.example/entrenos';

  it('acepta https, y http solo si el navegador lo va a permitir', () => {
    expect(engelsConfigError(ok, 'abc', true)).toBeUndefined();
    expect(engelsConfigError('http://localhost:3000', 'abc', true)).toBeUndefined();
    expect(engelsConfigError('http://192.168.1.50:3000', 'abc', false)).toBeUndefined();
    expect(engelsConfigError('http://192.168.1.50:3000', 'abc', true)).toMatch(/https/);
  });

  it('rechaza direcciones y tokens que no pueden funcionar', () => {
    for (const url of ['', 'engels', 'ftp://engels.example', 'https://yo:clave@engels.example']) {
      expect(engelsConfigError(url, 'abc', true), url).toBeTruthy();
    }
    for (const token of ['', '  ', 'dos palabras', 'contraseña']) expect(engelsConfigError(ok, token, true), token).toBeTruthy();
  });
});
