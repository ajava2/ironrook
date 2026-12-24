import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { fmtClock } from '../../core/format';
import type { IntervalState } from '../../core/intervals';
import { IconCheck, IconDown, IconPause, IconPlay, IconSkip, IconX } from '../../ui/icons';
import './timer.css';

interface Props {
  name: string;
  /** "Asalto" o "Serie". */
  unit: string;
  /** undefined = se acaba de terminar. */
  state: IntervalState | undefined;
  /** Series hechas antes de poner el reloj. */
  from: number;
  total: number;
  paused: boolean;
  onPause: () => void;
  onSkip: () => void;
  onStop: () => void;
  /** Vuelve al entreno; el reloj sigue. */
  onMinimize: () => void;
}

/** Reloj a pantalla completa, para leerlo desde el otro lado del saco. */
export function RoundTimer({ name, unit, state, from, total, paused, onPause, onSkip, onStop, onMinimize }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      previous?.focus?.({ preventScroll: true });
    };
  }, []);

  const phase = state?.phase ?? 'done';
  const current = state ? from + state.round + 1 : total;
  const label =
    phase === 'done' ? '¡Hecho!' : phase === 'prep' ? 'Prepárate' : phase === 'rest' ? 'Descansa' : `${unit} ${current} de ${total}`;
  const next =
    phase === 'done'
      ? ''
      : phase !== 'work'
        ? `Luego: ${unit.toLowerCase()} ${current} de ${total}`
        : current === total
          ? `Es ${unit === 'Asalto' ? 'el último' : 'la última'}`
          : 'Luego: descanso';

  return createPortal(
    <div
      ref={panel}
      className={`round-timer ${phase}${paused ? ' paused' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Reloj de ${name}`}
      tabIndex={-1}
      onKeyDown={(e) => e.key === 'Escape' && onMinimize()}
    >
      <header>
        <button className="icon-btn" onClick={onMinimize} aria-label="Volver al entreno">
          <IconDown />
        </button>
        <span className="title">{name}</span>
      </header>

      <div className="face">
        <div className="phase" role="status">
          {paused ? 'En pausa' : label}
        </div>
        {phase === 'done' ? (
          <div className="big-check">
            <IconCheck size={96} />
          </div>
        ) : (
          <div className="clock num" role="timer">
            {fmtClock(Math.ceil(state!.remaining))}
          </div>
        )}
        <div className="next">{next}</div>
        <div className="dots" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={!state || i < from + state.completed ? 'done' : i === current - 1 && phase === 'work' ? 'now' : undefined}
            />
          ))}
        </div>
      </div>

      <footer>
        {phase === 'done' ? (
          <button className="btn btn-primary btn-block" onClick={onMinimize}>
            Seguir con el entreno
          </button>
        ) : (
          <>
            <button className="round-btn" onClick={onStop}>
              <span>
                <IconX />
              </span>
              Parar
            </button>
            <button className="round-btn main" onClick={onPause}>
              <span>{paused ? <IconPlay size={32} /> : <IconPause size={32} />}</span>
              {paused ? 'Seguir' : 'Pausa'}
            </button>
            <button className="round-btn" onClick={onSkip}>
              <span>
                <IconSkip />
              </span>
              Saltar
            </button>
          </>
        )}
      </footer>
    </div>,
    document.body,
  );
}
