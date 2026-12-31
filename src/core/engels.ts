import { sessionStats } from './session';
import { kindOf } from './sets';
import type { ExerciseKind, ISODate, Workout } from './types';
import type { Catalog } from './volume';

export type EngelsKind = 'pesas' | 'asaltos' | 'tiempo' | 'cardio' | 'mixto';

/** Todo lo que sale hacia Engels. Si se añade un campo aquí, hay que decirlo también en Ajustes. */
export interface EngelsSummary {
  fecha: ISODate;
  tipo: EngelsKind;
  series: number;
  duracionMin: number;
}

const KIND: Record<ExerciseKind, EngelsKind> = { strength: 'pesas', rounds: 'asaltos', time: 'tiempo', cardio: 'cardio' };

/** Se construye campo a campo, sin copiar el entreno: así no se cuela nada que no esté en la lista. */
export function engelsSummary(w: Workout, catalog: Catalog): EngelsSummary {
  const kinds = new Set(w.exercises.map((ex) => KIND[kindOf(catalog.get(ex.exerciseId), ex.sets)]));
  const { sets, minutes } = sessionStats(w);
  return { fecha: w.date, tipo: kinds.size === 1 ? [...kinds][0]! : 'mixto', series: sets, duracionMin: minutes };
}

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/** Qué falla en la configuración, o `undefined` si vale. `pageIsHttps`: el navegador bloquea http desde una web https. */
export function engelsConfigError(url: string, token: string, pageIsHttps: boolean): string | undefined {
  if (!url.trim()) return 'Falta la dirección de Engels';
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return 'La dirección no es válida. Tiene que ser completa, con https:// delante.';
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return 'La dirección tiene que empezar por https://';
  if (parsed.username || parsed.password) return 'Quita el usuario y la contraseña de la dirección: para eso está el token.';
  if (parsed.protocol === 'http:' && pageIsHttps && !LOCAL_HOSTS.includes(parsed.hostname)) {
    return 'La dirección tiene que empezar por https://. El navegador bloquea las que van por http.';
  }
  if (!token.trim()) return 'Falta el token';
  // Una cabecera HTTP no admite espacios, tildes ni saltos de línea.
  if (!/^[\x21-\x7e]+$/.test(token.trim())) return 'El token tiene espacios o caracteres raros. Vuelve a copiarlo.';
  return undefined;
}
