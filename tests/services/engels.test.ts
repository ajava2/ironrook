import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Workout } from '../../src/core/types';
import { openFitDb } from '../../src/data/db';
import { Repository } from '../../src/data/repository';
import { flushEngels, type EngelsSettings } from '../../src/services/engels';

const on: EngelsSettings = { enabled: true, url: 'https://engels.example/entrenos', token: 'token-de-prueba' };
const workout = (id: string, date: string): Workout => ({
  id,
  date,
  name: 'Privado',
  startedAt: 0,
  finishedAt: 60 * 60_000,
  updatedAt: 0,
  exercises: [{ exerciseId: 'heavy_bag', restSec: 60, sets: [{ weight: 0, reps: 0, seconds: 180, done: true }] }],
});

let repo: Repository;
let n = 0;
const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const ok = async () => new Response(null, { status: 204 });
const sentDates = () => fetchMock.mock.calls.map(([, init]) => (JSON.parse(init.body as string) as { fecha: string }).fecha);

beforeEach(async () => {
  repo = new Repository(await openFitDb(`engels-${n++}`));
  for (const [id, date] of [['a', '2026-12-22'], ['b', '2026-12-23']] as const) {
    await repo.saveWorkout(workout(id, date));
    await repo.queueForEngels(id);
  }
  fetchMock.mockReset().mockImplementation(ok);
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('flushEngels', () => {
  it('envía en orden, con el token en la cabecera y solo el resumen, y vacía la cola', async () => {
    expect(await flushEngels(repo, () => on)).toEqual({ sent: 2, pending: 0 });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(on.url);
    expect(init).toMatchObject({ method: 'POST', redirect: 'error', headers: { Authorization: 'Bearer token-de-prueba' } });
    expect(JSON.parse(init.body as string)).toEqual({ fecha: '2026-12-22', tipo: 'asaltos', series: 1, duracionMin: 60 });
    expect(sentDates()).toEqual(['2026-12-22', '2026-12-23']);
    expect(await repo.engelsQueue()).toEqual([]);
  });

  it('apagado o mal configurado no envía nada, pero conserva la cola', async () => {
    for (const s of [{ ...on, enabled: false }, { ...on, token: '' }, { ...on, url: 'nada' }]) {
      expect(await flushEngels(repo, () => s)).toEqual({ sent: 0, pending: 2 });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['sin conexión', () => Promise.reject(new TypeError('Failed to fetch')), /conectar/],
    ['si no contesta', () => Promise.reject(new DOMException('', 'TimeoutError')), /tarda/],
    ['con un token malo', async () => new Response(null, { status: 401 }), /token/],
    ['con un error del servidor', async () => new Response(null, { status: 503 }), /503/],
  ])('%s guarda todo y lo entrega al reintentar', async (_, fail, message) => {
    fetchMock.mockImplementationOnce(fail);
    const r = await flushEngels(repo, () => on);
    expect(r).toMatchObject({ sent: 0, pending: 2 });
    expect(r.error).toMatch(message);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await flushEngels(repo, () => on)).toEqual({ sent: 2, pending: 0 });
  });

  it('si falla a mitad, no repite lo que ya llegó', async () => {
    fetchMock.mockImplementationOnce(ok).mockRejectedValueOnce(new TypeError());
    expect(await flushEngels(repo, () => on)).toMatchObject({ sent: 1, pending: 1 });
    await flushEngels(repo, () => on);
    expect(sentDates()).toEqual(['2026-12-22', '2026-12-23', '2026-12-23']);
  });

  it('dos envíos a la vez no duplican', async () => {
    await Promise.all([flushEngels(repo, () => on), flushEngels(repo, () => on)]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('un entreno borrado mientras esperaba no se envía', async () => {
    await repo.deleteWorkout('a');
    expect(await flushEngels(repo, () => on)).toEqual({ sent: 1, pending: 0 });
    expect(sentDates()).toEqual(['2026-12-23']);
  });

  it('la cola no entra en la copia y se vacía al borrar los datos', async () => {
    expect(JSON.stringify(await repo.exportBackup())).not.toContain('engels');
    await repo.resetAll();
    expect(await repo.engelsQueue()).toEqual([]);
  });

  it('encolar a la vez no pierde ninguno ni los repite', async () => {
    await Promise.all(['c', 'd', 'c'].map((id) => repo.queueForEngels(id)));
    expect(await repo.engelsQueue()).toEqual(['a', 'b', 'c', 'd']);
  });
});
