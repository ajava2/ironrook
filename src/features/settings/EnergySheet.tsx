import { useState } from 'react';
import { ACTIVITY, ADULT_AGE, PACE, planTargets } from '../../core/energy';
import { fmtNum } from '../../core/format';
import type { Activity, BodyInfo, GoalPace, Profile, Sex } from '../../core/types';
import { useAppData, useLoad } from '../../state/AppData';
import { DecimalInput } from '../../ui/DecimalInput';
import { Sheet } from '../../ui/Sheet';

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
  const [body, setBody] = useState<Partial<BodyInfo>>(profile.body ?? { activity: 'light', pace: 'keep' });
  const set = <K extends keyof BodyInfo>(k: K, v: BodyInfo[K]) => setBody((b) => ({ ...b, [k]: v }));

  const { sex, age, activity, pace } = body;
  const ready = sex && age && age >= 14 && age <= 100 && activity && pace && kg >= 30 && kg <= 300 && cm >= 120 && cm <= 230;
  const plan = ready ? planTargets({ sex, age, activity, pace }, kg, cm) : undefined;
  const minor = age !== undefined && age >= 14 && age < ADULT_AGE;

  const apply = async () => {
    if (!plan || !ready) return;
    const next: Profile = { ...profile, weightKg: kg, heightCm: cm, body: { sex, age, activity, pace }, targets: plan.targets };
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
          Cuánto te mueves
          <div className="segmented inset" role="group" aria-label="Cuánto te mueves">
            {(Object.keys(ACTIVITY) as Activity[]).map((a) => (
              <button key={a} type="button" aria-pressed={activity === a} onClick={() => set('activity', a)}>
                {ACTIVITY[a].label}
              </button>
            ))}
          </div>
          {activity && <span className="hint">{ACTIVITY[activity].hint}</span>}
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

        {plan ? (
          <div className="card inset col" role="status">
            <div>
              <span className="big-num">{fmtNum(plan.targets.kcal)} kcal</span> <span className="small muted">al día</span>
            </div>
            <p className="small muted num">
              Proteína {plan.targets.protein} g · Hidratos {plan.targets.carbs} g · Grasa {plan.targets.fat} g
            </p>
            <p className="small faint num">Para mantenerte gastas unas {fmtNum(plan.maintenance)} kcal.</p>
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
        <p className="tiny faint">
          Es una estimación (fórmula de Mifflin-St Jeor). Mira cómo cambia tu peso dos o tres semanas y ajústala. No sustituye a un profesional
          si tienes alguna enfermedad, estás embarazada o has tenido problemas con la comida.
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
