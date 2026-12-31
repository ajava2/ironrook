import { AIError, type AICallOptions } from './types';

/** Lo que tarda como mucho una petición, y la suma de todos los intentos. Pasado eso, se dice y se sigue sin IA. */
export interface Limits {
  attemptMs: number;
  totalMs: number;
}

export const CLOUD_LIMITS: Limits = { attemptMs: 25_000, totalMs: 60_000 };
/** Claude piensa antes de contestar. */
export const THINKING_LIMITS: Limits = { attemptMs: 60_000, totalMs: 90_000 };
/** Un ordenador propio puede tardar más de un minuto solo en cargar el modelo. */
export const LOCAL_LIMITS: Limits = { attemptMs: 120_000, totalMs: 120_000 };

const RETRY_WAIT_MS = 1_500;

export interface PostRequest {
  /** Nombre que se lee en los mensajes: "Gemini", "Claude"… */
  service: string;
  /** Modelo de este intento, para decir cuál falla. */
  model: string;
  url: string;
  body: unknown;
  headers: Record<string, string>;
}

const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

function httpError(status: number, detail: string, { service, model }: PostRequest): AIError {
  const low = detail.toLowerCase();
  // Google contesta 400, y no 401, cuando la clave está mal.
  if (status === 401 || status === 403 || low.includes('api key not valid') || low.includes('api key expired')) {
    return new AIError(`${service} no acepta tu clave (error ${status}). Cópiala otra vez entera en Ajustes → Inteligencia artificial.`, 'key', status);
  }
  if (status === 402 || low.includes('credit balance')) {
    return new AIError(`Tu cuenta de ${service} no tiene saldo. Recárgala en su web o elige un servicio gratis en Ajustes.`, 'credit', status);
  }
  if (status === 404) {
    return new AIError(`El modelo «${model}» de ${service} ya no existe o tu clave no puede usarlo. Cámbialo en Ajustes → Inteligencia artificial.`, 'model', status);
  }
  if (status === 429) {
    return new AIError(
      `Has llegado al límite de uso de ${service} (error 429). Espera un minuto; si sigue igual, es el límite del día y se renueva mañana.`,
      'quota',
      status,
    );
  }
  if (status >= 500) {
    return new AIError(
      `${service} está saturado o caído ahora mismo (error ${status}). No es tu móvil ni tu clave. Vuelve a probar en unos minutos.`,
      'busy',
      status,
    );
  }
  return new AIError(`${service} ha rechazado la petición (error ${status}${detail ? `: ${detail.slice(0, 160)}` : ''}).`, 'other', status);
}

/** Una petición con tiempo máximo. El límite cubre también la lectura de la respuesta, que puede quedarse a medias. */
export async function postJson(req: PostRequest, timeoutMs: number, signal?: AbortSignal): Promise<unknown> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel);
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    cancel();
  }, timeoutMs);
  try {
    const res = await fetch(req.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...req.headers },
      body: JSON.stringify(req.body),
      signal: controller.signal,
    });
    if (res.ok) return await res.json();
    let detail = '';
    try {
      const err = (await res.json()) as { error?: { message?: string } | string };
      detail = typeof err.error === 'string' ? err.error : (err.error?.message ?? '');
    } catch (e) {
      if (isAbort(e)) throw e;
      /* cuerpo no JSON */
    }
    throw httpError(res.status, detail, req);
  } catch (e) {
    if (e instanceof AIError) throw e;
    if (timedOut) {
      throw new AIError(`${req.service} no ha contestado en ${Math.round(timeoutMs / 1000)} segundos. Vuelve a probar en un momento.`, 'timeout');
    }
    if (signal?.aborted || isAbort(e)) throw new DOMException('Cancelado', 'AbortError');
    throw new AIError(
      typeof navigator !== 'undefined' && navigator.onLine === false
        ? 'No tienes internet ahora mismo. Cuando vuelva, prueba otra vez.'
        : `No he podido conectar con ${req.service}. Revisa la conexión y prueba otra vez.`,
      'network',
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

function pause(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(new DOMException('Cancelado', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', stop);
      resolve();
    }, ms);
    if (signal?.aborted) stop();
    else signal?.addEventListener('abort', stop, { once: true });
  });
}

/** Con otro modelo no sirve de nada insistir: la clave, el saldo o la conexión son los mismos. */
const FINAL = new Set<AIError['kind']>(['key', 'credit', 'network', 'blocked', 'other']);

/**
 * Prueba los modelos en orden. Si el primero está saturado, le da una segunda oportunidad tras una pausa y luego pasa a los de
 * reserva. Nunca dura más de `totalMs`. Si no hay manera, cuenta el fallo del modelo elegido, que es el que el usuario conoce.
 */
export async function askModels(
  models: readonly string[],
  request: (model: string) => PostRequest,
  read: (data: unknown) => string,
  limits: Limits,
  opts: AICallOptions = {},
): Promise<string> {
  const deadline = Date.now() + limits.totalMs;
  const unique = [...new Set(models)];
  const queue = [unique[0]!, ...unique];
  let first: AIError | undefined;
  let previous: string | undefined;
  for (const model of queue) {
    // El primero sale dos veces en la cola: la segunda solo vale si estaba saturado.
    if (model === previous && first?.kind !== 'busy' && first?.kind !== 'empty') continue;
    if (first) {
      const left = deadline - Date.now();
      if (left < RETRY_WAIT_MS * 2) break;
      const why = first.kind === 'busy' ? `${request(model).service} está saturado.` : 'No ha salido a la primera.';
      opts.onRetry?.(`${why} ${model === previous ? 'Lo intento otra vez…' : 'Pruebo con otro modelo…'}`);
      if (first.kind === 'busy') await pause(RETRY_WAIT_MS, opts.signal);
    }
    previous = model;
    try {
      const data = await postJson(request(model), Math.min(limits.attemptMs, deadline - Date.now()), opts.signal);
      return read(data);
    } catch (e) {
      if (!(e instanceof AIError)) throw e;
      first ??= e;
      if (e.kind === 'network' || (first === e && FINAL.has(e.kind))) throw e;
    }
  }
  throw first!;
}
