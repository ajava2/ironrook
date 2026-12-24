import { useMemo, useState } from 'react';
import { addDays } from '../../core/dates';
import { fmtNum, plural } from '../../core/format';
import { sumMacros } from '../../core/macros';
import { choiceFromFood, mealName, recentFoods, searchFoods, SLOT_LABEL, toItem, type FoodChoice } from '../../core/meals';
import type { Favorite, FoodItem, MealItem, MealSlot } from '../../core/types';
import { BUILTIN_FOODS } from '../../data/foodDb';
import { searchProducts } from '../../services/openFoodFacts';
import { useAppData, useLoad } from '../../state/AppData';
import { useToday } from '../../state/useToday';
import { DecimalInput } from '../../ui/DecimalInput';
import { IconBarcode, IconCamera, IconLabel, IconPlus, IconSearch, IconText, IconX } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { MacroInline } from './MacroInline';
import { SlotPicker } from './SlotPicker';

export type OtherWay = 'text' | 'barcode' | 'label' | 'photo';

const BUILTIN: FoodChoice[] = BUILTIN_FOODS.map((f) => ({
  key: `b_${f.aliases[0]}`,
  name: f.name,
  per100g: f.per100g,
  grams: f.unitGrams,
  alias: f.aliases.join(' '),
}));

const OTHER_WAYS = [
  { id: 'text', label: 'Escribir', icon: IconText },
  { id: 'barcode', label: 'Código', icon: IconBarcode },
  { id: 'label', label: 'Etiqueta', icon: IconLabel },
  { id: 'photo', label: 'Foto', icon: IconCamera },
] as const;

interface PlateRow {
  food: FoodChoice;
  grams: number;
}

interface Props {
  slot: MealSlot;
  /** "hoy", "ayer"… en qué día se apunta. */
  dayLabel: string;
  onAdd: (name: string, items: MealItem[], slot: MealSlot) => void;
  onOther: (way: OtherWay, slot: MealSlot) => void;
  onClose: () => void;
}

/** Buscador de alimentos. Se van echando al plato, se ajustan los gramos y se apunta todo de una vez. */
export function AddFoodSheet({ slot: initialSlot, dayLabel, onAdd, onOther, onClose }: Props) {
  const { repo, invalidate } = useAppData();
  const today = useToday();
  const [slot, setSlot] = useState(initialSlot);
  const [query, setQuery] = useState('');
  const [plate, setPlate] = useState<PlateRow[]>([]);
  const [online, setOnline] = useState<{ query: string; foods: FoodItem[]; error?: string; loading?: boolean }>();

  const data = useLoad(
    async (r) => {
      const [meals, foods, favorites] = await Promise.all([r.mealsBetween(addDays(today, -45), addDays(today, 1)), r.allFoods(), r.allFavorites()]);
      return { recent: recentFoods(meals, 40), saved: foods.map(choiceFromFood), favorites };
    },
    [today],
  );

  const typed = query.trim();
  const results = useMemo(() => (data ? searchFoods(query, [data.saved, data.recent, BUILTIN]) : []), [data, query]);
  const favorites = useMemo(() => {
    if (!data) return [];
    const asFood = (f: Favorite): FoodChoice => ({ key: f.id, name: f.name, per100g: sumMacros(f.items), grams: 100 });
    const byId = new Map(data.favorites.map((f) => [f.id, f]));
    return typed ? searchFoods(query, [data.favorites.map(asFood)], 4).map((c) => byId.get(c.key)!) : data.favorites;
  }, [data, query, typed]);

  const items = plate.filter((p) => p.grams > 0).map((p) => toItem(p.food, p.grams));
  const total = sumMacros(items);

  const put = (foods: FoodChoice[]) => {
    setPlate((rows) => {
      const next = [...rows];
      for (const food of foods) {
        const i = next.findIndex((r) => r.food.name === food.name && r.food.detail === food.detail);
        if (i >= 0) next[i] = { ...next[i]!, grams: next[i]!.grams + food.grams };
        else next.push({ food, grams: food.grams });
      }
      return next;
    });
    setQuery('');
  };

  const searchOnline = async () => {
    setOnline({ query: typed, foods: [], loading: true });
    try {
      const foods = await searchProducts(typed);
      setOnline({ query: typed, foods });
    } catch (e) {
      setOnline({ query: typed, foods: [], error: e instanceof Error ? e.message : String(e) });
    }
  };

  /** Lo elegido en internet se guarda: la próxima vez sale sin conexión. */
  const putProduct = async (f: FoodItem) => {
    put([choiceFromFood(f)]);
    await repo.saveFood(f);
    invalidate();
  };

  const row = (f: FoodChoice, onPick = () => put([f])) => (
    <button key={f.key} className="list-row" onClick={onPick}>
      <span className="grow">
        <span className="title">{f.name}</span>
        <br />
        <span className="small faint num">
          {f.detail ? `${f.detail} · ` : ''}
          {fmtNum(f.grams)} g · {fmtNum(toItem(f, f.grams).kcal)} kcal
        </span>
      </span>
      <span className="add-mark">
        <IconPlus size={20} />
      </span>
    </button>
  );

  return (
    <Sheet title={`Añadir a ${dayLabel}`} onClose={onClose} dirty={plate.length > 0}>
      <div className="col">
        <SlotPicker value={slot} onChange={setSlot} />
        <div className="search-field">
          <IconSearch size={20} />
          <input
            className="input"
            type="search"
            placeholder="Busca un alimento"
            aria-label="Buscar alimento"
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {!typed && plate.length === 0 && (
          <div className="action-grid">
            {OTHER_WAYS.map(({ id, label, icon: Icon }) => (
              <button key={id} className="action-btn" onClick={() => onOther(id, slot)}>
                <Icon /> {label}
              </button>
            ))}
          </div>
        )}

        {!typed && plate.length > 0 && (
          <section className="col">
            <h2 className="section-title">En el plato</h2>
            <div className="list">
              {plate.map(({ food, grams }, i) => (
                <div key={food.key} className="list-row">
                  <span className="grow">
                    <span className="title">{food.name}</span>
                    <br />
                    <span className="small faint num">{fmtNum(toItem(food, grams).kcal)} kcal</span>
                  </span>
                  <DecimalInput
                    className="grams-input"
                    label={`Gramos de ${food.name}`}
                    integer
                    max={5000}
                    value={grams}
                    onChange={(g) => setPlate((rows) => rows.map((r, j) => (j === i ? { ...r, grams: g } : r)))}
                  />
                  <span className="small muted">g</span>
                  <button
                    className="icon-btn"
                    style={{ marginRight: -10 }}
                    aria-label={`Quitar ${food.name}`}
                    onClick={() => setPlate((rows) => rows.filter((_, j) => j !== i))}
                  >
                    <IconX size={18} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {typed && results.length > 0 && <div className="list">{results.map((f) => row(f))}</div>}

        {favorites.length > 0 && (
          <section className="col">
            <h2 className="section-title">Tus favoritos</h2>
            <div className="list">
              {favorites.slice(0, typed ? 4 : 5).map((f) => (
                <button
                  key={f.id}
                  className="list-row"
                  onClick={() => put(recentFoods([{ id: f.id, date: today, time: '', name: '', source: 'quick', items: f.items, updatedAt: 0 }]))}
                >
                  <span aria-hidden="true">{f.emoji}</span>
                  <span className="grow">
                    <span className="title">{f.name}</span>
                    <br />
                    <span className="small faint num">
                      {plural(f.items.length, 'alimento', 'alimentos')} · {fmtNum(sumMacros(f.items).kcal)} kcal
                    </span>
                  </span>
                  <span className="add-mark">
                    <IconPlus size={20} />
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {typed && results.length === 0 && favorites.length === 0 && (
          <p className="small muted">No tengo «{typed}» en la lista. Búscalo en internet o escribe sus valores con «Etiqueta».</p>
        )}

        {typed.length > 1 && online?.query !== typed && (
          <button className="btn btn-block" onClick={() => void searchOnline()}>
            <IconSearch size={18} /> Buscar en el supermercado
          </button>
        )}
        {typed && online?.query === typed && (
          <section className="col">
            <h2 className="section-title">Productos de supermercado</h2>
            {online.loading ? (
              <div className="empty" role="status">
                <div className="spinner" />
                <p>Buscando en OpenFoodFacts…</p>
              </div>
            ) : online.error ? (
              <>
                <p className="note warn">{online.error}</p>
                <button className="btn btn-block" onClick={() => void searchOnline()}>
                  Reintentar
                </button>
              </>
            ) : online.foods.length === 0 ? (
              <p className="small muted">Ningún producto con ese nombre. Prueba con el código de barras.</p>
            ) : (
              <div className="list">{online.foods.map((f) => row(choiceFromFood(f), () => void putProduct(f)))}</div>
            )}
          </section>
        )}

        {!typed && data && data.recent.length > 0 && (
          <section className="col">
            <h2 className="section-title">Recientes</h2>
            <div className="list">{data.recent.slice(0, 12).map((f) => row(f))}</div>
          </section>
        )}
      </div>

      {items.length > 0 && (
        <div className="sheet-footer col">
          <MacroInline m={total} />
          <button className="btn btn-primary btn-block num" onClick={() => onAdd(mealName(items), items, slot)}>
            Añadir a {SLOT_LABEL[slot].toLowerCase()} · {fmtNum(total.kcal)} kcal
          </button>
        </div>
      )}
    </Sheet>
  );
}
