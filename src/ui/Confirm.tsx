import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useBackToClose } from './useBackToClose';

export interface ConfirmOptions {
  title: string;
  text?: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Pinta el botón en rojo: borrar o perder algo. */
  danger?: boolean;
}

export type Confirm = (o: ConfirmOptions) => Promise<boolean>;

/** Sin proveedor (tests, uso suelto) recurre al diálogo del navegador. */
const ConfirmContext = createContext<Confirm>(async (o) => window.confirm([o.title, o.text].filter(Boolean).join('\n')));

export function useConfirm(): Confirm {
  return useContext(ConfirmContext);
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null);

  const confirm = useCallback<Confirm>((o) => new Promise((resolve) => setPending({ ...o, resolve })), []);

  const answer = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && <ConfirmDialog options={pending} onAnswer={answer} />}
    </ConfirmContext.Provider>
  );
}

function ConfirmDialog({ options, onAnswer }: { options: ConfirmOptions; onAnswer: (ok: boolean) => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => cancelRef.current?.focus(), []);
  useBackToClose(() => onAnswer(false));

  return createPortal(
    <div
      className="sheet-backdrop dialog-backdrop"
      onClick={() => onAnswer(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onAnswer(false);
      }}
    >
      <div className="dialog" role="alertdialog" aria-modal="true" aria-label={options.title} onClick={(e) => e.stopPropagation()}>
        <h3>{options.title}</h3>
        {options.text && <p>{options.text}</p>}
        <div className="grid-2">
          <button ref={cancelRef} className="btn" onClick={() => onAnswer(false)}>
            {options.cancelLabel ?? 'Cancelar'}
          </button>
          <button className={`btn ${options.danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => onAnswer(true)}>
            {options.confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
