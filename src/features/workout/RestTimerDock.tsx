import { fmtClock } from '../../core/format';
import { useRestTimer } from '../../state/RestTimer';
import { IconX } from '../../ui/icons';
import './workout.css';

export function RestTimerDock() {
  const { endsAt, duration, remaining, finished, adjust, stop } = useRestTimer();
  if (!endsAt) return null;
  const progress = duration > 0 ? remaining / duration : 0;

  return (
    <div className={`rest-dock${finished ? ' done' : ''}`} role="timer" aria-live="off" aria-label="Descanso">
      <div className="rest-progress" style={{ transform: `scaleX(${finished ? 1 : progress})` }} />
      <div className="rest-main">
        <div>
          <div className="tiny muted">{finished ? 'Descanso terminado' : 'Descanso'}</div>
          <div className="rest-time num">{finished ? 'A por la siguiente' : fmtClock(remaining)}</div>
        </div>
        <div className="row">
          {!finished && (
            <>
              <button className="btn btn-sm" onClick={() => adjust(-15)}>
                −15 s
              </button>
              <button className="btn btn-sm" onClick={() => adjust(15)}>
                +15 s
              </button>
            </>
          )}
          <button className="icon-btn" onClick={stop} aria-label={finished ? 'Cerrar' : 'Saltar descanso'}>
            <IconX />
          </button>
        </div>
      </div>
    </div>
  );
}
