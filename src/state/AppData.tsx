import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Profile } from '../core/types';
import { openFitDb } from '../data/db';
import { DEFAULT_PROFILE } from '../data/defaults';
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
  repo: Repository;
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
  const [repo, setRepo] = useState<Repository>();
  const [profile, setProfileState] = useState<Profile>(DEFAULT_PROFILE);
  const [version, setVersion] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [error, setError] = useState<string>();
  const toastId = useRef(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = new Repository(await openFitDb());
        await r.seedIfEmpty(undefined, { demo: false });
        setCustomExercises(await r.allCustomExercises());
        const p = await r.getProfile();
        if (!cancelled) {
          setProfileState(p);
          setRepo(r);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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

  const value = useMemo(
    () => (repo ? { repo, profile, version, invalidate, setProfile, reload, toast } : null),
    [repo, profile, version, invalidate, setProfile, reload, toast],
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
      <ConfirmProvider>{children}</ConfirmProvider>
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
    fn(repo).then((d) => {
      if (alive) setData(d);
    });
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
