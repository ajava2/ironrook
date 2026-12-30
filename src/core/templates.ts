import { CustomExerciseSchema, TemplateSchema } from './schemas';
import type { Exercise, WorkoutTemplate } from './types';

export const DAY_NAMES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

/** Días de la semana de una rutina, ordenados. Las antiguas solo podían tener uno. */
export function daysOf(t: Pick<WorkoutTemplate, 'weekday' | 'weekdays'>): number[] {
  const days = t.weekdays ?? (t.weekday === undefined ? [] : [t.weekday]);
  return [...new Set(days)].sort((a, b) => a - b);
}

/** Los dos campos que se guardan. `weekday` se mantiene para quien reciba la rutina con una versión anterior. */
export function dayFields(days: readonly number[]): Pick<WorkoutTemplate, 'weekday' | 'weekdays'> {
  const sorted = daysOf({ weekdays: [...days] });
  return sorted.length > 0 ? { weekday: sorted[0], weekdays: sorted } : { weekday: undefined, weekdays: undefined };
}

/** "Lunes", "Lun, mié y vie" o "Todos los días". */
export function describeDays(days: readonly number[]): string {
  if (days.length === 0) return '';
  if (days.length === 7) return 'Todos los días';
  if (days.length === 1) return DAY_NAMES[days[0]!]!;
  const short = days.map((d, i) => (i === 0 ? DAY_NAMES[d]!.slice(0, 3) : DAY_NAMES[d]!.slice(0, 3).toLowerCase()));
  return `${short.slice(0, -1).join(', ')} y ${short.at(-1)}`;
}

const PREFIX = 'FITAI1:';

/** Devuelve una copia de la lista con el elemento `from` movido a la posición `to`. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || from >= list.length || to < 0 || to >= list.length) return [...list];
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item as T);
  return copy;
}

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromBase64(b64: string): string {
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Nombre de la copia: "X (copia)", "X (copia 2)"… sin repetir ninguno ni pasar de 60 letras. */
export function copyName(name: string, existing: readonly string[]): string {
  const base = name.replace(/ \(copia(?: \d+)?\)$/, '');
  for (let n = 1; ; n++) {
    const suffix = n === 1 ? ' (copia)' : ` (copia ${n})`;
    const candidate = base.slice(0, 60 - suffix.length) + suffix;
    if (!existing.includes(candidate)) return candidate;
  }
}

/** Copia independiente, colocada justo detrás de la original. */
export function duplicateTemplate(t: WorkoutTemplate, newId: string, existing: readonly string[]): WorkoutTemplate {
  return { ...structuredClone(t), id: newId, name: copyName(t.name, existing), updatedAt: Date.now() };
}

/**
 * Convierte una rutina en un texto corto que se puede pegar por WhatsApp. Lleva dentro los ejercicios
 * propios que use (`custom`), para que quien la reciba no se quede sin ellos.
 */
export function encodeTemplate(t: WorkoutTemplate, custom: readonly Exercise[] = []): string {
  const used = custom.filter((c) => t.exercises.some((e) => e.exerciseId === c.id));
  const payload = {
    name: t.name,
    weekday: t.weekday,
    weekdays: t.weekdays,
    exercises: t.exercises,
    ...(used.length > 0 && { custom: used }),
  };
  return PREFIX + toBase64(JSON.stringify(payload));
}

export type DecodeResult = { ok: true; template: WorkoutTemplate; custom: Exercise[]; unknown: string[] } | { ok: false; error: string };

/**
 * Lee el texto de una rutina compartida. Genera un id nuevo (para no pisar nada)
 * y avisa de los ejercicios que no existen en este móvil (`knownIds`). `custom` son los ejercicios
 * propios que trae el código y que hay que guardar antes que la rutina.
 */
export function decodeTemplate(text: string, newId: string, knownIds: ReadonlySet<string>): DecodeResult {
  const clean = text.trim().replace(/\s+/g, '');
  const start = clean.indexOf(PREFIX);
  if (start < 0) return { ok: false, error: 'Ese texto no es un código de rutina de IronRook.' };
  let json: unknown;
  try {
    json = JSON.parse(fromBase64(clean.slice(start + PREFIX.length)));
  } catch {
    return { ok: false, error: 'El código está incompleto o dañado. Cópialo entero otra vez.' };
  }
  const parsed = TemplateSchema.safeParse({ ...(json as object), id: newId });
  if (!parsed.success) return { ok: false, error: 'La rutina tiene datos no válidos.' };
  const t = parsed.data as WorkoutTemplate;
  if (t.exercises.some((e) => e.repMin > e.repMax)) return { ok: false, error: 'La rutina tiene rangos de repeticiones no válidos.' };
  const missing = [...new Set(t.exercises.map((e) => e.exerciseId).filter((id) => !knownIds.has(id)))];
  const sent = (json as { custom?: unknown }).custom;
  const custom = (Array.isArray(sent) ? sent : [])
    .map((c) => CustomExerciseSchema.safeParse(c).data as Exercise | undefined)
    .filter((c) => c !== undefined && missing.includes(c.id)) as Exercise[];
  const unknown = missing.filter((id) => !custom.some((c) => c.id === id));
  return { ok: true, template: { ...t, updatedAt: Date.now() }, custom, unknown };
}
