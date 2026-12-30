import { useState } from 'react';
import { MAIN_DEFAULT_NAME, MAIN_ID, NAME_MAX, type Person } from '../../data/people';
import { useAppData } from '../../state/AppData';
import { ActionSheet } from '../../ui/ActionSheet';
import { useConfirm } from '../../ui/Confirm';
import { IconCheck, IconEdit, IconMore, IconTrash, IconUser } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import './people.css';

function Avatar({ person }: { person: Person }) {
  const unnamed = person.id === MAIN_ID && person.name === MAIN_DEFAULT_NAME;
  return (
    <span className="avatar" aria-hidden="true">
      {unnamed ? <IconUser size={18} /> : [...person.name][0]!.toLocaleUpperCase('es')}
    </span>
  );
}

/** Solo para quien ya tenía a varias personas de una versión anterior: aquí se cambia entre ellas o se quitan. */
export function PeopleSheet({ onClose }: { onClose: () => void }) {
  const { people, person, switchPerson, renamePerson, removePerson, toast } = useAppData();
  const confirm = useConfirm();
  const [renaming, setRenaming] = useState<Person | null>(null);
  const [menu, setMenu] = useState<Person | null>(null);

  const choose = (p: Person) => {
    onClose();
    if (p.id !== person.id) switchPerson(p);
  };

  const remove = async (p: Person) => {
    const ok = await confirm({
      title: `¿Quitar a ${p.name}?`,
      text: 'Se borran sus entrenos, rutinas, comidas y peso. No se puede deshacer: si los quiere conservar, descarga antes su copia en Ajustes.',
      confirmLabel: 'Quitar',
      danger: true,
    });
    if (!ok) return;
    const main = people.find((x) => x.id === MAIN_ID)!;
    if (p.id === person.id) {
      onClose();
      switchPerson(main);
    }
    await removePerson(p.id);
    toast(`${p.name} ya no está en este dispositivo`);
  };

  return (
    <Sheet title="¿Quién entrena?" onClose={onClose}>
      <div className="col">
        <div className="list">
          {people.map((p) => (
            <div key={p.id} className="person-row">
              <button className="list-row" aria-current={p.id === person.id || undefined} onClick={() => choose(p)}>
                <Avatar person={p} />
                <span className="title grow">{p.name}</span>
                {p.id === person.id && (
                  <span className="on">
                    <IconCheck size={20} />
                  </span>
                )}
              </button>
              <button className="icon-btn" aria-label={`Opciones de ${p.name}`} onClick={() => setMenu(p)}>
                <IconMore />
              </button>
            </div>
          ))}
        </div>
        <p className="small muted">
          Cada persona tiene sus rutinas, entrenos, comidas y objetivos. No hay contraseña: cualquiera que use este dispositivo puede cambiar.
        </p>
      </div>

      {menu && (
        <ActionSheet
          title={menu.name}
          onClose={() => setMenu(null)}
          actions={[
            { label: 'Cambiar el nombre', icon: IconEdit, run: () => setRenaming(menu) },
            { label: 'Quitar de este dispositivo', icon: IconTrash, danger: true, disabled: menu.id === MAIN_ID, run: () => void remove(menu) },
          ]}
        />
      )}
      {renaming && (
        <NameSheet
          initial={renaming.name === MAIN_DEFAULT_NAME ? '' : renaming.name}
          onSubmit={async (name) => {
            await renamePerson(renaming.id, name);
            setRenaming(null);
          }}
          onClose={() => setRenaming(null)}
        />
      )}
    </Sheet>
  );
}

interface NameSheetProps {
  initial: string;
  onSubmit: (name: string) => Promise<void>;
  onClose: () => void;
}

function NameSheet({ initial, onSubmit, onClose }: NameSheetProps) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState<string>();
  return (
    <Sheet title="Cambiar el nombre" onClose={onClose}>
      <form
        className="col"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(name).catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)));
        }}
      >
        <label className="field">
          Nombre
          <input
            className="input"
            autoFocus
            maxLength={NAME_MAX}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(undefined);
            }}
          />
        </label>
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary btn-block" type="submit" disabled={!name.trim()}>
          Guardar
        </button>
      </form>
    </Sheet>
  );
}
