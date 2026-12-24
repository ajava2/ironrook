import { fmtNum } from '../core/format';

interface MacroBarProps {
  label: string;
  value: number;
  target: number;
  unit?: string;
  color: string;
}

export function MacroBar({ label, value, target, unit = 'g', color }: MacroBarProps) {
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0;
  return (
    <div className="macro-bar">
      <div className="spread small">
        <span className="muted">{label}</span>
        <span className="num strong">
          {fmtNum(value, 0)}{' '}
          <span className="faint" style={{ fontWeight: 400 }}>
            / {fmtNum(target, 0)} {unit}
          </span>
        </span>
      </div>
      <div
        className="track"
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.round(value)}
        aria-valuemin={0}
        aria-valuemax={Math.round(target)}
      >
        <div className="fill" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}
