// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { recordsSince, personalRecords } from '../../src/core/volume';
import type { Workout } from '../../src/core/types';
import { EXERCISES, EXERCISE_MAP, setCustomExercises } from '../../src/data/catalog';
import { filterExercises } from '../../src/features/workout/ExercisePicker';
import { TemplateEditor } from '../../src/features/workout/TemplateEditor';
import { niceTicks } from '../../src/ui/charts';
import { ConfirmProvider } from '../../src/ui/Confirm';
import { DecimalInput } from '../../src/ui/DecimalInput';
import { Sheet } from '../../src/ui/Sheet';

afterEach(cleanup);

describe('niceTicks', () => {
  it('al contar series o minutos no hay decimales', () => {
    expect(niceTicks(0, 1, 4, 1)).toEqual([0, 1]);
    expect(niceTicks(0, 3, 4, 1)).toEqual([0, 1, 2, 3]);
  });
});

describe('DecimalInput', () => {
  function Harness({ onValue }: { onValue: (n: number) => void }) {
    const [v, setV] = useState(100);
    return (
      <>
        <DecimalInput label="Peso" value={v} onChange={(n) => (setV(n), onValue(n))} />
        <button onClick={() => setV((x) => x + 2.5)}>+</button>
      </>
    );
  }

  it('escribir 22,5 guarda 22,5 (antes guardaba 225)', async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Harness onValue={onValue} />);
    const input = screen.getByLabelText('Peso') as HTMLInputElement;
    await user.clear(input);
    expect(input.value).toBe('');
    await user.type(input, '22,5');
    expect(input.value).toBe('22,5');
    expect(onValue).toHaveBeenLastCalledWith(22.5);
  });

  it('se actualiza cuando el valor cambia desde fuera', async () => {
    const user = userEvent.setup();
    render(<Harness onValue={() => {}} />);
    await user.click(screen.getByText('+'));
    expect((screen.getByLabelText('Peso') as HTMLInputElement).value).toBe('102,5');
  });
});

describe('Sheet', () => {
  it('Escape cierra solo la hoja de arriba', async () => {
    const user = userEvent.setup();
    const outer = vi.fn();
    const inner = vi.fn();
    const { rerender } = render(<Sheet title="Abajo" onClose={outer}>x</Sheet>);
    rerender(
      <Sheet title="Abajo" onClose={outer}>
        <Sheet title="Arriba" onClose={inner}>x</Sheet>
      </Sheet>,
    );
    await user.keyboard('{Escape}');
    expect(inner).toHaveBeenCalledOnce();
    expect(outer).not.toHaveBeenCalled();
  });

  it('con cambios sin guardar pregunta antes de cerrar', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <ConfirmProvider>
        <Sheet title="Editar" dirty onClose={onClose}>
          x
        </Sheet>
      </ConfirmProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    await user.click(screen.getByRole('button', { name: 'Salir' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe('TemplateEditor', () => {
  it('con el ejercicio repetido, los números se mueven con su fila', async () => {
    const user = userEvent.setup();
    const e = { exerciseId: 'v_squat', repMin: 8, repMax: 12, restSec: 90 };
    render(
      <TemplateEditor
        initial={{ id: 'a', name: 'X', focus: 'legs', exercises: [{ ...e, sets: 2 }, { ...e, sets: 5 }] }}
        newId="n"
        onSave={() => {}}
        onClose={() => {}}
      />,
    );
    const sets = () => screen.getAllByLabelText('Series').map((i) => (i as HTMLInputElement).value);
    expect(sets()).toEqual(['2', '5']);
    await user.click(screen.getAllByRole('button', { name: 'Bajar' })[0]!);
    expect(sets()).toEqual(['5', '2']);
  });
});

describe('buscador de ejercicios', () => {
  it('encuentra sin tildes y con las palabras en cualquier orden', () => {
    expect(filterExercises(EXERCISES, 'jalon').length).toBeGreaterThan(0);
    expect(filterExercises(EXERCISES, 'gluteo').length).toBeGreaterThan(0);
    expect(filterExercises(EXERCISES, 'polea biceps').map((e) => e.id)).toEqual(['cable_curl']);
  });
});

describe('catálogo', () => {
  it('setCustomExercises sustituye los propios y respeta los de fábrica', () => {
    const own = (id: string) => ({ ...EXERCISES[0]!, id, name: id });
    const base = EXERCISES.length;
    setCustomExercises([own('custom_a')]);
    setCustomExercises([own('custom_b')]);
    expect(EXERCISES).toHaveLength(base + 1);
    expect(EXERCISE_MAP.has('custom_a')).toBe(false);
    expect(EXERCISE_MAP.has('custom_b')).toBe(true);
    setCustomExercises([]);
    expect(EXERCISES).toHaveLength(base);
  });
});

describe('gráficas y récords', () => {
  it('el eje siempre cubre el máximo', () => {
    for (const [min, max] of [[74.4, 75.7], [0, 33_900], [0, 100], [5, 5]] as const) {
      const t = niceTicks(min, max);
      expect(t[0]!).toBeLessThanOrEqual(min);
      expect(t.at(-1)!).toBeGreaterThanOrEqual(max);
      expect(t.length).toBeLessThan(9);
    }
  });

  it('la primera sesión de un ejercicio no es un récord', () => {
    const w = (date: string, weight: number): Workout => ({
      id: date, date, name: 'x', startedAt: 0, updatedAt: 0,
      exercises: [{ exerciseId: 'v_squat', restSec: 90, sets: [{ weight, reps: 8, done: true }] }],
    });
    expect(recordsSince(personalRecords([w('2026-12-01', 100)]), '2026-11-01')).toHaveLength(0);
    expect(recordsSince(personalRecords([w('2026-12-01', 100), w('2026-12-08', 105)]), '2026-11-01')).toHaveLength(1);
  });
});
