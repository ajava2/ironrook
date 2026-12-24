import type { CSSProperties } from 'react';
import type { Macros } from '../../core/types';

const dot = (name: string) => ({ '--dot': `var(--${name})` }) as CSSProperties;

export function MacroInline({ m }: { m: Macros }) {
  return (
    <div className="macro-inline num">
      <span style={dot('protein')} title="Proteína">
        P {Math.round(m.protein)} g
      </span>
      <span style={dot('carbs')} title="Hidratos">
        H {Math.round(m.carbs)} g
      </span>
      <span style={dot('fat')} title="Grasa">
        G {Math.round(m.fat)} g
      </span>
    </div>
  );
}
