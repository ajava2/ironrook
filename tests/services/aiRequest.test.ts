import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { askModels, type Limits } from '../../src/services/ai/request';
import { loadAISettings } from '../../src/services/settings';

const LIMITS: Limits = { attemptMs: 25_000, totalMs: 60_000 };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const ask = (models: string[], opts = {}) =>
  askModels(models, (model) => ({ service: 'Gemini', model, url: `https://ia.example/${model}`, headers: {}, body: {} }), (d) => (d as { text: string }).text, LIMITS, opts);
/** Un servidor que acepta la petición y no contesta nunca. */
const hang = (_url: string, init: RequestInit) =>
  new Promise<Response>((_ok, fail) => init.signal!.addEventListener('abort', () => fail(new DOMException('Cancelado', 'AbortError'))));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('IA que falla', () => {
  it('con un 503 lo intenta otra vez, luego prueba otro modelo y lo va contando', async () => {
    const fn = vi.fn(async (url: string) => (url.endsWith('/b') ? reply({ text: 'ok' }) : reply({ error: { message: 'The model is overloaded' } }, 503)));
    vi.stubGlobal('fetch', fn);
    const said: string[] = [];
    const p = ask(['a', 'b'], { onRetry: (m: string) => said.push(m) });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await p).toBe('ok');
    expect(fn.mock.calls.map((c) => c[0].at(-1))).toEqual(['a', 'a', 'b']);
    expect(said).toEqual(['Gemini está saturado. Lo intento otra vez…', 'Gemini está saturado. Pruebo con otro modelo…']);
  });

  it('si todo está caído, dice que no es culpa del usuario y qué hacer', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => reply({}, 503)));
    const p = ask(['a', 'b']).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await p).toMatchObject({ kind: 'busy', message: expect.stringMatching(/error 503.*No es tu móvil ni tu clave.*unos minutos/) });
  });

  it('sin respuesta, se rinde en un minuto como mucho', async () => {
    vi.stubGlobal('fetch', vi.fn(hang));
    let end: unknown;
    void ask(['a', 'b', 'c', 'd']).catch((e: unknown) => (end = e));
    await vi.advanceTimersByTimeAsync(24_000);
    expect(end).toBeUndefined();
    await vi.advanceTimersByTimeAsync(37_000);
    expect(end).toMatchObject({ kind: 'timeout', message: expect.stringContaining('no ha contestado en 25 segundos') });
  });

  it('una respuesta que se queda a medias también caduca', async () => {
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => ({ ok: true, json: () => hang('', init) })));
    let end: unknown;
    void ask(['a']).catch((e: unknown) => (end = e));
    await vi.advanceTimersByTimeAsync(26_000);
    expect(end).toMatchObject({ kind: 'timeout' });
  });

  it('con la clave mal no insiste', async () => {
    const fn = vi.fn(async () => reply({ error: { message: 'API key not valid' } }, 400));
    vi.stubGlobal('fetch', fn);
    await expect(ask(['a', 'b'])).rejects.toMatchObject({ kind: 'key' });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('cancelar corta la petición y la espera', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => reply({}, 503)));
    const c = new AbortController();
    const p = ask(['a', 'b'], { signal: c.signal }).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(500);
    c.abort();
    expect(await p).toMatchObject({ name: 'AbortError' });
  });
});

describe('ajustes guardados', () => {
  it('cambia los modelos de Groq que ya no existen y respeta los elegidos a mano', () => {
    const stored: Record<string, string> = { 'fit.aiSettings': JSON.stringify({ provider: 'groq', groqKey: 'k', groqModel: 'llama-3.3-70b-versatile', groqVisionModel: 'otro' }) };
    vi.stubGlobal('localStorage', { getItem: (k: string) => stored[k] ?? null });
    expect(loadAISettings()).toMatchObject({ groqKey: 'k', groqModel: 'openai/gpt-oss-120b', groqVisionModel: 'otro' });
  });
});
