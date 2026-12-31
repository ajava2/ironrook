import { useState } from 'react';
import { fmtNum, parseDecimal } from '../../core/format';
import { useAppData } from '../../state/AppData';

/** Apuntar el peso de hoy. Sale en Hoy y en Progreso. */
export function WeightLog({ today, current, last }: { today: string; current: number | undefined; last?: number }) {
  const { repo, invalidate, toast } = useAppData();
  const [text, setText] = useState('');

  const save = async () => {
    const kg = parseDecimal(text);
    if (kg === undefined || kg < 30 || kg > 300) {
      toast('Escribe un peso entre 30 y 300 kg', 'error');
      return;
    }
    await repo.saveWeight(today, kg);
    setText('');
    invalidate();
    toast(`Peso de hoy: ${fmtNum(kg)} kg`, 'success');
  };

  return (
    <section className="card">
      <label className="field">
        {current === undefined ? '¿Cuánto pesas hoy?' : `Hoy: ${fmtNum(current)} kg. Escribe otro para corregirlo.`}
        <span className="row">
          <input
            className="input num"
            inputMode="decimal"
            placeholder={last === undefined || current !== undefined ? 'kg' : `Último: ${fmtNum(last)} kg`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void save()}
          />
          <button className="btn" onClick={() => void save()} disabled={!text.trim()}>
            Guardar
          </button>
        </span>
      </label>
    </section>
  );
}
