import { useEffect } from 'react';

/** Mantiene la pantalla encendida mientras `on`. El navegador lo suelta al ocultar la app: hay que volver a pedirlo. */
export function useWakeLock(on: boolean): void {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let alive = true;
    const request = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(
        (l) => {
          if (alive) lock = l;
          else void l.release();
        },
        () => {
          /* sin batería o sin permiso: el reloj sigue funcionando igual */
        },
      );
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', request);
      void lock?.release();
    };
  }, [on]);
}
