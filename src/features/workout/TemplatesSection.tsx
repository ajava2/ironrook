import { useMemo, useState } from 'react';
import { formatRelative, weekdayIndex } from '../../core/dates';
import { plural } from '../../core/format';
import { uid } from '../../core/id';
import { describeTarget } from '../../core/sets';
import { daysOf, decodeTemplate, describeDays, duplicateTemplate, encodeTemplate, moveItem } from '../../core/templates';
import type { Exercise, Workout, WorkoutTemplate } from '../../core/types';
import { exerciseName, EXERCISE_MAP, EXERCISES, registerExercises } from '../../data/catalog';
import { useAppData } from '../../state/AppData';
import { useToday } from '../../state/useToday';
import { ActionSheet } from '../../ui/ActionSheet';
import { useConfirm } from '../../ui/Confirm';
import { IconCopy, IconDown, IconDumbbell, IconEdit, IconMore, IconPlus, IconShare, IconTrash, IconUp } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { EmptyState } from '../../ui/States';
import { StartersSheet } from './StartersSheet';
import { TemplateEditor } from './TemplateEditor';
import { useCreateExercise } from './useCreateExercise';

interface Props {
  templates: WorkoutTemplate[];
  history: Workout[];
  onStart: (tpl: WorkoutTemplate) => void;
}

type Dialog =
  | { kind: 'edit'; template: WorkoutTemplate | null }
  | { kind: 'menu'; index: number }
  | { kind: 'share'; template: WorkoutTemplate }
  | { kind: 'import' }
  | { kind: 'starters' }
  | null;

export function TemplatesSection({ templates, history, onStart }: Props) {
  const { repo, invalidate, toast } = useAppData();
  const confirm = useConfirm();
  const today = useToday();
  const [dialog, setDialog] = useState<Dialog>(null);
  const createExercise = useCreateExercise();
  // El historial viene de más antiguo a más nuevo: la última escritura gana.
  const lastDone = useMemo(() => new Map(history.map((w) => [w.templateId, w.date])), [history]);

  const save = async (t: WorkoutTemplate) => {
    const isNew = !templates.some((x) => x.id === t.id);
    await repo.saveTemplate(isNew ? { ...t, order: templates.length } : t);
    invalidate();
    setDialog(null);
    toast(isNew ? 'Rutina creada' : 'Rutina guardada', 'success');
  };

  const remove = async (t: WorkoutTemplate) => {
    const ok = await confirm({
      title: `¿Borrar «${t.name}»?`,
      text: 'Los entrenos que ya hiciste con ella se conservan.',
      confirmLabel: 'Borrar',
      danger: true,
    });
    if (!ok) return;
    await repo.deleteTemplate(t.id);
    invalidate();
    setDialog(null);
    toast('Rutina borrada', 'info', { label: 'Deshacer', run: () => void repo.saveTemplate(t).then(invalidate) });
  };

  const duplicate = async (t: WorkoutTemplate, index: number) => {
    const copy = duplicateTemplate(t, uid('tpl'), templates.map((x) => x.name));
    await repo.saveTemplate(copy);
    const ids = templates.map((x) => x.id);
    ids.splice(index + 1, 0, copy.id);
    await repo.saveTemplateOrder(ids);
    invalidate();
    toast(`Creada «${copy.name}»`, 'success', { label: 'Editar', run: () => setDialog({ kind: 'edit', template: { ...copy, order: index + 1 } }) });
  };

  const move = async (index: number, to: number) => {
    await repo.saveTemplateOrder(moveItem(templates, index, to).map((t) => t.id));
    invalidate();
  };

  const selected = dialog?.kind === 'menu' ? templates[dialog.index] : undefined;

  return (
    <>
      {templates.length === 0 ? (
        <section className="card">
          <EmptyState
            icon={IconDumbbell}
            title="Crea tu primera rutina"
            text="Coge una típica ya montada o hazla a tu gusto. La tendrás lista para empezar con un toque."
          >
            <button className="btn btn-primary" onClick={() => setDialog({ kind: 'starters' })}>
              Ver rutinas típicas
            </button>
            <button className="btn" onClick={() => setDialog({ kind: 'edit', template: null })}>
              <IconPlus size={18} /> Crear rutina
            </button>
            <button className="btn btn-ghost" onClick={() => setDialog({ kind: 'import' })}>
              Me han pasado un código
            </button>
          </EmptyState>
        </section>
      ) : (
        <div className="section-head">
          <h2 className="section-title">Mis rutinas</h2>
          <div className="row">
            <button className="btn btn-ghost btn-sm" onClick={() => setDialog({ kind: 'starters' })}>
              Típicas
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => setDialog({ kind: 'edit', template: null })}>
              <IconPlus size={18} /> Nueva
            </button>
          </div>
        </div>
      )}

      {templates.map((tpl, index) => {
        const last = lastDone.get(tpl.id);
        const days = daysOf(tpl);
        const isToday = days.includes(weekdayIndex(today));
        return (
          <section key={tpl.id} className="card template-card">
            <div className="head">
              <div>
                <div className="title">{tpl.name}</div>
                <div className="small faint">
                  {plural(tpl.exercises.length, 'ejercicio', 'ejercicios')}
                  {last ? ` · ${formatRelative(last, today)}` : ' · Sin estrenar'}
                </div>
              </div>
              <button className="icon-btn" aria-label={`Opciones de ${tpl.name}`} onClick={() => setDialog({ kind: 'menu', index })}>
                <IconMore />
              </button>
            </div>
            <p className="small muted exercise-summary">
              {tpl.exercises.map((e) => exerciseName(e.exerciseId) + (e.workSec === undefined ? '' : ` ${describeTarget(e)}`)).join(', ')}
            </p>
            <div className="row">
              <button className={`btn grow${isToday ? ' btn-primary' : ''}`} onClick={() => onStart(tpl)}>
                Empezar
              </button>
              {days.length > 0 && <span className={`chip${isToday ? ' chip-accent' : ''}`}>{isToday ? 'Toca hoy' : describeDays(days)}</span>}
            </div>
          </section>
        );
      })}

      {dialog?.kind === 'menu' && selected && (
        <ActionSheet
          title={selected.name}
          onClose={() => setDialog(null)}
          actions={[
            { label: 'Editar', icon: IconEdit, run: () => setDialog({ kind: 'edit', template: selected }) },
            { label: 'Duplicar', icon: IconCopy, run: () => void duplicate(selected, dialog.index) },
            { label: 'Compartir', icon: IconShare, run: () => setDialog({ kind: 'share', template: selected }) },
            { label: 'Subir en la lista', icon: IconUp, disabled: dialog.index === 0, run: () => void move(dialog.index, dialog.index - 1) },
            {
              label: 'Bajar en la lista',
              icon: IconDown,
              disabled: dialog.index === templates.length - 1,
              run: () => void move(dialog.index, dialog.index + 1),
            },
            { label: 'Borrar', icon: IconTrash, danger: true, run: () => void remove(selected) },
          ]}
        />
      )}
      {dialog?.kind === 'edit' && (
        <TemplateEditor
          initial={dialog.template}
          newId={uid('tpl')}
          onSave={save}
          onImport={dialog.template ? undefined : () => setDialog({ kind: 'import' })}
          onClose={() => setDialog(null)}
          onCreateExercise={createExercise}
        />
      )}
      {dialog?.kind === 'starters' && <StartersSheet onClose={() => setDialog(null)} />}
      {dialog?.kind === 'share' && <ShareSheet template={dialog.template} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'import' && (
        <ImportSheet
          onImport={async (t, custom) => {
            // Primero sus ejercicios propios: la rutina los nombra por su código.
            registerExercises(await Promise.all(custom.map((e) => repo.saveCustomExercise(e))));
            await repo.saveTemplate({ ...t, order: templates.length });
            invalidate();
            setDialog(null);
            toast(`Rutina «${t.name}» añadida`, 'success');
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}

function ShareSheet({ template, onClose }: { template: WorkoutTemplate; onClose: () => void }) {
  const { toast } = useAppData();
  const code = encodeTemplate(template, EXERCISES.filter((e) => e.id.startsWith('custom_')));
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast('Código copiado', 'success');
    } catch {
      toast('No se pudo copiar: selecciona el texto y cópialo a mano', 'warn');
    }
  };

  const send = async () => {
    try {
      await navigator.share({ title: template.name, text: code });
    } catch {
      /* el usuario cerró el menú de compartir */
    }
  };

  return (
    <Sheet title={`Compartir «${template.name}»`} onClose={onClose}>
      <p className="muted small" style={{ marginBottom: 'var(--sp-3)' }}>
        Manda este código a quien quieras. En su app: Entreno → Nueva → «Me han pasado un código». Cada uno se queda con su propia copia.
      </p>
      <textarea className="input" readOnly rows={5} value={code} onFocus={(e) => e.currentTarget.select()} />
      <div className="grid-2" style={{ marginTop: 'var(--sp-3)' }}>
        <button className="btn btn-primary" onClick={copy}>
          Copiar
        </button>
        {canShare && (
          <button className="btn" onClick={send}>
            Enviar…
          </button>
        )}
      </div>
    </Sheet>
  );
}

function ImportSheet({ onImport, onClose }: { onImport: (t: WorkoutTemplate, custom: Exercise[]) => void; onClose: () => void }) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const { toast } = useAppData();

  const known = new Set(EXERCISE_MAP.keys());

  const add = () => {
    const r = decodeTemplate(text, uid('tpl'), known);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    if (r.unknown.length > 0) {
      toast(`${r.unknown.length} ejercicio(s) no existen en tu app y se han quitado`, 'warn');
      const kept = r.template.exercises.filter((e) => !r.unknown.includes(e.exerciseId));
      if (kept.length === 0) {
        setError('Ningún ejercicio de esa rutina existe en tu app.');
        return;
      }
      onImport({ ...r.template, exercises: kept }, r.custom);
      return;
    }
    onImport(r.template, r.custom);
  };

  return (
    <Sheet title="Añadir con un código" onClose={onClose}>
      <textarea
        className="input"
        rows={6}
        placeholder="Pega aquí el código completo"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setError(undefined);
        }}
      />
      {error && <p className="error-text">{error}</p>}
      <button className="btn btn-primary btn-block" style={{ marginTop: 'var(--sp-3)' }} disabled={!text.trim()} onClick={add}>
        Añadir rutina
      </button>
    </Sheet>
  );
}
