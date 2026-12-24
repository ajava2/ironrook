import { useRef, useState, type ComponentType } from 'react';
import { addDays, formatRelative, nowTime } from '../../core/dates';
import { fmtNum } from '../../core/format';
import { uid } from '../../core/id';
import { sumMacros } from '../../core/macros';
import type { Favorite, ISODate, MealEntry, MealItem, MealSource } from '../../core/types';
import { fileToAIImage } from '../../services/image';
import { analyzeMealPhoto, parseMealDescription } from '../../services/nutritionAI';
import { useAppData, useLoad } from '../../state/AppData';
import { useAISettings } from '../../state/useAISettings';
import { useDaySummary } from '../../state/useDaySummary';
import { useToday } from '../../state/useToday';
import {
  IconBack,
  IconBarcode,
  IconCamera,
  IconChevron,
  IconFood,
  IconLabel,
  IconPlus,
  IconSpark,
  IconStar,
  IconText,
  IconTrash,
} from '../../ui/icons';
import { MacroBar } from '../../ui/MacroBar';
import { Sheet } from '../../ui/Sheet';
import { EmptyState, Skeleton } from '../../ui/States';
import { FoodSheet } from './FoodSheet';
import { KcalRing } from './KcalRing';
import { MacroInline } from './MacroInline';
import { ReviewSheet, type ReviewDraft } from './ReviewSheet';
import './nutrition.css';

const SOURCE_ICON: Record<MealSource, ComponentType<{ size?: number }>> = {
  quick: IconStar,
  photo: IconCamera,
  barcode: IconBarcode,
  label: IconLabel,
  text: IconText,
  manual: IconFood,
};

const EMOJIS = ['🥖', '🥪', '🍗', '🍚', '🍳', '🥤', '🥗', '🍝', '🌯', '🥣', '🍌', '🧀'];

type Overlay =
  | { kind: 'review'; title: string; draft: ReviewDraft; source: MealSource }
  | { kind: 'food'; mode: 'barcode' | 'label' }
  | { kind: 'meal'; meal: MealEntry }
  | { kind: 'text' }
  | { kind: 'needsAI' }
  | { kind: 'favorites' }
  | { kind: 'newFavorite' }
  | null;

export function NutritionView() {
  const { repo, invalidate, toast } = useAppData();
  const { client } = useAISettings();
  const today = useToday();
  // null = seguir a "hoy", aunque cambie el día con la app abierta.
  const [picked, setPicked] = useState<ISODate | null>(null);
  const date = picked ?? today;
  const isToday = date === today;
  const day = useDaySummary(date);
  const favorites = useLoad((r) => r.allFavorites(), []);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [busy, setBusy] = useState<string>();
  const photoRef = useRef<HTMLInputElement>(null);
  const close = () => setOverlay(null);

  const goTo = (d: ISODate) => setPicked(d >= today ? null : d);

  const deleteMeal = async (m: MealEntry) => {
    await repo.deleteMeal(m.id);
    invalidate();
    toast(`${m.name} borrado`, 'info', { label: 'Deshacer', run: () => void repo.saveMeal(m).then(invalidate) });
  };

  const addMeal = async (name: string, items: MealItem[], source: MealSource) => {
    const meal: MealEntry = { id: uid('m'), date, time: nowTime(), name, source, items, updatedAt: Date.now() };
    await repo.saveMeal(meal);
    invalidate();
    toast(`${name} · ${fmtNum(sumMacros(items).kcal)} kcal`, 'success', {
      label: 'Deshacer',
      run: () => void repo.deleteMeal(meal.id).then(invalidate),
    });
  };

  const saveFavorite = async (name: string, items: MealItem[], emoji = '⭐') => {
    await repo.saveFavorite({ id: uid('fav'), name, emoji, items, updatedAt: Date.now() });
    invalidate();
    toast(`${name} está en tus favoritos`, 'success');
  };

  const onPhoto = async (file: File) => {
    setBusy('Mirando el plato…');
    try {
      const { image, previewUrl } = await fileToAIImage(file);
      const result = await analyzeMealPhoto(client, image);
      setOverlay({
        kind: 'review',
        title: 'Revisa el plato',
        source: 'photo',
        draft: { name: result.name ?? 'Plato', items: result.items, notes: result.notes, previewUrl },
      });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No se pudo analizar la foto', 'error');
    } finally {
      setBusy(undefined);
    }
  };

  return (
    <>
      <div className="day-nav">
        <button className="icon-btn" aria-label="Día anterior" onClick={() => goTo(addDays(date, -1))}>
          <IconBack />
        </button>
        <button onClick={() => setPicked(null)} aria-label={isToday ? 'Hoy' : 'Volver a hoy'}>
          {formatRelative(date, today)}
        </button>
        <button className="icon-btn" aria-label="Día siguiente" disabled={isToday} onClick={() => goTo(addDays(date, 1))}>
          <IconChevron />
        </button>
      </div>

      {day.loading ? (
        <Skeleton heights={[164]} />
      ) : (
        <section className="card">
          <div className="day-summary">
            <KcalRing consumed={day.consumed.kcal} target={day.targets.kcal} />
            <div>
              <MacroBar label="Proteína" value={day.consumed.protein} target={day.targets.protein} color="var(--protein)" />
              <MacroBar label="Hidratos" value={day.consumed.carbs} target={day.targets.carbs} color="var(--carbs)" />
              <MacroBar label="Grasa" value={day.consumed.fat} target={day.targets.fat} color="var(--fat)" />
            </div>
          </div>
          <p className="small faint num" style={{ marginTop: 'var(--sp-3)' }}>
            {fmtNum(day.consumed.kcal, 0)} de {fmtNum(day.targets.kcal, 0)} kcal
            {day.bonusKcal > 0 && ` · incluye ${fmtNum(day.bonusKcal)} por la pierna de hoy`}
          </p>
        </section>
      )}

      <div className="action-grid">
        <button className="action-btn" onClick={() => setOverlay({ kind: 'text' })}>
          <IconText /> Escribir
        </button>
        <button className="action-btn" onClick={() => setOverlay({ kind: 'food', mode: 'barcode' })}>
          <IconBarcode /> Código
        </button>
        <button className="action-btn" onClick={() => setOverlay({ kind: 'food', mode: 'label' })}>
          <IconLabel /> Etiqueta
        </button>
        <button className="action-btn" onClick={() => (client ? photoRef.current?.click() : setOverlay({ kind: 'needsAI' }))}>
          <IconCamera /> Foto
        </button>
      </div>
      <input
        ref={photoRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void onPhoto(f);
        }}
      />

      <div className="section-head">
        <h2 className="section-title">Favoritos</h2>
        {favorites && favorites.length > 0 && (
          <button className="btn btn-ghost btn-sm" onClick={() => setOverlay({ kind: 'favorites' })}>
            Editar
          </button>
        )}
      </div>
      {favorites ? (
        <div className="fav-strip">
          {favorites.map((f) => {
            const t = sumMacros(f.items);
            return (
              <button key={f.id} className="fav-card" onClick={() => void addMeal(f.name, f.items, 'quick')}>
                <span className="emoji" aria-hidden="true">
                  {f.emoji}
                </span>
                <span className="name">{f.name}</span>
                <span className="tiny num faint">{fmtNum(t.kcal)} kcal</span>
              </button>
            );
          })}
          <button className="fav-card new" onClick={() => setOverlay({ kind: 'newFavorite' })}>
            <IconPlus />
            <span className="small">Nuevo favorito</span>
          </button>
        </div>
      ) : (
        <Skeleton heights={[112]} />
      )}

      <div className="section-head">
        <h2 className="section-title">{isToday ? 'Lo de hoy' : 'Lo de ese día'}</h2>
      </div>
      {day.loading ? null : day.meals.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={IconFood}
            title={isToday ? 'Todavía no has apuntado nada' : 'No apuntaste nada este día'}
            text="Toca un favorito o escribe lo que has comido, por ejemplo «150 g de pollo y arroz»."
          />
        </div>
      ) : (
        <div className="list">
          {day.meals.map((m) => {
            const t = sumMacros(m.items);
            const Icon = SOURCE_ICON[m.source];
            return (
              <button key={m.id} className="list-row" onClick={() => setOverlay({ kind: 'meal', meal: m })}>
                <span className="faint" style={{ display: 'flex' }}>
                  <Icon size={20} />
                </span>
                <span className="grow">
                  <span className="title">{m.name}</span>
                  <MacroInline m={t} />
                </span>
                <span style={{ textAlign: 'right' }}>
                  <span className="strong num">{fmtNum(t.kcal)}</span> <span className="tiny faint">kcal</span>
                  <br />
                  <span className="tiny faint num">{m.time}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      {busy && (
        <div className="busy-overlay" role="status">
          <div className="spinner" />
          {busy}
        </div>
      )}

      {overlay?.kind === 'review' && (
        <ReviewSheet
          title={overlay.title}
          draft={overlay.draft}
          dayLabel={isToday ? 'hoy' : formatRelative(date, today).toLowerCase()}
          onClose={close}
          onConfirm={async (name, items, fav) => {
            close();
            await addMeal(name, items, overlay.source);
            if (fav) await saveFavorite(name, items);
          }}
        />
      )}

      {overlay?.kind === 'food' && (
        <FoodSheet
          mode={overlay.mode}
          onClose={close}
          onAdd={async (name, item, source) => {
            close();
            await addMeal(name, [item], source);
          }}
        />
      )}

      {overlay?.kind === 'meal' && (
        <MealSheet
          meal={overlay.meal}
          onClose={close}
          onFavorite={() => {
            close();
            void saveFavorite(overlay.meal.name, overlay.meal.items);
          }}
          onDelete={() => {
            close();
            void deleteMeal(overlay.meal);
          }}
        />
      )}

      {overlay?.kind === 'text' && (
        <TextSheet
          onClose={close}
          onParsed={(draft) => setOverlay({ kind: 'review', title: 'Revisa las cantidades', draft, source: 'text' })}
        />
      )}

      {overlay?.kind === 'needsAI' && (
        <Sheet title="Foto del plato" onClose={close}>
          <EmptyState
            icon={IconSpark}
            title="Falta conectar la IA"
            text="Para reconocer un plato en una foto hace falta una clave gratuita de Google. Mientras tanto, escribir lo que has comido funciona sin nada."
          >
            <button className="btn btn-primary" onClick={() => (window.location.hash = 'settings')}>
              Ir a Ajustes
            </button>
            <button className="btn btn-ghost" onClick={() => setOverlay({ kind: 'text' })}>
              Escribirlo
            </button>
          </EmptyState>
        </Sheet>
      )}

      {overlay?.kind === 'favorites' && (
        <Sheet title="Editar favoritos" onClose={close}>
          <div className="list">
            {(favorites ?? []).map((f) => (
              <div key={f.id} className="list-row">
                <span aria-hidden="true">{f.emoji}</span>
                <span className="title grow">{f.name}</span>
                <button
                  className="icon-btn"
                  aria-label={`Borrar ${f.name}`}
                  onClick={async () => {
                    await repo.deleteFavorite(f.id);
                    invalidate();
                    toast(`${f.name} borrado`, 'info', {
                      label: 'Deshacer',
                      run: () => void repo.saveFavorite(f).then(invalidate),
                    });
                  }}
                >
                  <IconTrash size={20} />
                </button>
              </div>
            ))}
          </div>
        </Sheet>
      )}

      {overlay?.kind === 'newFavorite' && (
        <NewFavoriteSheet
          onClose={close}
          onSave={async (name, emoji, items: Favorite['items']) => {
            close();
            await saveFavorite(name, items, emoji);
          }}
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */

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

function MealSheet({ meal, onFavorite, onDelete, onClose }: { meal: MealEntry; onFavorite: () => void; onDelete: () => void; onClose: () => void }) {
  return (
    <Sheet title={meal.name} onClose={onClose}>
      <div className="col">
        <p className="small muted">Apuntado a las {meal.time}</p>
        <ItemsTable items={meal.items} />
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

function TextSheet({ onClose, onParsed }: { onClose: () => void; onParsed: (d: ReviewDraft) => void }) {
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

function NewFavoriteSheet({ onClose, onSave }: { onClose: () => void; onSave: (name: string, emoji: string, items: MealItem[]) => void }) {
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
