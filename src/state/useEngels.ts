import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { MAIN_ID } from '../data/people';
import { flushEngels, loadEngelsSettings, saveEngelsSettings, type EngelsResult, type EngelsSettings } from '../services/engels';
import { useAppData } from './AppData';

interface EngelsState {
  settings: EngelsSettings;
  pending: number;
  error?: string;
}

const RETRY_MS = 5 * 60_000;

let current: EngelsState = { settings: loadEngelsSettings(), pending: 0 };
const listeners = new Set<() => void>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function update(patch: Partial<EngelsState>) {
  current = { ...current, ...patch };
  listeners.forEach((l) => l());
}

export function useEngels() {
  const { repo, person } = useAppData();
  const state = useSyncExternalStore(subscribe, () => current);
  // Engels es el asistente de una persona y el resumen no dice de quién es: los entrenos de las demás no se envían.
  const mine = person.id === MAIN_ID;

  /** Envía lo pendiente. `undefined` si no ha llegado a intentarlo. */
  const send = useCallback(async (): Promise<EngelsResult | undefined> => {
    if (!mine) return undefined;
    try {
      const r = await flushEngels(repo, () => current.settings);
      update({ pending: r.pending, error: r.error });
      return r;
    } catch {
      // Al cambiar de persona se cierra la base a medias: la cola sigue guardada para la próxima vez.
      return undefined;
    }
  }, [repo, mine]);

  /** Primero a la cola y luego se envía: si se cierra la app a mitad, no se pierde. */
  const workoutFinished = useCallback(
    async (workoutId: string): Promise<EngelsResult | undefined> => {
      if (!mine || !current.settings.enabled) return undefined;
      try {
        await repo.queueForEngels(workoutId);
      } catch {
        return undefined;
      }
      return send();
    },
    [repo, mine, send],
  );

  const save = useCallback(
    (s: EngelsSettings) => {
      saveEngelsSettings(s);
      update({ settings: s, error: undefined });
      return send();
    },
    [send],
  );

  return { ...state, save, send, workoutFinished };
}

/** Reintentos mientras la app está abierta: al abrirla, al volver a ella, al recuperar la conexión y cada 5 minutos. */
export function useEngelsRetry(): void {
  const { send } = useEngels();
  useEffect(() => {
    const retry = () => void send();
    const onVisible = () => {
      if (document.visibilityState === 'visible') retry();
    };
    retry();
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', onVisible);
    const id = window.setInterval(retry, RETRY_MS);
    return () => {
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(id);
    };
  }, [send]);
}
