import { useMemo, useRef, useState } from 'react';
import { parseFoodText } from '../../core/foodText';
import { fmtNum } from '../../core/format';
import { rescaleItem, sumMacros } from '../../core/macros';
import type { MealItem, MealSlot } from '../../core/types';
import { BUILTIN_FOODS } from '../../data/foodDb';
import { DecimalInput } from '../../ui/DecimalInput';
import { IconPlus, IconX } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { MacroInline } from './MacroInline';
import { SlotPicker } from './SlotPicker';

export interface ReviewDraft {
  name: string;
  items: MealItem[];
  notes?: string;
  unmatched?: string[];
  previewUrl?: string;
}

interface ReviewSheetProps {
  title: string;
  draft: ReviewDraft;
  slot: MealSlot;
  /** "Añadir a hoy", "Guardar cambios"… */
  confirmLabel: string;
  /** Al corregir una comida ya apuntada no se ofrece guardarla en favoritos. */
  editing?: boolean;
  /** Un favorito no es de ningún momento del día. */
  noSlot?: boolean;
  onConfirm: (name: string, items: MealItem[], slot: MealSlot, saveAsFavorite: boolean) => void;
  onClose: () => void;
}

/** Ingrediente con su versión original: la densidad (macros por gramo) sale siempre de ella. */
interface Row {
  id: number;
  original: MealItem;
  item: MealItem;
}

/**
 * Pantalla de confirmación común a foto, texto y corregir una comida. Los gramos se escriben o se mueven con el
 * deslizador, y los macros se recalculan conservando la densidad original (macros por gramo).
 */
export function ReviewSheet({ title, draft, slot: initialSlot, confirmLabel, editing = false, noSlot = false, onConfirm, onClose }: ReviewSheetProps) {
  const [name, setName] = useState(draft.name);
  const [slot, setSlot] = useState(initialSlot);
  const [rows, setRows] = useState<Row[]>(() => draft.items.map((it, id) => ({ id, original: it, item: it })));
  const [favorite, setFavorite] = useState(false);
  const [extra, setExtra] = useState('');
  const [extraError, setExtraError] = useState<string>();
  const nextId = useRef(draft.items.length);
  const items = useMemo(() => rows.map((r) => r.item).filter((i) => i.grams > 0), [rows]);
  const total = useMemo(() => sumMacros(items), [items]);
  const changed = name !== draft.name || slot !== initialSlot || rows.length !== draft.items.length || rows.some((r) => r.item !== r.original || r.id >= draft.items.length);

  const setGrams = (id: number, grams: number) =>
    setRows((list) => list.map((r) => (r.id === id ? { ...r, item: rescaleItem(r.original, grams) } : r)));

  const addExtra = () => {
    const { items: found, unmatched } = parseFoodText(extra, BUILTIN_FOODS);
    setExtraError(
      unmatched.length > 0 || found.length === 0 ? `No tengo «${unmatched.join(', ') || extra.trim()}» en la lista. Prueba con un nombre más sencillo.` : undefined,
    );
    if (found.length === 0) return;
    const added = found.map((it) => ({ id: nextId.current++, original: it, item: it }));
    setRows((list) => [...list, ...added]);
    setExtra('');
  };

  return (
    <Sheet title={title} onClose={onClose} dirty={editing && changed}>
      <div className="col">
        {draft.previewUrl && <img className="preview-img" src={draft.previewUrl} alt="Foto del plato" />}
        {draft.notes && <div className="note">{draft.notes}</div>}
        {draft.unmatched && draft.unmatched.length > 0 && (
          <div className="note warn">No he reconocido: {draft.unmatched.join(', ')}. No se suma al total.</div>
        )}

        <label className="field">
          Nombre
          <input className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        </label>
        {!noSlot && <SlotPicker value={slot} onChange={setSlot} />}

        {rows.map(({ id, original, item }) => (
          <div key={id} className="review-item">
            <div className="spread" style={{ marginRight: -8 }}>
              <span className="title">{item.name}</span>
              <div className="row">
                <DecimalInput
                  className="grams-input"
                  label={`Gramos exactos de ${item.name}`}
                  integer
                  max={5000}
                  value={item.grams}
                  onChange={(g) => setGrams(id, g)}
                />
                <span className="small muted">g</span>
                <button
                  className="icon-btn"
                  onClick={() => setRows((l) => l.filter((r) => r.id !== id))}
                  aria-label={`Quitar ${item.name}`}
                >
                  <IconX size={18} />
                </button>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(50, Math.round(original.grams * 2.5))}
              step={5}
              value={item.grams}
              onChange={(e) => setGrams(id, Number(e.target.value))}
              aria-label={`Gramos de ${item.name}`}
            />
            <div className="spread">
              <MacroInline m={item} />
              <span className="tiny muted num">{fmtNum(item.kcal)} kcal</span>
            </div>
          </div>
        ))}

        <form
          className="extra-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (extra.trim()) addExtra();
          }}
        >
          <input
            className="input"
            aria-label="Añadir un ingrediente"
            placeholder="Añadir: 50 g de queso"
            autoComplete="off"
            value={extra}
            onChange={(e) => {
              setExtra(e.target.value);
              setExtraError(undefined);
            }}
          />
          <button className="btn" type="submit" disabled={!extra.trim()} aria-label="Añadir el ingrediente">
            <IconPlus size={20} />
          </button>
        </form>
        {extraError && (
          <p className="error-text" role="alert">
            {extraError}
          </p>
        )}

        {!editing && (
          <label className="check">
            <input type="checkbox" checked={favorite} onChange={(e) => setFavorite(e.target.checked)} />
            Guardar también en favoritos
          </label>
        )}
      </div>

      <div className="sheet-footer col">
        <MacroInline m={total} />
        <button
          className="btn btn-primary btn-block num"
          disabled={items.length === 0 || !name.trim()}
          onClick={() => onConfirm(name.trim(), items, slot, favorite)}
        >
          {confirmLabel} · {fmtNum(total.kcal)} kcal
        </button>
      </div>
    </Sheet>
  );
}
