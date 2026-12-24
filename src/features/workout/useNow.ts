import { useEffect, useState } from 'react';

/** Hora actual, refrescada cada `ms`. Úsalo en un componente pequeño: se redibuja entero cada vez. */
export function useNow(ms: number): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}
