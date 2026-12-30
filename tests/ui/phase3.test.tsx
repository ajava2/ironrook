// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import type { WorkoutExercise } from '../../src/core/types';
import { EXERCISE_MAP } from '../../src/data/catalog';
import { CreateExerciseSheet } from '../../src/features/workout/CreateExerciseSheet';
import { TemplateEditor } from '../../src/features/workout/TemplateEditor';
import { TimedCard } from '../../src/features/workout/TimedCard';
import { PeopleStore } from '../../src/data/people';
import { AppDataProvider } from '../../src/state/AppData';
import { RestTimerProvider } from '../../src/state/RestTimer';

window.scrollTo = () => {};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
  window.location.hash = '';
});

describe('rutina de boxeo', () => {
  it('se crea sin elegir tipo, con asaltos y duración', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<TemplateEditor initial={null} newId="t" onSave={onSave} onClose={() => {}} />);
    expect(screen.queryByText('Tren superior')).toBeNull();
    await user.type(screen.getByLabelText('Nombre'), 'Boxeo');
    await user.click(screen.getByRole('button', { name: /Añadir ejercicio/ }));
    await user.click(screen.getByRole('button', { name: /Saco de boxeo/ }));
    const min = screen.getByLabelText('Duración, minutos');
    await user.clear(min);
    await user.type(min, '2');
    await user.type(screen.getByLabelText('Duración, segundos'), '30');
    await user.click(screen.getByRole('button', { name: 'Guardar rutina' }));
    const t = onSave.mock.calls[0]![0];
    expect(t.focus).toBeUndefined();
    expect(t.exercises).toEqual([{ exerciseId: 'heavy_bag', sets: 3, repMin: 1, repMax: 1, workSec: 150, restSec: 60 }]);
  });

  it('crear un ejercicio de asaltos no pide músculo ni peso', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<CreateExerciseSheet initialName="Paos" onSave={onSave} onClose={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'Asaltos' }));
    expect(screen.queryByText('Músculo principal')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Guardar ejercicio' }));
    expect(onSave.mock.calls[0]![0]).toMatchObject({ name: 'Paos', kind: 'rounds', primary: 'full_body' });
  });
});

describe('reloj de asaltos', () => {
  function Harness({ initial, onChange }: { initial: WorkoutExercise; onChange: (ex: WorkoutExercise) => void }) {
    const [ex, setEx] = useState(initial);
    const patch = (_: number, fn: (e: WorkoutExercise) => WorkoutExercise) =>
      setEx((e) => {
        const next = fn(e);
        onChange(next);
        return next;
      });
    return (
      <TimedCard
        index={0}
        kind="rounds"
        meta={EXERCISE_MAP.get('heavy_bag')}
        exercise={ex}
        previous={[]}
        onPatch={patch}
        onStart={() => patch(0, (e) => ({ ...e, timer: { startedAt: Date.now(), from: e.sets.findIndex((s) => !s.done) } }))}
        onRest={() => {}}
        onMenu={() => {}}
      />
    );
  }
  const bag = (): WorkoutExercise => ({
    exerciseId: 'heavy_bag',
    restSec: 60,
    sets: Array.from({ length: 2 }, () => ({ weight: 0, reps: 0, seconds: 180, done: false })),
  });
  const advance = (sec: number) => act(() => void vi.advanceTimersByTime(sec * 1000));

  it('marca cada asalto al acabar y para solo tras el último', () => {
    vi.useFakeTimers();
    let last = bag();
    render(<Harness initial={bag()} onChange={(e) => (last = e)} />);
    fireEvent.click(screen.getByRole('button', { name: /Poner el reloj/ }));
    const clock = within(screen.getByRole('dialog'));
    expect(clock.getByText('Prepárate')).toBeTruthy();
    advance(11);
    expect(clock.getByText('Asalto 1 de 2')).toBeTruthy();
    advance(180);
    expect(clock.getByText('Descansa')).toBeTruthy();
    expect(last.sets.map((s) => s.done)).toEqual([true, false]);
    advance(60 + 180);
    expect(clock.getByText('¡Hecho!')).toBeTruthy();
    expect(last.sets.map((s) => s.done)).toEqual([true, true]);
    expect(last.timer).toBeUndefined();
  });

  it('pausar lo detiene', () => {
    vi.useFakeTimers();
    render(<Harness initial={bag()} onChange={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Poner el reloj/ }));
    advance(40);
    fireEvent.click(screen.getByRole('button', { name: 'Pausa' }));
    const before = within(screen.getByRole('dialog')).getByRole('timer').textContent;
    advance(100);
    expect(within(screen.getByRole('dialog')).getByRole('timer').textContent).toBe(before);
  });

  it('tras una recarga se pone al día con la hora de inicio', () => {
    let last = bag();
    render(<Harness initial={{ ...bag(), timer: { startedAt: Date.now() - 200_000, from: 0 } }} onChange={(e) => (last = e)} />);
    expect(screen.getByText('Descanso', { selector: '.live span' })).toBeTruthy();
    expect(last.sets.map((s) => s.done)).toEqual([true, false]);
  });
});

describe('varias personas', () => {
  it('quien ya tenía a dos las sigue viendo en Ajustes, cada una con lo suyo', async () => {
    const user = userEvent.setup();
    const store = await PeopleStore.open();
    await store.add('Marta');
    store.close();
    render(
      <AppDataProvider>
        <RestTimerProvider>
          <App />
        </RestTimerProvider>
      </AppDataProvider>,
    );
    act(() => void (window.location.hash = 'workout'));
    await user.click(await screen.findByRole('button', { name: /Crear rutina/ }));
    await user.type(screen.getByLabelText('Nombre'), 'La mía');
    await user.click(screen.getByRole('button', { name: /Añadir ejercicio/ }));
    await user.click(screen.getByRole('button', { name: /^Sombra/ }));
    await user.click(screen.getByRole('button', { name: 'Guardar rutina' }));
    await screen.findByText('La mía');

    act(() => void (window.location.hash = 'settings'));
    await user.click(await screen.findByRole('button', { name: 'Cambiar o quitar' }));
    // Una persona por móvil: ya no se puede añadir a nadie.
    expect(screen.queryByRole('button', { name: /Añadir a alguien/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Marta' }));
    await screen.findByText('Objetivos de Marta');
    // Sincronizar mezclaría a las dos: solo lo ve la primera persona.
    expect(screen.queryByText('Sincronizar con tu servidor')).toBeNull();
    act(() => void (window.location.hash = 'workout'));
    await screen.findByText('Crea tu primera rutina');
    expect(screen.queryByText('La mía')).toBeNull();

    act(() => void (window.location.hash = 'settings'));
    await user.click(await screen.findByRole('button', { name: 'Cambiar o quitar' }));
    await user.click(screen.getByRole('button', { name: 'Yo' }));
    act(() => void (window.location.hash = 'workout'));
    await screen.findByText('La mía');
    await waitFor(() => expect(localStorage.getItem('fit.person')).toBe('main'));
  });
});
