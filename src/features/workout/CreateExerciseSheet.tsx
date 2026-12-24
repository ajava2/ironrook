import { useState } from 'react';
import { CustomExerciseSchema } from '../../core/schemas';
import { uid } from '../../core/id';
import { KIND_LABEL } from '../../core/sets';
import type { Exercise, ExerciseKind, MuscleGroup } from '../../core/types';
import { GROUP_LABEL } from '../../data/catalog';
import { Sheet } from '../../ui/Sheet';

const MUSCLE_ORDER = (Object.keys(GROUP_LABEL) as MuscleGroup[]).filter((m) => m !== 'cardio');

const KIND_HINT: Record<ExerciseKind, string> = {
  strength: 'Apuntas peso y repeticiones.',
  rounds: 'Asaltos con descanso y reloj: saco, comba, circuitos…',
  time: 'Aguantar un tiempo: planchas, estiramientos…',
  cardio: 'Apuntas cuánto rato y, si quieres, los kilómetros.',
};

const EQUIPMENT: { value: Exercise['equipment']; label: string }[] = [
  { value: 'machine', label: 'Máquina' },
  { value: 'cable', label: 'Polea' },
  { value: 'dumbbell', label: 'Mancuernas' },
  { value: 'barbell', label: 'Barra' },
  { value: 'smith', label: 'Multipower' },
  { value: 'bodyweight', label: 'Peso corporal' },
  { value: 'other', label: 'Otro' },
];

interface Props {
  /** Nombre que ya había escrito el usuario en el buscador, para no hacerle teclearlo dos veces. */
  initialName?: string;
  initialKind?: ExerciseKind;
  onSave: (e: Exercise) => void;
  onClose: () => void;
}

export function CreateExerciseSheet({ initialName = '', initialKind = 'strength', onSave, onClose }: Props) {
  const [name, setName] = useState(initialName);
  const [kind, setKind] = useState<ExerciseKind>(initialKind);
  const [primary, setPrimary] = useState<MuscleGroup>('chest');
  const [secondary, setSecondary] = useState<MuscleGroup[]>([]);
  const [equipment, setEquipment] = useState<Exercise['equipment']>('machine');
  const [incrementText, setIncrementText] = useState('5');
  const [error, setError] = useState<string>();

  const toggleSecondary = (m: MuscleGroup) =>
    setSecondary((list) => (list.includes(m) ? list.filter((x) => x !== m) : list.length < 3 ? [...list, m] : list));

  const save = () => {
    const base = { id: uid('custom'), name: name.trim() };
    const candidate =
      kind === 'strength'
        ? {
            ...base,
            primary,
            secondary: secondary.filter((m) => m !== primary),
            equipment,
            increment: Number.parseFloat(incrementText.replace(',', '.')),
          }
        : {
            ...base,
            kind,
            primary: kind === 'cardio' ? ('cardio' as const) : ('full_body' as const),
            secondary: [],
            equipment: 'other' as const,
            increment: 1,
          };
    const parsed = CustomExerciseSchema.safeParse(
      candidate.secondary.length === 0 ? { ...candidate, secondary: undefined } : candidate,
    );
    if (!parsed.success) {
      setError(name.trim() ? 'Revisa el salto de peso: tiene que ser un número entre 0,25 y 50.' : 'Ponle un nombre al ejercicio.');
      return;
    }
    onSave(parsed.data as Exercise);
  };

  return (
    <Sheet title="Crear ejercicio" onClose={onClose} dirty={name.trim() !== initialName.trim()}>
      <div className="col">
        <label className="field">
          Nombre
          <input className="input" value={name} maxLength={60} placeholder="Ej: Press en máquina Hammer" onChange={(e) => setName(e.target.value)} />
        </label>

        <div className="field">
          Qué es
          <div className="row wrap">
            {(Object.keys(KIND_LABEL) as ExerciseKind[]).map((k) => (
              <button key={k} type="button" className="choice" aria-pressed={kind === k} onClick={() => setKind(k)}>
                {KIND_LABEL[k]}
              </button>
            ))}
          </div>
          <span className="hint">{KIND_HINT[kind]}</span>
        </div>

        {kind === 'strength' && (
          <>
            <label className="field">
              Músculo principal
              <select className="input" value={primary} onChange={(e) => setPrimary(e.target.value as MuscleGroup)}>
                {MUSCLE_ORDER.map((m) => (
                  <option key={m} value={m}>
                    {GROUP_LABEL[m]}
                  </option>
                ))}
              </select>
            </label>

            <div className="field">
              También trabaja (opcional, hasta 3)
              <div className="row wrap">
                {MUSCLE_ORDER.filter((m) => m !== primary).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className="choice"
                    aria-pressed={secondary.includes(m)}
                    onClick={() => toggleSecondary(m)}
                  >
                    {GROUP_LABEL[m]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid-2">
              <label className="field">
                Equipo
                <select className="input" value={equipment} onChange={(e) => setEquipment(e.target.value as Exercise['equipment'])}>
                  {EQUIPMENT.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Salto de peso (kg)
                <input className="input num" inputMode="decimal" value={incrementText} onChange={(e) => setIncrementText(e.target.value)} />
              </label>
            </div>
          </>
        )}

        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary btn-block" onClick={save}>
          Guardar ejercicio
        </button>
      </div>
    </Sheet>
  );
}
