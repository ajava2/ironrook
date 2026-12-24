import { DecimalInput } from './DecimalInput';

interface Props {
  /** Segundos. */
  value: number;
  onChange: (sec: number) => void;
  label: string;
  max?: number;
  disabled?: boolean;
}

/** Minutos y segundos en dos casillas: "3 : 00" no se puede confundir con 3 segundos ni con 300. */
export function DurationInput({ value, onChange, label, max = 36_000, disabled }: Props) {
  const min = Math.floor(value / 60);
  const sec = Math.round(value % 60);
  const set = (m: number, s: number) => onChange(Math.min(max, m * 60 + s));
  return (
    <span className="duration" role="group" aria-label={label}>
      <DecimalInput integer label={`${label}, minutos`} value={min} max={600} disabled={disabled} onChange={(m) => set(m, sec)} />
      <span aria-hidden="true">:</span>
      <DecimalInput integer label={`${label}, segundos`} value={sec} max={59} placeholder="00" disabled={disabled} onChange={(s) => set(min, s)} />
    </span>
  );
}
