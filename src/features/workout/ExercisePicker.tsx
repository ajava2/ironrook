import { useMemo, useState } from 'react';
import { searchKey } from '../../core/format';
import { KIND_LABEL, kindOf } from '../../core/sets';
import type { Exercise, ExerciseKind } from '../../core/types';
import { EXERCISE_MAP, EXERCISES, GROUP_LABEL } from '../../data/catalog';
import { IconPlus, IconSearch } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { EmptyState } from '../../ui/States';
import { CreateExerciseSheet } from './CreateExerciseSheet';

interface Props {
  title: string;
  /** Ids a mostrar. Si no se pasa, se muestran todos los del catálogo. */
  options?: string[];
  onPick: (id: string) => void;
  onClose: () => void;
  /** Si se pasa, aparece el botón "Crear ejercicio". Debe guardar el ejercicio y resolver al terminar. */
  onCreate?: (e: Exercise) => Promise<void>;
}

/** Cada palabra buscada tiene que aparecer en el nombre, el músculo, la clase o las etiquetas, con o sin tildes. */
export function filterExercises(list: readonly Exercise[], query: string): Exercise[] {
  const words = searchKey(query).split(/\s+/).filter(Boolean);
  return list
    .filter((e) => {
      const text = searchKey(`${e.name} ${GROUP_LABEL[e.primary]} ${KIND_LABEL[kindOf(e)]} ${e.tags ?? ''}`);
      return words.every((w) => text.includes(w));
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export function ExercisePicker({ title, options, onPick, onClose, onCreate }: Props) {
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const all = useMemo(
    () => (options ? options.map((id) => EXERCISE_MAP.get(id)).filter((e) => e !== undefined) : [...EXERCISES]),
    [options],
  );
  const [kind, setKind] = useState<ExerciseKind>();
  const shown = useMemo(() => filterExercises(kind ? all.filter((e) => kindOf(e) === kind) : all, query), [all, kind, query]);
  const typed = query.trim();

  return (
    <Sheet title={title} onClose={onClose}>
      <div className="col">
        {all.length > 6 && (
          <input
            className="input"
            type="search"
            placeholder="Buscar ejercicio o músculo"
            aria-label="Buscar ejercicio o músculo"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        )}
        {all.length > 6 && (
          <div className="choice-strip" role="group" aria-label="Clase de ejercicio">
            {(Object.keys(KIND_LABEL) as ExerciseKind[]).map((k) => (
              <button key={k} type="button" className="choice" aria-pressed={kind === k} onClick={() => setKind(kind === k ? undefined : k)}>
                {KIND_LABEL[k]}
              </button>
            ))}
          </div>
        )}
        {onCreate && (
          <button className="btn btn-block" onClick={() => setCreating(true)}>
            <IconPlus size={18} /> Crear ejercicio{typed ? ` "${typed}"` : ''}
          </button>
        )}
        {shown.length === 0 ? (
          <EmptyState
            icon={IconSearch}
            title="No está en la lista"
            text={onCreate ? 'Créalo con el botón de arriba y quedará guardado para siempre.' : 'Prueba con otra palabra.'}
          />
        ) : (
          <div className="list">
            {shown.map((e) => (
              <button key={e.id} className="list-row" onClick={() => onPick(e.id)}>
                <span className="grow">
                  <span className="title">{e.name}</span>
                  <br />
                  <span className="small faint">
                    {kindOf(e) === 'strength' ? GROUP_LABEL[e.primary] : `${KIND_LABEL[kindOf(e)]} · ${GROUP_LABEL[e.primary]}`}
                  </span>
                </span>
                <span className="chevron">
                  <IconPlus size={20} />
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      {creating && onCreate && (
        <CreateExerciseSheet
          initialName={typed}
          initialKind={kind}
          onClose={() => setCreating(false)}
          onSave={async (e) => {
            await onCreate(e);
            setCreating(false);
            onPick(e.id);
          }}
        />
      )}
    </Sheet>
  );
}
