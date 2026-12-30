import { useEffect, useRef, useState, type ComponentType } from 'react';
import { addDays, formatRelative, nowTime } from '../../core/dates';
import { fmtNum, plural } from '../../core/format';
import { uid } from '../../core/id';
import { sumMacros } from '../../core/macros';
import { groupBySlot, SLOT_LABEL, slotForTime, slotOf, SLOTS } from '../../core/meals';
import type { Favorite, ISODate, MealEntry, MealItem, MealSlot, MealSource } from '../../core/types';
import { fileToAIImage } from '../../services/image';
import { analyzeMealPhoto } from '../../services/nutritionAI';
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
  IconRepeat,
  IconSearch,
  IconSpark,
  IconStar,
  IconText,
  IconTrash,
} from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { EmptyState, Skeleton } from '../../ui/States';
import { AddFoodSheet, type OtherWay } from './AddFoodSheet';
import { DayCard } from './DayCard';
import { FoodSheet } from './FoodSheet';
import { MacroInline } from './MacroInline';
import { MealIdeasSheet } from './MealIdeasSheet';
import { MealSheet, NewFavoriteSheet, TextSheet } from './MealSheets';
import { ReviewSheet, type ReviewDraft } from './ReviewSheet';
import { useAddMeal } from './useAddMeal';
import './nutrition.css';

const SOURCE_ICON: Record<MealSource, ComponentType<{ size?: number }>> = {
  quick: IconStar,
  photo: IconCamera,
  barcode: IconBarcode,
  label: IconLabel,
  text: IconText,
  manual: IconFood,
};

/** Dirección que abre Nutrición con el buscador puesto. La usa la pantalla Hoy. */
export const ADD_FOOD_HASH = 'nutrition/add';

type Overlay =
  | { kind: 'add'; slot: MealSlot }
  | { kind: 'review'; title: string; draft: ReviewDraft; source: MealSource; slot: MealSlot }
  | { kind: 'food'; mode: 'barcode' | 'label'; slot: MealSlot }
  | { kind: 'meal'; meal: MealEntry }
  | { kind: 'edit'; meal: MealEntry }
  | { kind: 'text'; slot: MealSlot }
  | { kind: 'needsAI'; slot: MealSlot }
  | { kind: 'ideas' }
  | { kind: 'favorites' }
  | { kind: 'editFavorite'; favorite: Favorite }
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
  const dayLabel = formatRelative(date, today).toLowerCase();
  const day = useDaySummary(date);
  const favorites = useLoad((r) => r.allFavorites(), []);
  const dayBefore = useLoad(async (r) => groupBySlot(await r.mealsOn(addDays(date, -1))), [date]);
  const [overlay, setOverlay] = useState<Overlay>(() =>
    window.location.hash === `#${ADD_FOOD_HASH}` ? { kind: 'add', slot: slotForTime(nowTime()) } : null,
  );
  const [busy, setBusy] = useState<string>();
  const photoRef = useRef<HTMLInputElement>(null);
  const photoSlot = useRef<MealSlot>('lunch');
  const { addMeal: add, saveFavorite } = useAddMeal();
  const addMeal = (name: string, items: MealItem[], source: MealSource, slot: MealSlot, on: ISODate = date) => add(name, items, source, slot, on);
  const close = () => setOverlay(null);
  const slotNow = () => slotForTime(nowTime());

  // La dirección que abre el buscador se gasta al usarla: recargar no debe volver a abrirlo.
  useEffect(() => {
    if (window.location.hash === `#${ADD_FOOD_HASH}`) window.history.replaceState(window.history.state, '', '#nutrition');
  }, []);

  const goTo = (d: ISODate) => setPicked(d >= today ? null : d);

  const deleteMeal = async (m: MealEntry) => {
    await repo.deleteMeal(m.id);
    invalidate();
    toast(`${m.name} borrado`, 'info', { label: 'Deshacer', run: () => void repo.saveMeal(m).then(invalidate) });
  };

  const repeatDayBefore = async (slot: MealSlot, meals: MealEntry[]) => {
    const copies = meals.map(({ demo: _demo, ...m }) => ({ ...m, id: uid('m'), date, slot }));
    await Promise.all(copies.map((m) => repo.saveMeal(m)));
    invalidate();
    toast(`${SLOT_LABEL[slot]} repetida`, 'success', {
      label: 'Deshacer',
      run: () => void Promise.all(copies.map((m) => repo.deleteMeal(m.id))).then(invalidate),
    });
  };

  const openOther = (way: OtherWay, slot: MealSlot) => {
    if (way === 'text') return setOverlay({ kind: 'text', slot });
    if (way !== 'photo') return setOverlay({ kind: 'food', mode: way, slot });
    if (!client) return setOverlay({ kind: 'needsAI', slot });
    photoSlot.current = slot;
    close();
    photoRef.current?.click();
  };

  const onPhoto = async (file: File) => {
    setBusy('Mirando el plato…');
    try {
      const { image, previewUrl } = await fileToAIImage(file);
      const result = await analyzeMealPhoto(client, image, { onRetry: setBusy });
      setOverlay({
        kind: 'review',
        title: 'Revisa el plato',
        source: 'photo',
        slot: photoSlot.current,
        draft: { name: result.name ?? 'Plato', items: result.items, notes: result.notes, previewUrl },
      });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No se pudo analizar la foto', 'error');
    } finally {
      setBusy(undefined);
    }
  };

  const bySlot = groupBySlot(day.meals);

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

      {day.loading ? <Skeleton heights={[164]} /> : <DayCard day={day} />}

      <div className="food-bar">
        <button className="search-button" onClick={() => setOverlay({ kind: 'add', slot: slotNow() })}>
          <IconSearch size={20} /> ¿Qué has comido?
        </button>
        <button className="icon-btn" aria-label="Escanear un código de barras" onClick={() => openOther('barcode', slotNow())}>
          <IconBarcode />
        </button>
        <button className="icon-btn" aria-label="Foto del plato" onClick={() => openOther('photo', slotNow())}>
          <IconCamera />
        </button>
      </div>
      <button className="card ideas-card" onClick={() => setOverlay({ kind: 'ideas' })}>
        <span className="idea-emoji" aria-hidden="true">
          🍽️
        </span>
        <span className="grow">
          <span className="title">Ideas para comer</span>
          <br />
          <span className="small muted">Platos típicos con tus cantidades, o con lo que tengas en la nevera</span>
        </span>
        <span className="chevron">
          <IconChevron size={20} />
        </span>
      </button>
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

      {day.loading ? (
        <Skeleton heights={[60, 60, 60, 60]} />
      ) : (
        SLOTS.map((slot) => {
          const meals = bySlot[slot];
          const before = dayBefore?.[slot] ?? [];
          return (
            <section key={slot} className="list slot" aria-label={SLOT_LABEL[slot]}>
              <div className="slot-head">
                <h2 className="section-title">{SLOT_LABEL[slot]}</h2>
                {meals.length > 0 && <span className="small muted num">{fmtNum(sumMacros(meals.flatMap((m) => m.items)).kcal)} kcal</span>}
                <button className="add-mark" aria-label={`Añadir a ${SLOT_LABEL[slot].toLowerCase()}`} onClick={() => setOverlay({ kind: 'add', slot })}>
                  <IconPlus size={20} />
                </button>
              </div>
              {meals.map((m) => {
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
                    <span className="num">
                      <span className="strong">{fmtNum(t.kcal)}</span> <span className="tiny faint">kcal</span>
                    </span>
                  </button>
                );
              })}
              {meals.length === 0 && before.length > 0 && (
                <button className="list-row repeat" onClick={() => void repeatDayBefore(slot, before)}>
                  <IconRepeat size={18} />
                  <span className="grow small">
                    {isToday ? 'Repetir lo de ayer' : 'Repetir lo del día anterior'}: {before.map((m) => m.name).join(', ')}
                  </span>
                  <span className="small num">{fmtNum(sumMacros(before.flatMap((m) => m.items)).kcal)} kcal</span>
                </button>
              )}
            </section>
          );
        })
      )}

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
              <button key={f.id} className="fav-card" onClick={() => void addMeal(f.name, f.items, 'quick', slotNow())}>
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

      {busy && (
        <div className="busy-overlay" role="status">
          <div className="spinner" />
          {busy}
        </div>
      )}

      {overlay?.kind === 'add' && (
        <AddFoodSheet
          slot={overlay.slot}
          dayLabel={dayLabel}
          onClose={close}
          onOther={openOther}
          onAdd={(name, items, slot) => {
            close();
            void addMeal(name, items, 'manual', slot);
          }}
        />
      )}

      {overlay?.kind === 'review' && (
        <ReviewSheet
          title={overlay.title}
          draft={overlay.draft}
          slot={overlay.slot}
          confirmLabel={`Añadir a ${dayLabel}`}
          onClose={close}
          onConfirm={async (name, items, slot, fav) => {
            close();
            await addMeal(name, items, overlay.source, slot);
            if (fav) await saveFavorite(name, items);
          }}
        />
      )}

      {overlay?.kind === 'edit' && (
        <ReviewSheet
          title="Corregir"
          draft={{ name: overlay.meal.name, items: overlay.meal.items }}
          slot={slotOf(overlay.meal)}
          confirmLabel="Guardar"
          editing
          onClose={close}
          onConfirm={async (name, items, slot) => {
            const before = overlay.meal;
            close();
            await repo.saveMeal({ ...before, name, items, slot });
            invalidate();
            toast('Comida corregida', 'success', { label: 'Deshacer', run: () => void repo.saveMeal(before).then(invalidate) });
          }}
        />
      )}

      {overlay?.kind === 'food' && (
        <FoodSheet
          mode={overlay.mode}
          onClose={close}
          onAdd={async (name, item, source) => {
            close();
            await addMeal(name, [item], source, overlay.slot);
          }}
        />
      )}

      {overlay?.kind === 'meal' && (
        <MealSheet
          meal={overlay.meal}
          onClose={close}
          onEdit={() => setOverlay({ kind: 'edit', meal: overlay.meal })}
          onRepeat={
            isToday
              ? undefined
              : () => {
                  close();
                  void addMeal(overlay.meal.name, overlay.meal.items, overlay.meal.source, slotOf(overlay.meal), today);
                }
          }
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
          onParsed={(draft) => setOverlay({ kind: 'review', title: 'Revisa las cantidades', draft, source: 'text', slot: overlay.slot })}
        />
      )}

      {overlay?.kind === 'needsAI' && (
        <Sheet title="Foto del plato" onClose={close}>
          <EmptyState
            icon={IconSpark}
            title="Falta conectar la IA"
            text="Para reconocer un plato en una foto hace falta una clave gratuita de Google. Mientras tanto, buscar o escribir lo que has comido funciona sin nada."
          >
            <button className="btn btn-primary" onClick={() => (window.location.hash = 'settings')}>
              Ir a Ajustes
            </button>
            <button className="btn btn-ghost" onClick={() => setOverlay({ kind: 'text', slot: overlay.slot })}>
              Escribirlo
            </button>
          </EmptyState>
        </Sheet>
      )}

      {overlay?.kind === 'favorites' && (
        <Sheet title={plural(favorites?.length ?? 0, 'favorito', 'favoritos')} onClose={close}>
          <div className="list">
            {(favorites ?? []).map((f) => (
              <div key={f.id} className="list-row">
                <span aria-hidden="true">{f.emoji}</span>
                <button className="grow fav-edit" onClick={() => setOverlay({ kind: 'editFavorite', favorite: f })}>
                  <span className="title">{f.name}</span>
                  <br />
                  <span className="small faint num">{fmtNum(sumMacros(f.items).kcal)} kcal · Tocar para cambiarlo</span>
                </button>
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

      {overlay?.kind === 'ideas' && <MealIdeasSheet date={date} dayLabel={dayLabel} slot={isToday ? undefined : 'lunch'} onClose={close} />}

      {overlay?.kind === 'editFavorite' && (
        <ReviewSheet
          title="Cambiar favorito"
          draft={{ name: overlay.favorite.name, items: overlay.favorite.items }}
          slot={slotNow()}
          confirmLabel="Guardar"
          editing
          noSlot
          onClose={() => setOverlay({ kind: 'favorites' })}
          onConfirm={async (name, items) => {
            const before = overlay.favorite;
            setOverlay({ kind: 'favorites' });
            await repo.saveFavorite({ ...before, name, items, updatedAt: Date.now() });
            invalidate();
            toast('Favorito cambiado', 'success', { label: 'Deshacer', run: () => void repo.saveFavorite(before).then(invalidate) });
          }}
        />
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
