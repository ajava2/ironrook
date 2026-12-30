import { uid } from '../../core/id';
import type { WorkoutTemplate } from '../../core/types';
import { useAppData } from '../../state/AppData';

type NewRoutine = Pick<WorkoutTemplate, 'name' | 'exercises' | 'weekday' | 'weekdays'>;

/** Guarda rutinas ya montadas (las típicas o la del día) al final de la lista del usuario. */
export function useSaveRoutines(): (routines: readonly NewRoutine[]) => Promise<void> {
  const { repo, invalidate, toast } = useAppData();
  return async (routines) => {
    const order = (await repo.allTemplates()).length;
    const saved = routines.map((r, i): WorkoutTemplate => ({ ...structuredClone(r), id: uid('tpl'), order: order + i, updatedAt: Date.now() }));
    for (const t of saved) await repo.saveTemplate(t);
    invalidate();
    toast(saved.length === 1 ? `«${saved[0]!.name}» está en tus rutinas` : `${saved.length} rutinas añadidas`, 'success', {
      label: 'Deshacer',
      run: () => void Promise.all(saved.map((t) => repo.deleteTemplate(t.id))).then(invalidate),
    });
  };
}
