import { useEffect, useRef, useState, type ReactNode } from 'react';
import { today } from '../../core/dates';
import { mealsToCSV, setsToCSV, weightsToCSV } from '../../core/exportCsv';
import { fmtNum, plural, searchKey } from '../../core/format';
import { kcalFromMacros } from '../../core/macros';
import type { Profile } from '../../core/types';
import { EXERCISE_MAP } from '../../data/catalog';
import { MAIN_DEFAULT_NAME, MAIN_ID, NAME_MAX } from '../../data/people';
import { createAIClient } from '../../services/ai';
import { getPbToken, pbLogin, pbLogout, syncWithPocketBase } from '../../services/pocketbase';
import { checkEngelsSettings, type EngelsSettings } from '../../services/engels';
import type { AIProviderId, AISettings } from '../../services/settings';
import { useAppData, useLoad } from '../../state/AppData';
import { useAISettings } from '../../state/useAISettings';
import { useEngels } from '../../state/useEngels';
import { useConfirm } from '../../ui/Confirm';
import { DecimalInput } from '../../ui/DecimalInput';
import { downloadFile } from '../../ui/download';
import { IconChevron } from '../../ui/icons';
import { PeopleSheet } from '../people/PeopleSheet';
import { EnergySheet } from './EnergySheet';

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      {label}
      {children}
      {hint && <span className="hint">{hint}</span>}
    </label>
  );
}

/** Sección que se abre al tocarla: lo que casi nadie cambia no estorba. */
function Disclosure({ title, status, children }: { title: string; status: string; children: ReactNode }) {
  return (
    <details className="card disclosure">
      <summary>
        <span>
          <h2 className="section-title">{title}</h2>
          <span className="small faint">{status}</span>
        </span>
        <span className="chevron">
          <IconChevron size={20} />
        </span>
      </summary>
      <div className="col">{children}</div>
    </details>
  );
}

export function SettingsView() {
  const { person, people } = useAppData();
  return (
    <>
      {people.length > 1 && <PeopleSection />}
      <ProfileSection />
      <AISection />
      {/* Es el asistente de la primera persona: ver `useEngels`. */}
      {person.id === MAIN_ID && <EngelsSection />}
      <DataSection />
      {/* El servidor no distingue personas: sincronizar a dos mezclaría sus datos. */}
      {person.id === MAIN_ID && <SyncSection />}
      <p className="tiny faint center">IronRook 1.4 · Tus datos se guardan solo en este dispositivo</p>
    </>
  );
}

/* ------------------------------------------------------------------ */

/** Un móvil, una persona. Esto solo sale si una versión anterior guardó a más de una, para no dejar sus datos encerrados. */
function PeopleSection() {
  const { person, people } = useAppData();
  const [open, setOpen] = useState(false);
  return (
    <section className="card col">
      <h2 className="section-title">Hay {people.length} personas en este móvil</h2>
      <p className="small muted">Ahora ves los datos de {person.name}.</p>
      <button className="btn" onClick={() => setOpen(true)}>
        Cambiar o quitar
      </button>
      {open && <PeopleSheet onClose={() => setOpen(false)} />}
    </section>
  );
}

function ProfileSection() {
  const { profile, person, people, setProfile, renamePerson, toast } = useAppData();
  const [draft, setDraft] = useState<Profile>(profile);
  const savedName = person.name === MAIN_DEFAULT_NAME ? '' : person.name;
  const [name, setName] = useState(savedName);
  const [calculating, setCalculating] = useState(false);
  // Al importar una copia o borrar los datos, el formulario tiene que enseñar lo nuevo.
  useEffect(() => setDraft(profile), [profile]);
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const setTarget = (k: keyof Profile['targets'], v: number) => setDraft((d) => ({ ...d, targets: { ...d.targets, [k]: v } }));
  const fromMacros = Math.round(kcalFromMacros(draft.targets));
  const mismatch = Math.abs(fromMacros - draft.targets.kcal) > 100;
  const renamed = name.trim() !== savedName;
  const changed = renamed || JSON.stringify(draft) !== JSON.stringify(profile);

  const save = async () => {
    try {
      await setProfile(draft);
      if (renamed) await renamePerson(person.id, name.trim() || MAIN_DEFAULT_NAME);
      toast('Cambios guardados', 'success');
    } catch {
      toast('Hay algún valor fuera de lo normal. Revísalo y vuelve a guardar.', 'error');
    }
  };

  const num = (label: string, value: number, onChange: (n: number) => void, integer = false) => (
    <Field label={label}>
      <DecimalInput className="input" label={label} value={value} integer={integer} onChange={onChange} />
    </Field>
  );

  return (
    <section className="card col">
      <h2 className="section-title">{people.length > 1 ? `Objetivos de ${person.name}` : 'Tú y tus objetivos'}</h2>
      <Field label="Cómo te llamas (opcional)">
        <input className="input" value={name} maxLength={NAME_MAX} autoComplete="given-name" onChange={(e) => setName(e.target.value)} />
      </Field>
      <button className={`btn${profile.body ? '' : ' btn-primary'}`} onClick={() => setCalculating(true)}>
        Calcular mis calorías
      </button>
      <p className="tiny faint">Con tu peso, altura, edad, sexo, días de entreno y objetivo. Es una estimación: ajústala según cambie tu peso.</p>
      <div className="grid-2">
        {num('Altura (cm)', draft.heightCm, (n) => set('heightCm', n))}
        {num('Peso (kg)', draft.weightKg, (n) => set('weightKg', n))}
      </div>
      <Field label="Qué buscas" hint="El coach lo tiene en cuenta. Cuéntale también lesiones o lo que no comes.">
        <input className="input" value={draft.goal} maxLength={200} onChange={(e) => set('goal', e.target.value)} />
      </Field>
      <div className="grid-2">
        {num('Calorías al día', draft.targets.kcal, (n) => setTarget('kcal', n), true)}
        {num('Proteína (g)', draft.targets.protein, (n) => setTarget('protein', n), true)}
        {num('Hidratos (g)', draft.targets.carbs, (n) => setTarget('carbs', n), true)}
        {num('Grasa (g)', draft.targets.fat, (n) => setTarget('fat', n), true)}
      </div>
      {mismatch && (
        <p className="note warn">
          Los gramos que has puesto suman {fmtNum(fromMacros)} kcal, no {fmtNum(draft.targets.kcal)}. Ajusta uno de los dos.
        </p>
      )}
      <Field label="Descanso entre series">
        <select className="input" value={draft.restSec} onChange={(e) => set('restSec', Number(e.target.value))}>
          {[...new Set([30, 45, 60, 90, 120, 150, 180, 240, draft.restSec])]
            .sort((a, b) => a - b)
            .map((s) => (
              <option key={s} value={s}>
                {s < 60 ? `${s} s` : `${fmtNum(s / 60, 1)} min`}
              </option>
            ))}
        </select>
      </Field>
      <div className="grid-2">
        {num('Extra tras pierna (kcal)', draft.legDayBonusKcal, (n) => set('legDayBonusKcal', n), true)}
        {num('A partir de (series)', draft.legDaySetThreshold, (n) => set('legDaySetThreshold', n), true)}
      </div>
      <p className="tiny faint">Los días con muchas series de pierna, tu objetivo sube esas calorías en hidratos. Con 0 no cambia nunca.</p>
      <button className="btn btn-primary" disabled={!changed} onClick={() => void save()}>
        Guardar
      </button>
      {calculating && <EnergySheet onClose={() => setCalculating(false)} />}
    </section>
  );
}

/* ------------------------------------------------------------------ */

const PROVIDERS: { id: AIProviderId; label: string }[] = [
  { id: 'gemini', label: 'Google Gemini (gratis)' },
  { id: 'claude', label: 'Claude (de pago)' },
  { id: 'groq', label: 'Groq (gratis)' },
  { id: 'ollama', label: 'Ollama (en tu ordenador)' },
  { id: 'local', label: 'Ninguna' },
];

function AISection() {
  const { settings, save, client } = useAISettings();
  const { toast } = useAppData();
  const [draft, setDraft] = useState<AISettings>(settings);
  const [reveal, setReveal] = useState(false);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{ ok?: boolean; text: string }>();
  const set = <K extends keyof AISettings>(k: K, v: AISettings[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const test = async () => {
    const candidate = createAIClient(draft);
    if (!candidate) {
      toast('Falta la clave o la dirección', 'warn');
      return;
    }
    setTesting(true);
    setResult({ text: `Preguntando a ${candidate.label}…` });
    try {
      await candidate.chat([{ role: 'user', content: 'Responde solo con la palabra OK.' }], { onRetry: (text) => setResult({ text }) });
      setResult({ ok: true, text: `${candidate.label} responde bien. Ya puedes guardar.` });
    } catch (e) {
      // Se queda escrito en la pantalla: un aviso que se va solo no da tiempo a leer qué hacer.
      setResult({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setTesting(false);
    }
  };

  const text = (label: string, key: 'geminiModel' | 'claudeModel' | 'groqModel' | 'groqVisionModel' | 'ollamaUrl' | 'ollamaModel' | 'ollamaVisionModel', hint?: string) => (
    <Field label={label} hint={hint}>
      <input className="input" value={draft[key]} onChange={(e) => set(key, e.target.value)} />
    </Field>
  );
  const secret = (label: string, key: 'geminiKey' | 'claudeKey' | 'groqKey', hint: string, placeholder: string) => (
    <Field label={label} hint={hint}>
      <input
        className="input"
        type={reveal ? 'text' : 'password'}
        autoComplete="off"
        value={draft[key]}
        onChange={(e) => set(key, e.target.value)}
        placeholder={placeholder}
      />
    </Field>
  );

  return (
    <Disclosure title="Inteligencia artificial" status={client ? `Conectada: ${client.label}` : 'Sin conectar. Es opcional.'}>
      <p className="small muted">Sirve para reconocer platos y etiquetas en una foto y para hablar libremente con el coach.</p>
      <Field label="Servicio">
        <select className="input" value={draft.provider} onChange={(e) => set('provider', e.target.value as AIProviderId)}>
          {PROVIDERS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </Field>

      {draft.provider === 'gemini' && (
        <>
          {secret('Clave', 'geminiKey', 'Se crea gratis en aistudio.google.com/apikey', 'Empieza por AIza')}
          {text('Modelo', 'geminiModel')}
        </>
      )}
      {draft.provider === 'claude' && (
        <>
          {secret('Clave', 'claudeKey', 'Se crea en platform.claude.com. Se paga por uso y va aparte: la suscripción de claude.ai no sirve aquí.', 'Empieza por sk-ant-')}
          {text('Modelo', 'claudeModel')}
        </>
      )}
      {draft.provider === 'groq' && (
        <>
          {secret('Clave', 'groqKey', 'Se crea gratis en console.groq.com/keys', 'Empieza por gsk_')}
          {text('Modelo para texto', 'groqModel')}
          {text('Modelo para fotos', 'groqVisionModel')}
        </>
      )}
      {draft.provider === 'ollama' && (
        <>
          {text('Dirección', 'ollamaUrl', 'Ollama tiene que arrancar con OLLAMA_ORIGINS=* para aceptar esta app.')}
          {text('Modelo para texto', 'ollamaModel')}
          {text('Modelo para fotos', 'ollamaVisionModel')}
        </>
      )}
      {(draft.provider === 'gemini' || draft.provider === 'claude' || draft.provider === 'groq') && (
        <label className="check">
          <input type="checkbox" checked={reveal} onChange={(e) => setReveal(e.target.checked)} /> Mostrar la clave
        </label>
      )}

      <p className="note">La clave se queda en este dispositivo. No se incluye en las copias de seguridad.</p>
      {result && (
        <p className={`note${result.ok === false ? ' warn' : ''}`} role="status">
          {result.text}
        </p>
      )}

      <div className="grid-2">
        <button className="btn" disabled={testing} onClick={() => void test()}>
          {testing ? <div className="spinner" /> : 'Probar'}
        </button>
        <button
          className="btn btn-primary"
          onClick={() => {
            const { pocketbaseUrl: _url, pocketbaseEmail: _email, ...ai } = draft;
            save(ai);
            toast('Configuración guardada', 'success');
          }}
        >
          Guardar
        </button>
      </div>
    </Disclosure>
  );
}

/* ------------------------------------------------------------------ */

function EngelsSection() {
  const { settings, pending, error, save, send } = useEngels();
  const { toast } = useAppData();
  const [draft, setDraft] = useState<EngelsSettings>(settings);
  const [reveal, setReveal] = useState(false);
  const [sending, setSending] = useState(false);
  const set = <K extends keyof EngelsSettings>(k: K, v: EngelsSettings[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const waiting = `${plural(pending, 'entreno', 'entrenos')} por enviar`;
  const status = !settings.enabled ? 'Apagado. Es opcional.' : pending > 0 ? `Encendido · ${waiting}` : 'Encendido';

  const submit = async () => {
    const next = { ...draft, url: draft.url.trim(), token: draft.token.trim() };
    const problem = next.enabled ? checkEngelsSettings(next) : undefined;
    if (problem) {
      toast(problem, 'warn');
      return;
    }
    setDraft(next);
    toast(next.enabled ? 'Engels encendido' : 'Engels apagado', 'success');
    await save(next);
  };

  const retry = async () => {
    setSending(true);
    const r = await send();
    setSending(false);
    if (r?.error) toast(r.error, 'error');
    else if (r?.pending === 0) toast('Todo enviado a Engels', 'success');
  };

  return (
    <Disclosure title="Conectar con Engels" status={status}>
      <p className="small muted">
        Al terminar un entreno, tu asistente recibe solo la fecha, el tipo (pesas, asaltos, tiempo, cardio o mixto), cuántas series has hecho
        y los minutos. Nunca fotos, comidas, peso ni nombres.
      </p>
      <label className="check">
        <input type="checkbox" checked={draft.enabled} onChange={(e) => set('enabled', e.target.checked)} /> Enviar el resumen a Engels
      </label>
      <Field label="Dirección de Engels" hint="La dirección completa a la que se envía, con https:// delante.">
        <input
          className="input"
          inputMode="url"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          placeholder="https://…"
          value={draft.url}
          onChange={(e) => set('url', e.target.value)}
        />
      </Field>
      <Field label="Token de Engels">
        <input
          className="input"
          type={reveal ? 'text' : 'password'}
          autoComplete="off"
          value={draft.token}
          onChange={(e) => set('token', e.target.value)}
        />
      </Field>
      <label className="check">
        <input type="checkbox" checked={reveal} onChange={(e) => setReveal(e.target.checked)} /> Mostrar el token
      </label>

      {settings.enabled && pending > 0 && (
        <p className="note warn">
          {waiting}. {error} Se reintenta solo mientras la app esté abierta.
        </p>
      )}
      <p className="note">El token se queda en este dispositivo. No se incluye en las copias de seguridad.</p>

      {settings.enabled && pending > 0 && (
        <button className="btn" disabled={sending} onClick={() => void retry()}>
          {sending ? <div className="spinner" /> : 'Reintentar ahora'}
        </button>
      )}
      <button className="btn btn-primary" onClick={() => void submit()}>
        Guardar conexión
      </button>
    </Disclosure>
  );
}

/* ------------------------------------------------------------------ */

function DataSection() {
  const { repo, person, people, reload, toast } = useAppData();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const hasDemo = useLoad(async (r) => (await r.allWorkouts()).some((w) => w.demo) || (await r.allWeights()).some((w) => w.demo), []);

  // Con varias personas, el fichero dice de quién es.
  const who = people.length > 1 ? `-${searchKey(person.name).replace(/[^a-z0-9]+/g, '-')}` : '';

  const exportJson = async () => {
    const backup = await repo.exportBackup();
    downloadFile(`ironrook-copia${who}-${today()}.json`, JSON.stringify(backup, null, 2), 'application/json');
    toast('Copia descargada. Guárdala fuera del móvil.', 'success');
  };

  const exportCsv = async (kind: 'comidas' | 'series' | 'peso') => {
    const backup = await repo.exportBackup();
    const csv =
      kind === 'comidas' ? mealsToCSV(backup.meals) : kind === 'series' ? setsToCSV(backup.workouts, EXERCISE_MAP) : weightsToCSV(backup.weights);
    downloadFile(`ironrook-${kind}${who}-${today()}.csv`, csv, 'text/csv;charset=utf-8');
  };

  const importJson = async (file: File) => {
    try {
      const data: unknown = JSON.parse(await file.text());
      const ok = await confirm({
        title: '¿Recuperar esta copia?',
        text: 'Lo de la copia se suma a lo que ya tienes. Si algo está en los dos sitios, vale lo de la copia. También cambian tus objetivos.',
        confirmLabel: 'Recuperar',
      });
      if (!ok) return;
      const { records } = await repo.importBackup(data);
      await reload();
      toast(`Copia recuperada: ${fmtNum(records)} registros`, 'success');
    } catch {
      toast('Ese fichero no es una copia de IronRook', 'error');
    }
  };

  const clearDemo = async () => {
    const ok = await confirm({
      title: '¿Quitar los datos de ejemplo?',
      text: 'Lo que hayas apuntado tú se conserva.',
      confirmLabel: 'Quitar',
      danger: true,
    });
    if (!ok) return;
    await repo.clearDemoData();
    await reload();
    toast('Datos de ejemplo quitados', 'success');
  };

  const resetAll = async () => {
    const ok = await confirm({
      title: people.length > 1 ? `¿Borrar todos los datos de ${person.name}?` : '¿Borrar todos tus datos?',
      text: 'Entrenos, rutinas, comidas, peso y conversación. No se puede deshacer: descarga antes una copia.',
      confirmLabel: 'Borrar todo',
      danger: true,
    });
    if (!ok) return;
    await repo.resetAll();
    await reload();
    toast('Datos borrados');
  };

  return (
    <section className="card col">
      <h2 className="section-title">Copia de seguridad</h2>
      <p className="small muted">Tus datos solo están aquí. Si pierdes el móvil o borras el navegador, la copia es lo único que los salva.</p>
      <button className="btn btn-primary" onClick={() => void exportJson()}>
        Descargar copia
      </button>
      <button className="btn" onClick={() => fileRef.current?.click()}>
        Recuperar una copia
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void importJson(f);
        }}
      />
      <p className="small muted">Para abrir en Excel:</p>
      <div className="grid-3">
        {(['comidas', 'series', 'peso'] as const).map((k) => (
          <button key={k} className="btn btn-sm" onClick={() => void exportCsv(k)}>
            {k.charAt(0).toUpperCase() + k.slice(1)}
          </button>
        ))}
      </div>
      {hasDemo && (
        <button className="btn" onClick={() => void clearDemo()}>
          Quitar los datos de ejemplo
        </button>
      )}
      <button className="btn btn-danger" onClick={() => void resetAll()}>
        Borrar todos mis datos
      </button>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function SyncSection() {
  const { settings, save } = useAISettings();
  const { repo, invalidate, toast } = useAppData();
  const [url, setUrl] = useState(settings.pocketbaseUrl);
  const [email, setEmail] = useState(settings.pocketbaseEmail);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [logged, setLogged] = useState(Boolean(getPbToken()));

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Disclosure title="Sincronizar con tu servidor" status={logged ? `Conectado: ${email}` : 'Solo si tienes un PocketBase propio.'}>
      <Field label="Dirección del servidor">
        <input className="input" inputMode="url" placeholder="http://192.168.1.50:8090" value={url} onChange={(e) => setUrl(e.target.value)} />
      </Field>
      {!logged && (
        <div className="grid-2">
          <Field label="Correo">
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Contraseña">
            <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        </div>
      )}
      <p className="tiny faint">Las rutinas y los ejercicios propios no se sincronizan todavía, y lo que borres en un sitio no se borra en el otro.</p>
      <div className="grid-2">
        {logged ? (
          <button
            className="btn"
            onClick={() => {
              pbLogout();
              setLogged(false);
            }}
          >
            Cerrar sesión
          </button>
        ) : (
          <button
            className="btn"
            disabled={busy || !url || !email || !password}
            onClick={() =>
              void run(async () => {
                await pbLogin(url, email, password);
                save({ pocketbaseUrl: url, pocketbaseEmail: email });
                setPassword('');
                setLogged(true);
                toast('Sesión iniciada', 'success');
              })
            }
          >
            Entrar
          </button>
        )}
        <button
          className="btn btn-primary"
          disabled={busy || !url}
          onClick={() =>
            void run(async () => {
              save({ pocketbaseUrl: url, pocketbaseEmail: email });
              const r = await syncWithPocketBase(url, repo);
              invalidate();
              toast(`Sincronizado: ${r.pushed} enviados, ${r.pulled} recibidos`, 'success');
            })
          }
        >
          {busy ? <div className="spinner" /> : 'Sincronizar'}
        </button>
      </div>
    </Disclosure>
  );
}
