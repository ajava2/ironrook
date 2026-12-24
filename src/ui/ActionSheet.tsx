import type { ComponentType } from 'react';
import { Sheet } from './Sheet';

export interface Action {
  label: string;
  icon: ComponentType<{ size?: number }>;
  run: () => void;
  danger?: boolean;
  disabled?: boolean;
}

/** Menú de opciones: agrupa las acciones secundarias para que no compitan con la principal. */
export function ActionSheet({ title, actions, onClose }: { title: string; actions: Action[]; onClose: () => void }) {
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="list">
        {actions
          .filter((a) => !a.disabled)
          .map(({ label, icon: Icon, run, danger }) => (
            <button
              key={label}
              className="list-row"
              style={danger ? { color: 'var(--danger)' } : undefined}
              onClick={() => {
                onClose();
                run();
              }}
            >
              <Icon size={20} />
              <span className="title">{label}</span>
            </button>
          ))}
      </div>
    </Sheet>
  );
}
