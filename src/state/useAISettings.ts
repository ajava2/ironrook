import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { createAIClient, type AIClient } from '../services/ai';
import { loadAISettings, saveAISettings, type AISettings } from '../services/settings';

let current = loadAISettings();
const listeners = new Set<() => void>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useAISettings(): { settings: AISettings; save: (changes: Partial<AISettings>) => void; client: AIClient | null } {
  const settings = useSyncExternalStore(subscribe, () => current);
  const save = useCallback((changes: Partial<AISettings>) => {
    // Se suma a lo último guardado: dos secciones de Ajustes comparten esto y ninguna puede pisar lo de la otra.
    current = { ...current, ...changes };
    saveAISettings(current);
    listeners.forEach((l) => l());
  }, []);
  const client = useMemo(() => createAIClient(settings), [settings]);
  return { settings, save, client };
}
