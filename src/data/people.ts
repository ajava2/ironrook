import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { uid } from '../core/id';
import { DB_NAME } from './db';

/** Alguien que usa la app en este dispositivo. Sus datos viven en su propia base (`dbNameOf`). */
export interface Person {
  id: string;
  name: string;
  createdAt: number;
}

interface PeopleDB extends DBSchema {
  people: { key: string; value: Person };
}

/**
 * La primera persona usa la base de siempre (`fit-ai-tracker`): quien ya tenía la app conserva sus
 * datos sin copiarlos ni migrarlos. No se puede quitar, solo vaciar desde Ajustes.
 */
export const MAIN_ID = 'main';
export const MAIN_DEFAULT_NAME = 'Yo';
export const NAME_MAX = 30;

const ACTIVE_KEY = 'fit.person';

export function dbNameOf(id: string): string {
  return id === MAIN_ID ? DB_NAME : `${DB_NAME}--${id}`;
}

export class PeopleStore {
  private constructor(private readonly db: IDBPDatabase<PeopleDB>) {}

  static async open(name = 'ironrook-people'): Promise<PeopleStore> {
    const db = await openDB<PeopleDB>(name, 1, {
      upgrade(d) {
        d.createObjectStore('people', { keyPath: 'id' });
      },
    });
    const store = new PeopleStore(db);
    if (!(await db.get('people', MAIN_ID))) await db.put('people', { id: MAIN_ID, name: MAIN_DEFAULT_NAME, createdAt: 0 });
    return store;
  }

  async all(): Promise<Person[]> {
    return (await this.db.getAll('people')).sort((a, b) => a.createdAt - b.createdAt);
  }

  async add(name: string): Promise<Person> {
    const person: Person = { id: uid('p'), name: await this.checkName(name), createdAt: Date.now() };
    await this.db.put('people', person);
    return person;
  }

  async rename(id: string, name: string): Promise<void> {
    const person = await this.db.get('people', id);
    if (person) await this.db.put('people', { ...person, name: await this.checkName(name, id) });
  }

  /**
   * Quita a la persona y su base entera. Si otra pestaña la tiene abierta, el navegador la borra en
   * cuanto se cierre: no esperamos a eso.
   */
  async remove(id: string): Promise<void> {
    if (id === MAIN_ID) throw new Error('La primera persona no se puede quitar');
    await this.db.delete('people', id);
    await new Promise<void>((resolve, reject) => {
      deleteDB(dbNameOf(id), { blocked: () => resolve() }).then(resolve, reject);
    });
  }

  close(): void {
    this.db.close();
  }

  /** Dos personas con el mismo nombre serían indistinguibles al elegir. */
  private async checkName(raw: string, exceptId?: string): Promise<string> {
    const name = raw.trim().slice(0, NAME_MAX);
    if (!name) throw new Error('Escribe un nombre');
    const key = name.toLocaleLowerCase('es');
    if ((await this.all()).some((p) => p.id !== exceptId && p.name.toLocaleLowerCase('es') === key)) {
      throw new Error('Ya hay alguien con ese nombre');
    }
    return name;
  }
}

/** Quién estaba usando la app la última vez. Si ya no existe, la primera persona. */
export function loadActivePerson(people: readonly Person[]): Person {
  let id: string | null = null;
  try {
    id = localStorage.getItem(ACTIVE_KEY);
  } catch {
    /* sin localStorage se abre siempre la primera persona */
  }
  return people.find((p) => p.id === id) ?? people.find((p) => p.id === MAIN_ID)!;
}

export function saveActivePerson(id: string): void {
  try {
    localStorage.setItem(ACTIVE_KEY, id);
  } catch {
    /* noop */
  }
}
