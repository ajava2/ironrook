import { useEffect, useState } from 'react';
import { today } from '../core/dates';
import type { ISODate } from '../core/types';

/**
 * Fecha de hoy que se actualiza sola. La app instalada puede quedarse abierta días: sin esto,
 * por la mañana "Hoy" seguía siendo ayer y la comida se apuntaba en el día equivocado.
 */
export function useToday(): ISODate {
  const [date, setDate] = useState(today);
  useEffect(() => {
    const check = () => setDate(today());
    const id = window.setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, []);
  return date;
}
