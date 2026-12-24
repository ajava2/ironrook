import { useEffect, useState } from 'react';
import { fmtNum, parseDecimal } from '../core/format';

interface Props {
  value: number;
  onChange: (n: number) => void;
  label: string;
  /** Sin decimales: repeticiones, segundos, rondas. */
  integer?: boolean;
  max?: number;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
}

const show = (n: number) => (n === 0 ? '' : fmtNum(n).replace(/\./g, ''));

/**
 * Campo numérico que guarda el texto tal como se escribe. Con `type="number"` controlado por React,
 * borrar dejaba un 0 fijo y "22,5" acababa siendo 225. Aquí el 0 se enseña como campo vacío y se
 * aceptan coma y punto.
 */
export function DecimalInput({ value, onChange, label, integer = false, max = 9999, className = '', placeholder = '0', disabled }: Props) {
  const [text, setText] = useState(() => show(value));

  // Si el valor cambia desde fuera (botones ±, copiar la serie anterior), manda el valor nuevo.
  useEffect(() => {
    setText((t) => ((parseDecimal(t) ?? 0) === value ? t : show(value)));
  }, [value]);

  return (
    <input
      className={`num ${className}`}
      type="text"
      inputMode={integer ? 'numeric' : 'decimal'}
      autoComplete="off"
      enterKeyHint="done"
      aria-label={label}
      placeholder={placeholder}
      disabled={disabled}
      value={text}
      onFocus={(e) => e.currentTarget.select()}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      onChange={(e) => {
        const t = integer ? e.target.value.replace(/\D/g, '') : e.target.value;
        if (t !== '' && !/^\d*[.,]?\d*$/.test(t)) return;
        const n = Math.min(max, parseDecimal(t) ?? 0);
        setText((parseDecimal(t) ?? 0) > max ? show(max) : t);
        onChange(n);
      }}
      onBlur={() => setText(show(value))}
    />
  );
}
