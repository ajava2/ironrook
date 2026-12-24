import { useState } from 'react';
import { MAIN_DEFAULT_NAME, MAIN_ID, NAME_MAX, type Person } from '../../data/people';
import { useAppData } from '../../state/AppData';
import { ActionSheet } from '../../ui/ActionSheet';
import { useConfirm } from '../../ui/Confirm';
import { IconCheck, IconEdit, IconMore, IconPlus, IconTrash, IconUser } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import './people.css';

export function Avatar({ person }: { person: Person }) {
  const unnamed = person.id === MAIN_ID && person.name === MAIN_DEFAULT_NAME;
  return (
    <span className="avatar" aria-hidden="true">
      {unnamed ? <IconUser size={18} /> : [...person.name][0]!.toLocaleUpperCase('es')}
    </span>
  );
}

export function PeopleSheet({ onClose }: { onClose: () => void }) {
  const { people, person, switchPerson, addPerson, renamePerson, removePerson, toast } = useAppData();
  const confirm = useConfirm();
  const [form, setForm] = useState<{ kind: 'add' } | { kind: 'rename'; person: Person } | null>(null);
  const [menu, setMenu] = useState<Person | null>(null);

  const choose = (p: Person) => {
    onClose();
    if (p.id !== person.id) switchPerson(p);
  };

  const submit = async (name: string) => {
    if (form?.kind === 'rename') {
      await renamePerson(form.person.id, name);
      setForm(null);
      return;
    }
    const added = await addPerson(name);
    onClose();
    switchPerson(added);
    window.location.hash = 'settings';
    toast(`Hola, ${added.name}. Aquí puedes poner tus objetivos.`, 'success');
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
        <button className="btn btn-block" onClick={() => setForm({ kind: 'add' })}>
          <IconPlus size={18} /> Añadir a alguien
        </button>
        <p className="small muted">
          Cada persona tiene sus rutinas, entrenos, comidas y objetivos. No hay contraseña: cualquiera que use este dispositivo puede cambiar.
        </p>
      </div>

      {menu && (
        <ActionSheet
          title={menu.name}
          onClose={() => setMenu(null)}
          actions={[
            { label: 'Cambiar el nombre', icon: IconEdit, run: () => setForm({ kind: 'rename', person: menu }) },
            { label: 'Quitar de este dispositivo', icon: IconTrash, danger: true, disabled: menu.id === MAIN_ID, run: () => void remove(menu) },
          ]}
        />
      )}
      {form && (
        <NameSheet
          title={form.kind === 'add' ? 'Añadir a alguien' : 'Cambiar el nombre'}
          initial={form.kind === 'rename' && form.person.name !== MAIN_DEFAULT_NAME ? form.person.name : ''}
          action={form.kind === 'add' ? 'Añadir' : 'Guardar'}
          onSubmit={submit}
          onClose={() => setForm(null)}
        />
      )}
    </Sheet>
  );
}

interface NameSheetProps {
  title: string;
  initial: string;
  action: string;
  onSubmit: (name: string) => Promise<void>;
  onClose: () => void;
}

function NameSheet({ title, initial, action, onSubmit, onClose }: NameSheetProps) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState<string>();
  return (
    <Sheet title={title} onClose={onClose}>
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
          {action}
        </button>
      </form>
    </Sheet>
  );
}
