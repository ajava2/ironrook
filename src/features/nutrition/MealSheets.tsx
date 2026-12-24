import { useState } from 'react';
import { fmtNum } from '../../core/format';
import { sumMacros } from '../../core/macros';
import { SLOT_LABEL, slotOf } from '../../core/meals';
import type { MealEntry, MealItem } from '../../core/types';
import { parseMealDescription } from '../../services/nutritionAI';
import { useAISettings } from '../../state/useAISettings';
import { IconEdit, IconRepeat, IconStar, IconTrash } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { MacroInline } from './MacroInline';
import type { ReviewDraft } from './ReviewSheet';

const EMOJIS = ['🥖', '🥪', '🍗', '🍚', '🍳', '🥤', '🥗', '🍝', '🌯', '🥣', '🍌', '🧀'];

function ItemsTable({ items }: { items: MealItem[] }) {
  const total = sumMacros(items);
  return (
    <div className="card inset col">
      {items.map((it, i) => (
        <div key={i} className="spread small">
          <span>
            {it.name} <span className="faint num">{fmtNum(it.grams)} g</span>
          </span>
          <span className="num">{fmtNum(it.kcal)} kcal</span>
        </div>
      ))}
      <div className="spread" style={{ borderTop: '1px solid var(--surface-3)', paddingTop: 'var(--sp-3)' }}>
        <strong className="num strong">{fmtNum(total.kcal)} kcal</strong>
        <MacroInline m={total} />
      </div>
    </div>
  );
}

interface MealSheetProps {
  meal: MealEntry;
  onEdit: () => void;
  onFavorite: () => void;
  /** Solo si la comida es de otro día. */
  onRepeat?: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function MealSheet({ meal, onEdit, onFavorite, onRepeat, onDelete, onClose }: MealSheetProps) {
  return (
    <Sheet title={meal.name} onClose={onClose}>
      <div className="col">
        <p className="small muted">
          {SLOT_LABEL[slotOf(meal)]} · {meal.time}
        </p>
        <ItemsTable items={meal.items} />
        <button className="btn btn-primary" onClick={onEdit}>
          <IconEdit size={18} /> Corregir
        </button>
        {onRepeat && (
          <button className="btn" onClick={onRepeat}>
            <IconRepeat size={18} /> Repetir hoy
          </button>
        )}
        <div className="grid-2">
          <button className="btn btn-danger" onClick={onDelete}>
            <IconTrash size={18} /> Borrar
          </button>
          <button className="btn" onClick={onFavorite}>
            <IconStar size={18} /> A favoritos
          </button>
        </div>
      </div>
    </Sheet>
  );
}

const EXAMPLES = ['200 g de arroz y 150 g de pollo', 'Bocadillo con 100 g de pan y 120 g de lomo', 'Dos huevos y un plátano'];

export function TextSheet({ onClose, onParsed }: { onClose: () => void; onParsed: (d: ReviewDraft) => void }) {
  const { client } = useAISettings();
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setError(undefined);
    try {
      const r = await parseMealDescription(client, text.trim());
      onParsed({ name: r.name ?? text.slice(0, 40), items: r.items, notes: r.notes, unmatched: r.unmatched });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setLoading(false);
    }
  };

  return (
    <Sheet title="¿Qué has comido?" onClose={onClose}>
      <div className="col">
        <textarea
          className="input"
          rows={3}
          autoFocus
          aria-label="Qué has comido"
          placeholder="Escribe los alimentos y, si los sabes, los gramos"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.metaKey || e.ctrlKey) && void submit()}
        />
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
        <div className="row wrap">
          {EXAMPLES.map((ex) => (
            <button key={ex} className="choice" onClick={() => setText(ex)}>
              {ex}
            </button>
          ))}
        </div>
        <button className="btn btn-primary btn-block" disabled={loading || !text.trim()} onClick={() => void submit()}>
          {loading ? <div className="spinner" /> : 'Calcular calorías'}
        </button>
      </div>
    </Sheet>
  );
}

export function NewFavoriteSheet({ onClose, onSave }: { onClose: () => void; onSave: (name: string, emoji: string, items: MealItem[]) => void }) {
  const { client } = useAISettings();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🥪');
  const [desc, setDesc] = useState('');
  const [items, setItems] = useState<MealItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const parse = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const r = await parseMealDescription(client, desc);
      setItems(r.items);
      if (!name) setName(r.name && r.name.length < 40 ? r.name : desc.slice(0, 30));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet title="Nuevo favorito" onClose={onClose} dirty={Boolean(name.trim() || desc.trim())}>
      <div className="col">
        <label className="field">
          Nombre
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Bocadillo de pavo y queso" />
        </label>
        <div className="field">
          Dibujo
          <div className="row wrap" style={{ gap: 'var(--sp-1)' }}>
            {EMOJIS.map((e) => (
              <button key={e} className="emoji-btn" aria-pressed={e === emoji} aria-label={`Dibujo ${e}`} onClick={() => setEmoji(e)}>
                {e}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          Ingredientes
          <textarea
            className="input"
            rows={2}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="120 g de pan, 80 g de pavo y 30 g de queso"
          />
        </label>
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
        <button className={`btn${items.length === 0 ? ' btn-primary' : ''}`} disabled={!desc.trim() || loading} onClick={() => void parse()}>
          {loading ? <div className="spinner" /> : items.length === 0 ? 'Calcular calorías' : 'Volver a calcular'}
        </button>
        {items.length > 0 && (
          <>
            <ItemsTable items={items} />
            <button className="btn btn-primary" disabled={!name.trim()} onClick={() => onSave(name.trim(), emoji, items)}>
              Guardar favorito
            </button>
          </>
        )}
      </div>
    </Sheet>
  );
}
