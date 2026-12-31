// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { today } from '../../src/core/dates';
import type { Workout } from '../../src/core/types';
import { openFitDb } from '../../src/data/db';
import { dbNameOf, MAIN_ID } from '../../src/data/people';
import { Repository } from '../../src/data/repository';
import { AppDataProvider } from '../../src/state/AppData';
import { RestTimerProvider } from '../../src/state/RestTimer';

window.scrollTo = () => {};
class NoResize {
  observe() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', NoResize);

let repo: Repository;
beforeEach(async () => {
  repo = new Repository(await openFitDb(dbNameOf(MAIN_ID)));
  await repo.seedIfEmpty(undefined, { demo: false });
  await repo.resetAll();
});
afterEach(() => {
  cleanup();
  repo.close();
  window.location.hash = '';
});

const open = (hash: string) => {
  window.location.hash = hash;
  render(
    <AppDataProvider>
      <RestTimerProvider>
        <App />
      </RestTimerProvider>
    </AppDataProvider>,
  );
  return userEvent.setup();
};
const squat = (over: Partial<Workout> = {}): Workout => ({
  id: 'w1', date: today(), name: 'Pierna', startedAt: 1_000, finishedAt: 1_000 + 40 * 60_000, updatedAt: 0,
  exercises: [{ exerciseId: 'back_squat', restSec: 120, sets: [{ weight: 100, reps: 5, done: true }, { weight: 1000, reps: 5, done: true }] }],
  ...over,
});

describe('nutrición', () => {
  it('buscar, añadir al momento elegido y corregirlo después', async () => {
    const user = open('nutrition');
    await user.click(await screen.findByRole('button', { name: 'Añadir a cena' }));
    await user.type(screen.getByLabelText('Buscar alimento'), 'brocoli');
    await user.click(await screen.findByRole('button', { name: /^Brócoli/ }));
    const grams = screen.getByLabelText('Gramos de Brócoli');
    await user.clear(grams);
    await user.type(grams, '300');
    await user.click(screen.getByRole('button', { name: 'Añadir a cena · 105 kcal' }));

    const dinner = within(await screen.findByRole('region', { name: 'Cena' }));
    await user.click(await dinner.findByRole('button', { name: /^Brócoli/ }));
    await user.click(screen.getByRole('button', { name: 'Corregir' }));
    const exact = screen.getByLabelText('Gramos exactos de Brócoli');
    await user.clear(exact);
    await user.type(exact, '100');
    const slots = within(screen.getByRole('group', { name: 'Momento del día' }));
    await user.click(slots.getByRole('button', { name: 'Comida' }));
    await user.click(screen.getByRole('button', { name: 'Guardar · 35 kcal' }));

    await screen.findByText('Comida corregida');
    const [meal, ...rest] = await repo.mealsOn(today());
    expect(rest).toEqual([]);
    expect(meal).toMatchObject({ name: 'Brócoli', slot: 'lunch', items: [{ grams: 100, kcal: 35 }] });
  });

  it('la dirección de «añadir comida» abre el buscador una sola vez', async () => {
    open('nutrition/add');
    await screen.findByLabelText('Buscar alimento');
    expect(window.location.hash).toBe('#nutrition');
  });
});

describe('botón atrás', () => {
  it('cierra la hoja y deja la pantalla donde estaba', async () => {
    const user = open('nutrition');
    await user.click(await screen.findByRole('button', { name: 'Añadir a cena' }));
    screen.getByRole('dialog', { name: 'Añadir a hoy' });
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(window.location.hash).toBe('#nutrition');
  });

  it('con algo a medias pregunta, y volver a pulsarlo no se sale', async () => {
    const user = open('nutrition');
    await user.click(await screen.findByRole('button', { name: 'Añadir a cena' }));
    await user.type(screen.getByLabelText('Buscar alimento'), 'brocoli');
    await user.click(await screen.findByRole('button', { name: /^Brócoli/ }));
    act(() => window.history.back());
    await screen.findByText('¿Salir sin guardar?');
    await waitFor(() => expect(window.history.state).toEqual({ layer: true }));
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByText('¿Salir sin guardar?')).toBeNull());
    screen.getByLabelText('Gramos de Brócoli');
    expect(window.location.hash).toBe('#nutrition');
  });

  it('cerrar con la X no deja un paso de más en el historial', async () => {
    const user = open('nutrition');
    await user.click(await screen.findByRole('button', { name: 'Añadir a cena' }));
    expect(window.history.state).toEqual({ layer: true });
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    await waitFor(() => expect(window.history.state).not.toEqual({ layer: true }));
  });
});

describe('entreno', () => {
  it('el calentamiento no cuenta, el resumen enseña el récord y la nota se guarda', async () => {
    await repo.saveWorkout(squat({ id: 'old', date: '2026-01-01', exercises: [{ exerciseId: 'back_squat', restSec: 60, sets: [{ weight: 100, reps: 5, done: true }] }] }));
    await repo.saveTemplate({ id: 't', name: 'Fuerza', order: 0, exercises: [{ exerciseId: 'back_squat', sets: 2, repMin: 5, repMax: 5, restSec: 60, note: 'Baja despacio' }] });
    const user = open('today');
    await user.click(await screen.findByRole('button', { name: 'Empezar' }));
    await screen.findByText('Baja despacio');
    await user.click(screen.getByRole('button', { name: 'Calentar' }));
    await user.click(screen.getByRole('button', { name: 'Completar serie 1' }));
    const kg = screen.getByLabelText('Peso serie 2');
    await user.clear(kg);
    await user.type(kg, '110');
    await user.click(screen.getByRole('button', { name: 'Completar serie 2' }));
    await user.click(screen.getByRole('button', { name: 'Terminar' }));

    const done = within(await screen.findByRole('dialog', { name: 'Entreno guardado' }));
    done.getByText('1 récord nuevo');
    done.getByText('550 kg');
    await user.type(done.getByLabelText('¿Cómo ha ido?'), 'Muy bien');
    await user.click(done.getByRole('button', { name: 'Listo' }));
    await waitFor(async () => expect((await repo.workoutsOn(today()))[0]?.note).toBe('Muy bien'));
    expect((await repo.workoutsOn(today()))[0]!.exercises[0]!.sets.map((s) => s.type)).toEqual(['warmup', undefined]);
  });

  it('empezar otro con uno en marcha no lo pisa', async () => {
    await repo.setActiveWorkout(squat({ id: 'live', name: 'A medias', finishedAt: undefined }));
    await repo.saveWorkout(squat());
    const user = open('progress');
    await user.click(await screen.findByRole('tab', { name: 'Entreno' }));
    await user.click(screen.getByRole('button', { name: /^Día \d+: Pierna/ }));
    await user.click(screen.getByRole('button', { name: 'Repetir ahora' }));
    await screen.findByText(/Ya tienes un entreno en marcha/);
    await screen.findByText('A medias');
    expect((await repo.getActiveWorkout())!.id).toBe('live');
  });

  it('un entreno guardado se corrige: peso, serie de más y minutos', async () => {
    await repo.saveWorkout(squat());
    const user = open('workout');
    await user.click(await screen.findByRole('button', { name: /^Pierna/ }));
    await user.click(screen.getByRole('button', { name: 'Corregir' }));
    await user.click(screen.getByRole('button', { name: 'Quitar serie 2' }));
    const kg = screen.getByLabelText('Peso serie 1');
    await user.clear(kg);
    await user.type(kg, '102,5');
    const min = screen.getByLabelText('Minutos');
    await user.clear(min);
    await user.type(min, '55');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await screen.findByText('Entreno corregido');
    const [w] = await repo.allWorkouts();
    expect(w!.exercises[0]!.sets.map((s) => s.weight)).toEqual([102.5]);
    expect(w!.finishedAt! - w!.startedAt).toBe(55 * 60_000);
  });
});

describe('ajustes', () => {
  it('la calculadora cambia los objetivos', async () => {
    const user = open('settings');
    await user.click(await screen.findByRole('button', { name: 'Calcular mis calorías' }));
    const sheet = within(screen.getByRole('dialog', { name: 'Calcular mis calorías' }));
    expect((sheet.getByRole('button', { name: 'Usar este objetivo' }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(sheet.getByRole('button', { name: 'Hombre' }));
    await user.type(sheet.getByLabelText('Edad'), '16');
    await user.click(sheet.getByRole('button', { name: '5' }));
    await user.click(sheet.getByRole('button', { name: 'Perder grasa' }));
    sheet.getByText(/Es una estimación/);
    sheet.getByText(/con menos de 18 años no te propone comer menos/);
    await user.click(sheet.getByRole('button', { name: 'Usar este objetivo' }));
    await waitFor(async () => expect((await repo.getProfile()).body).toMatchObject({ sex: 'male', age: 16, pace: 'lose', days: 5, activity: 'medium' }));
  });

  it('guardar la IA no borra la dirección del servidor propio', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('sin red'); }));
    const user = open('settings');
    await user.type(await screen.findByLabelText('Dirección del servidor'), 'http://192.168.1.50:8090');
    await user.click(screen.getByRole('button', { name: 'Sincronizar' }));
    const saved = () => JSON.parse(localStorage.getItem('fit.aiSettings') ?? '{}') as { pocketbaseUrl?: string };
    await waitFor(() => expect(saved().pocketbaseUrl).toBe('http://192.168.1.50:8090'));
    const ai = within(screen.getByText('Inteligencia artificial').closest('details')!);
    await user.click(ai.getByRole('button', { name: 'Guardar' }));
    expect(saved().pocketbaseUrl).toBe('http://192.168.1.50:8090');
  });
});
