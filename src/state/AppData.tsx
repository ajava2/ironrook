import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Profile } from '../core/types';
import { openFitDb } from '../data/db';
import { DEFAULT_PROFILE } from '../data/defaults';
import { dbNameOf, loadActivePerson, PeopleStore, saveActivePerson, type Person } from '../data/people';
import { Repository } from '../data/repository';
import { setCustomExercises } from '../data/catalog';
import { ConfirmProvider } from '../ui/Confirm';
import { EmptyState } from '../ui/States';
import { IconAlert, IconCheck, IconInfo, IconTrophy } from '../ui/icons';

export type ToastKind = 'info' | 'success' | 'warn' | 'error' | 'record';

export interface ToastAction {
  label: string;
  run: () => void;
}

const TOAST_ICON = { info: IconInfo, success: IconCheck, warn: IconAlert, error: IconAlert, record: IconTrophy };

interface Toast {
  id: number;
  text: string;
  kind: ToastKind;
  action?: ToastAction;
}

interface AppDataValue {
  /** Datos de la persona activa. */
  repo: Repository;
  person: Person;
  people: Person[];
  /** Cambia de persona: abre su base y vuelve a montar todas las pantallas. */
  switchPerson: (p: Person) => void;
  addPerson: (name: string) => Promise<Person>;
  renamePerson: (id: string, name: string) => Promise<void>;
  removePerson: (id: string) => Promise<void>;
  profile: Profile;
  /** Contador que sube tras cada escritura: los hooks de lectura lo usan como dependencia. */
  version: number;
  invalidate: () => void;
  setProfile: (p: Profile) => Promise<void>;
  /** Vuelve a leer perfil y ejercicios propios: tras importar una copia o borrar los datos. */
  reload: () => Promise<void>;
  toast: (text: string, kind?: ToastKind, action?: ToastAction) => void;
}

const AppDataContext = createContext<AppDataValue | null>(null);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<PeopleStore>();
  const [people, setPeople] = useState<Person[]>([]);
  const [personId, setPersonId] = useState<string>();
  /** Base abierta y de quién es: nunca se enseña la de una persona con el nombre de otra. */
  const [open, setOpen] = useState<{ repo: Repository; personId: string }>();
  const [profile, setProfileState] = useState<Profile>(DEFAULT_PROFILE);
  const [version, setVersion] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [error, setError] = useState<string>();
  const toastId = useRef(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await PeopleStore.open();
        const list = await s.all();
        if (cancelled) return s.close();
        setStore(s);
        setPeople(list);
        setPersonId(loadActivePerson(list).id);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!personId) return;
    let cancelled = false;
    let mine: Repository | undefined;
    (async () => {
      try {
        mine = new Repository(await openFitDb(dbNameOf(personId)));
        await mine.seedIfEmpty(undefined, { demo: false });
        const [custom, p] = await Promise.all([mine.allCustomExercises(), mine.getProfile()]);
        if (cancelled) return mine.close();
        setCustomExercises(custom);
        setProfileState(p);
        setOpen({ repo: mine, personId });
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      cancelled = true;
      // IndexedDB termina las escrituras pendientes antes de cerrar.
      mine?.close();
    };
  }, [personId]);

  const person = people.find((p) => p.id === personId);
  const repo = open && open.personId === personId ? open.repo : undefined;

  const invalidate = useCallback(() => setVersion((v) => v + 1), []);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const toast = useCallback(
    (text: string, kind: ToastKind = 'info', action?: ToastAction) => {
      const id = ++toastId.current;
      setToasts((t) => [...t.slice(-1), { id, text, kind, action }]);
      window.setTimeout(() => dismiss(id), action ? 6000 : 3200);
    },
    [dismiss],
  );

  const reload = useCallback(async () => {
    if (!repo) return;
    setCustomExercises(await repo.allCustomExercises());
    setProfileState(await repo.getProfile());
    invalidate();
  }, [repo, invalidate]);

  const setProfile = useCallback(
    async (p: Profile) => {
      if (!repo) return;
      setProfileState(await repo.saveProfile(p));
      invalidate();
    },
    [repo, invalidate],
  );

  const switchPerson = useCallback((p: Person) => {
    saveActivePerson(p.id);
    // Un «Deshacer» pendiente es de la persona anterior.
    setToasts([]);
    setPersonId(p.id);
  }, []);

  const peopleActions = useMemo(() => {
    const need = () => {
      if (!store) throw new Error('Todavía se está abriendo la app');
      return store;
    };
    return {
      addPerson: async (name: string) => {
        const p = await need().add(name);
        setPeople(await need().all());
        return p;
      },
      renamePerson: async (id: string, name: string) => {
        await need().rename(id, name);
        setPeople(await need().all());
      },
      removePerson: async (id: string) => {
        await need().remove(id);
        setPeople(await need().all());
      },
    };
  }, [store]);

  const value = useMemo(
    () =>
      repo && person
        ? { repo, person, people, switchPerson, ...peopleActions, profile, version, invalidate, setProfile, reload, toast }
        : null,
    [repo, person, people, switchPerson, peopleActions, profile, version, invalidate, setProfile, reload, toast],
  );

  if (error) {
    return (
      <div className="app app-loading">
        <EmptyState
          icon={IconAlert}
          title="No se pueden abrir tus datos"
          text="Si estás en una ventana de incógnito, abre la app en una normal. Si no, cierra las demás pestañas de IronRook y vuelve a intentarlo."
        >
          <button className="btn btn-primary" onClick={() => window.location.reload()}>
            Reintentar
          </button>
          <span className="tiny faint">Detalle: {error}</span>
        </EmptyState>
      </div>
    );
  }

  if (!value) {
    return (
      <div className="app app-loading">
        <div className="spinner" role="status" aria-label="Abriendo IronRook" />
      </div>
    );
  }

  return (
    <AppDataContext.Provider value={value}>
      <ConfirmProvider>
        <Fragment key={value.person.id}>{children}</Fragment>
      </ConfirmProvider>
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => {
          const Icon = TOAST_ICON[t.kind];
          return (
            <div key={t.id} className={`toast ${t.kind}`}>
              <Icon size={20} />
              {t.text}
              {t.action && (
                <button
                  onClick={() => {
                    dismiss(t.id);
                    t.action!.run();
                  }}
                >
                  {t.action.label}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </AppDataContext.Provider>
  );
}

export function useAppData(): AppDataValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData fuera de AppDataProvider');
  return ctx;
}

/**
 * Lectura asíncrona reactiva: se repite cuando cambian `deps` o tras cualquier escritura
 * (`version`). Mantiene el último valor mientras recarga para evitar parpadeos.
 */
export function useQuery<T>(fn: (repo: Repository) => Promise<T>, deps: readonly unknown[], initial: T): T {
  const { repo, version } = useAppData();
  const [data, setData] = useState<T>(initial);
  useEffect(() => {
    let alive = true;
    fn(repo).then(
      (d) => {
        if (alive) setData(d);
      },
      (e: unknown) => {
        // Al cambiar de persona se cierra la base con lecturas a medias: ya no le importan a nadie.
        if (alive) throw e;
      },
    );
    return () => {
      alive = false;
    };
  }, [repo, version, ...deps]);
  return data;
}

/** Como `useQuery`, pero devuelve `undefined` mientras carga: permite no confundir "cargando" con "vacío". */
export function useLoad<T>(fn: (repo: Repository) => Promise<T>, deps: readonly unknown[]): T | undefined {
  return useQuery<T | undefined>(fn, deps, undefined);
}
