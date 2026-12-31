import { useEffect, useRef } from 'react';

/*
 * El botón atrás del móvil cierra lo que está abierto encima (hoja o diálogo) en vez de salir de la pantalla. Mientras hay algo
 * abierto se guarda una sola entrada de más en el historial: «atrás» la gasta y aquí se cierra la capa de arriba.
 */
const layers: { close: () => void }[] = [];
let hashAtOpen = '';
/** Hemos pedido nosotros volver atrás: ese aviso no es del usuario. */
let releasing = false;

const holding = () => (window.history.state as { layer?: boolean } | null)?.layer === true;

function hold() {
  if (layers.length === 0 || holding()) return;
  hashAtOpen = window.location.hash;
  window.history.pushState({ layer: true }, '');
}

function release() {
  // Con retraso: al pasar de una hoja a otra se cierra una y se abre la siguiente en el mismo paso.
  window.setTimeout(() => {
    if (layers.length > 0 || !holding()) return;
    releasing = true;
    window.history.back();
  }, 0);
}

function onPopState() {
  if (releasing) {
    releasing = false;
    hold();
    return;
  }
  if (layers.length === 0) {
    // Entrada que se quedó al ir a otra pantalla desde una hoja: se salta.
    if (holding()) window.history.back();
    return;
  }
  // Ir a otra pantalla desde una hoja también avisa, pero cambia la dirección.
  if (window.location.hash !== hashAtOpen) return;
  layers.at(-1)!.close();
  // Si sigue abierta (hay otra debajo, o pregunta antes de cerrar), el siguiente «atrás» tiene que funcionar igual.
  window.setTimeout(hold, 0);
}

if (typeof window !== 'undefined') window.addEventListener('popstate', onPopState);

export function useBackToClose(close: () => void): void {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    const layer = { close: () => latest.current() };
    layers.push(layer);
    hold();
    return () => {
      layers.splice(layers.indexOf(layer), 1);
      if (layers.length === 0) release();
    };
  }, []);
}
