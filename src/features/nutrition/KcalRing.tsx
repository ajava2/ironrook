import { fmtNum } from '../../core/format';

const R = 61;
const LENGTH = 2 * Math.PI * R;

/** Lo que queda del día. Si te pasas, lo dice con palabras en vez de con un 0 o un número negativo. */
export function KcalRing({ consumed, target }: { consumed: number; target: number }) {
  const left = Math.round(target - consumed);
  const pct = target > 0 ? Math.min(1, consumed / target) : 0;
  return (
    <div className="kcal-ring">
      <svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label={`${fmtNum(consumed, 0)} de ${fmtNum(target, 0)} kcal`}>
        <circle cx="66" cy="66" r={R} />
        {pct > 0 && (
          <circle
            className={`value${left < 0 ? ' over' : ''}`}
            cx="66"
            cy="66"
            r={R}
            strokeDasharray={LENGTH}
            strokeDashoffset={LENGTH * (1 - pct)}
          />
        )}
      </svg>
      <div className="text">
        <strong className="num">{fmtNum(Math.abs(left), 0)}</strong>
        <span className="tiny muted">{left < 0 ? 'kcal de más' : 'kcal quedan'}</span>
      </div>
    </div>
  );
}
