import { useEffect, useRef, useState } from 'react';
import { fmtNum } from '../../core/format';
import { uid } from '../../core/id';
import { scaleMacros } from '../../core/macros';
import type { FoodItem, Macros, MealItem } from '../../core/types';
import { startBarcodeScanner, type ScannerHandle } from '../../services/barcode';
import { fileToAIImage } from '../../services/image';
import { readNutritionLabel } from '../../services/nutritionAI';
import { fetchProduct } from '../../services/openFoodFacts';
import { useAppData, useQuery } from '../../state/AppData';
import { useAISettings } from '../../state/useAISettings';
import { DecimalInput } from '../../ui/DecimalInput';
import { IconBarcode, IconCamera, IconChevron, IconEdit, IconLabel } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { MacroInline } from './MacroInline';

type Phase =
  | { kind: 'scan' }
  | { kind: 'loading'; text: string }
  | { kind: 'found'; food: FoodItem }
  | { kind: 'manual'; barcode?: string }
  | { kind: 'notfound'; barcode?: string; error?: string };

interface FoodSheetProps {
  mode: 'barcode' | 'label';
  onAdd: (name: string, item: MealItem, source: 'barcode' | 'label') => void;
  onClose: () => void;
}

/**
 * Flujo de alimento envasado:
 *   código → caché local (foods) → OpenFoodFacts → [no está] → foto de la etiqueta con IA → caché
 * Si no hay IA, los valores se escriben a mano. Todo lo encontrado se guarda en `foods`, así que el segundo escaneo es instantáneo y offline.
 */
export function FoodSheet({ mode, onAdd, onClose }: FoodSheetProps) {
  const { repo, invalidate } = useAppData();
  const { client } = useAISettings();
  const [phase, setPhase] = useState<Phase>(mode === 'barcode' ? { kind: 'scan' } : { kind: 'notfound' });
  const [manual, setManual] = useState('');
  const [grams, setGrams] = useState(100);
  const [cameraError, setCameraError] = useState<string>();
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recent = useQuery((r) => r.allFoods(), [], [] as FoodItem[]);

  const lookup = async (barcode: string) => {
    const code = barcode.trim();
    if (!/^\d{6,14}$/.test(code)) {
      setPhase({ kind: 'notfound', error: 'Ese código no es válido: tiene que tener entre 6 y 14 números.' });
      return;
    }
    setPhase({ kind: 'loading', text: 'Buscando el producto…' });
    try {
      const cached = await repo.foodByBarcode(code);
      if (cached) return setPhase({ kind: 'found', food: cached });
      const product = await fetchProduct(code);
      if (product) {
        await repo.saveFood(product);
        invalidate();
        return setPhase({ kind: 'found', food: product });
      }
      setPhase({ kind: 'notfound', barcode: code });
    } catch (e) {
      setPhase({ kind: 'notfound', barcode: code, error: e instanceof Error ? e.message : String(e) });
    }
  };

  useEffect(() => {
    if (phase.kind !== 'scan' || !videoRef.current) return;
    let handle: ScannerHandle | undefined;
    let cancelled = false;
    startBarcodeScanner(videoRef.current, (code) => void lookup(code))
      .then((h) => {
        if (cancelled) h.stop();
        else handle = h;
      })
      .catch((e: unknown) => setCameraError(e instanceof Error ? e.message : 'Cámara no disponible'));
    return () => {
      cancelled = true;
      handle?.stop();
    };
  }, [phase.kind]);

  const readLabel = async (file: File) => {
    const barcode = phase.kind === 'notfound' ? phase.barcode : undefined;
    setPhase({ kind: 'loading', text: 'Leyendo la tabla…' });
    try {
      const { image } = await fileToAIImage(file);
      const label = await readNutritionLabel(client, image);
      const food: FoodItem = {
        id: barcode ? `off_${barcode}` : uid('food'),
        name: label.name,
        brand: label.brand ?? undefined,
        barcode,
        per100g: label.per100g,
        source: 'label',
        updatedAt: Date.now(),
      };
      await repo.saveFood(food);
      invalidate();
      setPhase({ kind: 'found', food });
    } catch (e) {
      setPhase({ kind: 'notfound', barcode, error: e instanceof Error ? e.message : String(e) });
    }
  };

  const saveManual = async (name: string, per100g: Macros, barcode?: string) => {
    const food: FoodItem = {
      id: barcode ? `off_${barcode}` : uid('food'),
      name,
      barcode,
      per100g,
      source: 'manual',
      updatedAt: Date.now(),
    };
    await repo.saveFood(food);
    invalidate();
    setPhase({ kind: 'found', food });
  };

  return (
    <Sheet title={mode === 'barcode' ? 'Código de barras' : 'Tabla nutricional'} onClose={onClose}>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void readLabel(f);
        }}
      />

      <div className="col">
        {phase.kind === 'scan' && (
          <>
            {cameraError ? (
              <div className="note">No puedo usar la cámara. Escribe el número que hay debajo del código de barras.</div>
            ) : (
              <video ref={videoRef} className="scanner-video" muted playsInline />
            )}
            <div className="row">
              <input
                className="input num"
                inputMode="numeric"
                placeholder="Número del código"
                aria-label="Número del código de barras"
                value={manual}
                onChange={(e) => setManual(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void lookup(manual)}
              />
              <button className="btn btn-primary" disabled={!manual.trim()} onClick={() => void lookup(manual)}>
                Buscar
              </button>
            </div>
          </>
        )}

        {phase.kind === 'loading' && (
          <div className="empty" role="status">
            <div className="spinner" />
            <p>{phase.text}</p>
          </div>
        )}

        {phase.kind === 'notfound' && (
          <>
            {phase.error && <div className="note warn">{phase.error}</div>}
            {phase.barcode && !phase.error && <div className="note">Este producto todavía no está en la base de datos pública.</div>}
            <p className="muted small">
              Añádelo con los valores «por 100 g» del envase. Solo hay que hacerlo una vez: queda guardado en tu lista
              {phase.barcode ? ' con su código' : ''}.
            </p>
            {client && (
              <button className="btn btn-primary btn-block" onClick={() => fileRef.current?.click()}>
                <IconLabel size={18} /> Leer la tabla con una foto
              </button>
            )}
            <button
              className={`btn btn-block${client ? '' : ' btn-primary'}`}
              onClick={() => setPhase({ kind: 'manual', barcode: phase.barcode })}
            >
              <IconEdit size={18} /> Escribir los valores
            </button>
            {mode === 'barcode' && (
              <button className="btn btn-ghost btn-block" onClick={() => setPhase({ kind: 'scan' })}>
                <IconCamera size={18} /> Volver a escanear
              </button>
            )}
            {!client && <p className="tiny faint">Con la IA conectada en Ajustes, basta con una foto de la tabla.</p>}
          </>
        )}

        {phase.kind === 'manual' && <ManualFood onSave={(name, macros) => void saveManual(name, macros, phase.barcode)} />}

        {phase.kind === 'found' && (
          <>
            <div>
              <div className="title">{phase.food.name}</div>
              <div className="small faint num">
                {phase.food.brand ? `${phase.food.brand} · ` : ''}
                {fmtNum(phase.food.per100g.kcal)} kcal por 100 g
              </div>
            </div>
            <div className="review-item">
              <div className="spread">
                <span className="small muted">Cantidad</span>
                <span className="num strong">{grams} g</span>
              </div>
              <input
                type="range"
                min={5}
                max={500}
                step={5}
                value={grams}
                aria-label="Gramos"
                onChange={(e) => setGrams(Number(e.target.value))}
              />
              <MacroInline m={scaleMacros(phase.food.per100g, grams)} />
            </div>
            <button
              className="btn btn-primary btn-block num"
              onClick={() => onAdd(phase.food.name, { name: phase.food.name, grams, ...scaleMacros(phase.food.per100g, grams) }, mode)}
            >
              Añadir · {fmtNum(scaleMacros(phase.food.per100g, grams).kcal)} kcal
            </button>
          </>
        )}

        {(phase.kind === 'scan' || phase.kind === 'notfound') && recent.length > 0 && (
          <>
            <h2 className="section-title">Guardados</h2>
            <div className="list">
              {[...recent]
                .sort((a, b) => b.updatedAt - a.updatedAt)
                .slice(0, 8)
                .map((f) => (
                  <button key={f.id} className="list-row" onClick={() => setPhase({ kind: 'found', food: f })}>
                    <span className="faint" style={{ display: 'flex' }}>
                      <IconBarcode size={20} />
                    </span>
                    <span className="grow">
                      <span className="title">{f.name}</span>
                      <br />
                      <span className="tiny faint num">
                        {f.brand ? `${f.brand} · ` : ''}
                        {fmtNum(f.per100g.kcal)} kcal por 100 g
                      </span>
                    </span>
                    <span className="chevron">
                      <IconChevron size={20} />
                    </span>
                  </button>
                ))}
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}

function ManualFood({ onSave }: { onSave: (name: string, m: Macros) => void }) {
  const [name, setName] = useState('');
  const [m, setM] = useState<Macros>({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  const field = (key: keyof Macros, label: string, max: number) => (
    <label className="field">
      {label}
      <DecimalInput className="input" label={label} value={m[key]} max={max} onChange={(n) => setM((x) => ({ ...x, [key]: n }))} />
    </label>
  );
  return (
    <>
      <label className="field">
        Nombre
        <input className="input" autoFocus value={name} maxLength={60} placeholder="Ej: Yogur natural" onChange={(e) => setName(e.target.value)} />
      </label>
      <p className="small muted">Valores por 100 g:</p>
      <div className="grid-2">
        {field('kcal', 'Calorías (kcal)', 900)}
        {field('protein', 'Proteína (g)', 100)}
        {field('carbs', 'Hidratos (g)', 100)}
        {field('fat', 'Grasa (g)', 100)}
      </div>
      <button className="btn btn-primary btn-block" disabled={!name.trim() || m.kcal <= 0} onClick={() => onSave(name.trim(), m)}>
        Guardar alimento
      </button>
    </>
  );
}
