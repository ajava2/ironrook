import { useState } from 'react';
import { ACTIVITY, activityForDays, ADULT_AGE, PACE, planAdvice, planTargets } from '../../core/energy';
import { fmtNum } from '../../core/format';
import type { BodyInfo, GoalPace, Profile, Sex } from '../../core/types';
import { useAppData, useLoad } from '../../state/AppData';
import { DecimalInput } from '../../ui/DecimalInput';
import { Sheet } from '../../ui/Sheet';

/** Quien usó la calculadora antigua dijo cuánto se movía, no los días: se parte de un valor dentro de esa franja. */
const DAYS_FROM = { low: 0, light: 3, medium: 4, high: 6 } as const;
const DAYS = [0, 1, 2, 3, 4, 5, 6, 7];

const SEXES: { id: Sex; label: string }[] = [
  { id: 'female', label: 'Mujer' },
  { id: 'male', label: 'Hombre' },
];

/** Calcula calorías y macros a partir de cuatro datos. Solo cambia los objetivos si se acepta el resultado. */
export function EnergySheet({ onClose }: { onClose: () => void }) {
  const { profile, setProfile, toast } = useAppData();
  // Manda lo último que has pesado, salvo que escribas otra cosa.
  const logged = useLoad((r) => r.allWeights(), []);
  const [typedKg, setKg] = useState<number>();
  const kg = typedKg ?? logged?.at(-1)?.kg ?? profile.weightKg;
  const [cm, setCm] = useState(profile.heightCm);
  const [body, setBody] = useState<Partial<BodyInfo> & { days: number }>(
    profile.body ? { ...profile.body, days: profile.body.days ?? DAYS_FROM[profile.body.activity] } : { days: 3, pace: 'keep' },
  );
  const set = <K extends keyof BodyInfo>(k: K, v: BodyInfo[K]) => setBody((b) => ({ ...b, [k]: v }));

  const { sex, age, days, pace } = body;
  const activity = activityForDays(days);
  const ready = sex && age && age >= 14 && age <= 100 && pace && kg >= 30 && kg <= 300 && cm >= 120 && cm <= 230;
  const info: BodyInfo | undefined = ready ? { sex, age, activity, pace, days } : undefined;
  const plan = info && planTargets(info, kg, cm);
  const minor = age !== undefined && age >= 14 && age < ADULT_AGE;

  const goalFactor = info ? (minor && info.pace === 'lose' ? 1 : PACE[info.pace].factor) : 1;

  const apply = async () => {
    if (!plan || !info) return;
    const next: Profile = { ...profile, weightKg: kg, heightCm: cm, body: info, targets: plan.targets };
    try {
      await setProfile(next);
    } catch {
      toast('Hay algún valor fuera de lo normal. Revísalo.', 'error');
      return;
    }
    onClose();
    toast(`Tu objetivo: ${fmtNum(plan.targets.kcal)} kcal al día`, 'success');
  };

  return (
    <Sheet title="Calcular mis calorías" onClose={onClose}>
      <div className="col">
        <div className="field">
          Sexo (cambia la fórmula)
          <div className="segmented inset" role="group" aria-label="Sexo">
            {SEXES.map((s) => (
              <button key={s.id} type="button" aria-pressed={sex === s.id} onClick={() => set('sex', s.id)}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid-3">
          <label className="field">
            Edad
            <DecimalInput className="input" label="Edad" integer max={100} value={age ?? 0} onChange={(n) => set('age', n)} />
          </label>
          <label className="field">
            Altura (cm)
            <DecimalInput className="input" label="Altura" max={230} value={cm} onChange={setCm} />
          </label>
          <label className="field">
            Peso (kg)
            <DecimalInput className="input" label="Peso" max={300} value={kg} onChange={setKg} />
          </label>
        </div>
        <div className="field">
          Días que entrenas a la semana
          <div className="segmented inset" role="group" aria-label="Días que entrenas a la semana">
            {DAYS.map((d) => (
              <button key={d} type="button" aria-pressed={days === d} onClick={() => set('days', d)}>
                {d}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          Qué quieres
          <div className="segmented inset" role="group" aria-label="Qué quieres">
            {(Object.keys(PACE) as GoalPace[]).map((p) => (
              <button key={p} type="button" aria-pressed={pace === p} onClick={() => set('pace', p)}>
                {PACE[p].label}
              </button>
            ))}
          </div>
        </div>

        {plan && info ? (
          <div className="card inset col" role="status">
            <div>
              <span className="big-num">{fmtNum(plan.targets.kcal)} kcal</span> <span className="small muted">al día</span>
            </div>
            <p className="small muted num">
              Proteína {plan.targets.protein} g · Hidratos {plan.targets.carbs} g · Grasa {plan.targets.fat} g
            </p>
            <p className="small">{planAdvice(info, plan, kg)}</p>
            <details className="how">
              <summary>Cómo sale este número</summary>
              <ol className="small muted num">
                <li>En reposo gastas unas {fmtNum(plan.resting)} kcal (fórmula de Mifflin-St Jeor, con tu peso, altura, edad y sexo).</li>
                <li>
                  Entrenando {days === 1 ? '1 día' : `${days} días`} se multiplica por {fmtNum(ACTIVITY[activity].factor, 3)}: unas {fmtNum(plan.maintenance)} kcal
                  para mantenerte.
                </li>
                <li>
                  {goalFactor === 1
                    ? 'Como es para mantenerte, se queda igual.'
                    : `Para ${PACE[info.pace].label.toLowerCase()}, un ${Math.round(Math.abs(goalFactor - 1) * 100)} % ${goalFactor > 1 ? 'más' : 'menos'}.`}
                </li>
                <li>La proteína y la grasa salen de tu peso. El resto son hidratos.</li>
              </ol>
            </details>
          </div>
        ) : (
          <p className="small muted">Rellena los datos y aquí saldrá tu objetivo.</p>
        )}
        {minor && (
          <p className="note warn">
            La fórmula está hecha para adultos, así que con menos de {ADULT_AGE} años no te propone comer menos de lo que gastas. Si quieres
            cambiar tu peso, háblalo antes con tu médico.
          </p>
        )}
        <p className="note">
          <strong>Es una estimación</strong>, no una medida: dos personas iguales pueden gastar un 10 % distinto. Mira cómo cambia tu peso dos o tres
          semanas y ajústala. No sustituye a un profesional si tienes alguna enfermedad, estás embarazada o has tenido problemas con la comida.
        </p>
      </div>
      <div className="sheet-footer">
        <button className="btn btn-primary btn-block" disabled={!plan} onClick={() => void apply()}>
          Usar este objetivo
        </button>
      </div>
    </Sheet>
  );
}
