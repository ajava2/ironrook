/** Formatos de texto en español que comparten todas las pantallas. */

/** Número con coma decimal y punto de millar: 1234.5 → "1.234,5". */
export function fmtNum(n: number, decimals = 2): string {
  const [int, dec] = String(Math.abs(Number(n.toFixed(decimals)))).split('.') as [string, string?];
  const grouped = int.replace(/\B(?=(\d{3})+$)/g, '.');
  const body = dec ? `${grouped},${dec}` : grouped;
  return n < 0 && body !== '0' ? `−${body}` : body;
}

/** Con signo delante, para variaciones: 0.3 → "+0,3". */
export function fmtSigned(n: number, decimals = 2): string {
  const body = fmtNum(n, decimals);
  return n > 0 && body !== '0' ? `+${body}` : body;
}

/**
 * Lee lo que se teclea en un campo decimal. Acepta coma o punto; devuelve undefined si aún no hay
 * un número (campo vacío o solo una coma).
 */
export function parseDecimal(text: string): number | undefined {
  const t = text.trim().replace(',', '.');
  if (!/^\d*\.?\d*$/.test(t) || !/\d/.test(t)) return undefined;
  return Number.parseFloat(t);
}

/** Segundos → "3:05" (o "1:02:03" a partir de una hora). */
export function fmtClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

export function plural(n: number, one: string, many: string): string {
  return `${fmtNum(n)} ${n === 1 ? one : many}`;
}

/** Texto sin tildes ni mayúsculas, para que buscar "jalon" encuentre "Jalón". */
export function searchKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
