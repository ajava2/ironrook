import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useConfirm } from './Confirm';
import { IconX } from './icons';
import { useBackToClose } from './useBackToClose';

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Hay cambios sin guardar: antes de cerrar por accidente, pregunta. */
  dirty?: boolean;
}

/** Hojas abiertas, de abajo arriba. Escape solo cierra la última. */
const stack: symbol[] = [];

export function Sheet({ title, onClose, children, dirty = false }: SheetProps) {
  const confirm = useConfirm();
  const panel = useRef<HTMLDivElement>(null);

  const requestClose = async () => {
    if (
      dirty &&
      !(await confirm({
        title: '¿Salir sin guardar?',
        text: 'Se perderán los cambios que has hecho.',
        confirmLabel: 'Salir',
        cancelLabel: 'Seguir editando',
        danger: true,
      }))
    )
      return;
    onClose();
  };

  // El efecto de montaje no puede depender de `requestClose`, que cambia en cada render.
  const closeRef = useRef(requestClose);
  closeRef.current = requestClose;
  useBackToClose(() => void requestClose());

  useEffect(() => {
    const id = Symbol();
    stack.push(id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || stack.at(-1) !== id || document.querySelector('.dialog')) return;
      void closeRef.current();
    };
    window.addEventListener('keydown', onKey);
    const previousFocus = document.activeElement as HTMLElement | null;
    if (!panel.current?.contains(previousFocus)) panel.current?.focus();
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      stack.splice(stack.indexOf(id), 1);
      if (stack.length === 0) document.body.style.overflow = '';
      previousFocus?.focus?.({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <div
      className="sheet-backdrop"
      onClick={(e) => {
        e.stopPropagation();
        void requestClose();
      }}
    >
      <div
        ref={panel}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-header">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={() => void requestClose()} aria-label="Cerrar">
            <IconX />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
