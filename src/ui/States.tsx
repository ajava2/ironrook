import type { ComponentType, ReactNode } from 'react';

/** Estado vacío: qué es esto, para qué sirve y qué hacer ahora. */
export function EmptyState({
  icon: Icon,
  title,
  text,
  children,
}: {
  icon?: ComponentType<{ size?: number }>;
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      {Icon && (
        <div className="empty-icon">
          <Icon size={28} />
        </div>
      )}
      <div className="title">{title}</div>
      {text && <p>{text}</p>}
      {children && <div className="actions">{children}</div>}
    </div>
  );
}

/** Hueco del tamaño de lo que va a aparecer, para que nada salte al cargar. */
export function Skeleton({ heights }: { heights: number[] }) {
  return (
    <>
      {heights.map((h, i) => (
        <div key={i} className="skeleton" style={{ height: h }} aria-hidden="true" />
      ))}
      <span className="sr-only" role="status">
        Cargando
      </span>
    </>
  );
}
