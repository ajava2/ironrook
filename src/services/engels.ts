import { engelsConfigError, engelsSummary, type EngelsSummary } from '../core/engels';
import { EXERCISE_MAP } from '../data/catalog';
import type { Repository } from '../data/repository';

/**
 * Conexión con Engels, un asistente externo. El contrato está en ARQUITECTURA.md, sección 12.
 * Como las demás claves, el token vive solo en localStorage: ni en la base de datos ni en las copias.
 */
export interface EngelsSettings {
  enabled: boolean;
  url: string;
  token: string;
}

export const DEFAULT_ENGELS_SETTINGS: EngelsSettings = { enabled: false, url: '', token: '' };

const KEY = 'fit.engels';
const TIMEOUT_MS = 15_000;

export function loadEngelsSettings(): EngelsSettings {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULT_ENGELS_SETTINGS, ...(JSON.parse(raw) as Partial<EngelsSettings>) } : DEFAULT_ENGELS_SETTINGS;
  } catch {
    return DEFAULT_ENGELS_SETTINGS;
  }
}

export function saveEngelsSettings(s: EngelsSettings): void {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function checkEngelsSettings(s: EngelsSettings): string | undefined {
  return engelsConfigError(s.url, s.token, globalThis.location?.protocol === 'https:');
}

async function post(s: EngelsSettings, summary: EngelsSummary): Promise<void> {
  let res: Response;
  try {
    res = await fetch(s.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.token}` },
      body: JSON.stringify(summary),
      credentials: 'omit',
      // Siguiendo una redirección, el POST puede acabar en un GET que responde 200 sin haber entregado nada.
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    if (e instanceof Error && e.name === 'TimeoutError') throw new Error('Engels tarda demasiado en responder.');
    throw new Error('No se ha podido conectar con Engels. Revisa tu conexión y la dirección.');
  }
  if (res.status === 401 || res.status === 403) throw new Error('Engels no acepta el token. Revísalo.');
  if (!res.ok) throw new Error(`Engels ha respondido con un error (HTTP ${res.status}).`);
}

export interface EngelsResult {
  sent: number;
  pending: number;
  error?: string;
}

async function drain(repo: Repository, settings: () => EngelsSettings): Promise<EngelsResult> {
  let sent = 0;
  for (;;) {
    const queue = await repo.engelsQueue();
    const id = queue[0];
    // Se mira en cada vuelta: si lo apagas a mitad, lo que queda no sale.
    const s = settings();
    if (id === undefined || !s.enabled || checkEngelsSettings(s)) return { sent, pending: queue.length };
    const workout = await repo.getWorkout(id);
    // Si se ha borrado el entreno mientras esperaba, ya no hay nada que contar.
    if (workout) {
      try {
        await post(s, engelsSummary(workout, EXERCISE_MAP));
      } catch (e) {
        return { sent, pending: queue.length, error: (e as Error).message };
      }
      sent++;
    }
    await repo.unqueueForEngels(id);
  }
}

let last: Promise<unknown> = Promise.resolve();

/**
 * Envía lo pendiente, del más antiguo al más nuevo, y para en el primer fallo: lo que no sale se queda en la cola.
 * Los envíos van de uno en uno, también entre pestañas, para no mandar dos veces el mismo entreno.
 */
export function flushEngels(repo: Repository, settings: () => EngelsSettings): Promise<EngelsResult> {
  const run = async (): Promise<EngelsResult> => {
    const locks = globalThis.navigator?.locks;
    return locks ? await locks.request('ironrook-engels', () => drain(repo, settings)) : drain(repo, settings);
  };
  const result = last.then(run);
  last = result.catch(() => undefined);
  return result;
}
