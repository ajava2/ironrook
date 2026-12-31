import { KCAL_PER_GRAM } from './macros';
import { fmtNum } from './format';
import type { Activity, BodyInfo, GoalPace, Macros } from './types';

export const ACTIVITY: Record<Activity, { factor: number; label: string; hint: string }> = {
  low: { factor: 1.2, label: 'Poca', hint: 'No entrenas ningún día' },
  light: { factor: 1.375, label: 'Ligera', hint: 'Entrenas 1-3 días por semana' },
  medium: { factor: 1.55, label: 'Moderada', hint: 'Entrenas 4-5 días por semana' },
  high: { factor: 1.725, label: 'Alta', hint: 'Entrenas 6-7 días por semana' },
};

/** Factor de actividad que corresponde a los días de entreno, según la tabla que suele acompañar a la fórmula. */
export function activityForDays(days: number): Activity {
  if (days <= 0) return 'low';
  if (days <= 3) return 'light';
  return days <= 5 ? 'medium' : 'high';
}

export const PACE: Record<GoalPace, { factor: number; protein: number; label: string }> = {
  gain: { factor: 1.1, protein: 1.8, label: 'Ganar músculo' },
  keep: { factor: 1, protein: 1.6, label: 'Mantenerme' },
  lose: { factor: 0.82, protein: 2, label: 'Perder grasa' },
};

export const ADULT_AGE = 18;
/** Por debajo de esto no se propone nada sin un profesional. */
const FLOOR_KCAL = { male: 1500, female: 1200 } as const;
const FAT_PER_KG = 0.9;

/** Gasto en reposo, Mifflin-St Jeor: 10·kg + 6,25·cm − 5·años + 5 (hombre) o − 161 (mujer). */
export function restingKcal(b: Pick<BodyInfo, 'sex' | 'age'>, kg: number, cm: number): number {
  return 10 * kg + 6.25 * cm - 5 * b.age + (b.sex === 'male' ? 5 : -161);
}

export interface EnergyPlan {
  /** Gasto en reposo, sin moverse. */
  resting: number;
  maintenance: number;
  targets: Macros;
}

/**
 * Objetivo diario. Proteína y grasa salen del peso y los hidratos se llevan el resto. La fórmula es de adultos: a un menor
 * nunca se le propone comer menos de lo que gasta.
 */
export function planTargets(b: BodyInfo, kg: number, cm: number): EnergyPlan {
  const pace = b.age < ADULT_AGE && b.pace === 'lose' ? PACE.keep : PACE[b.pace];
  const maintenance = restingKcal(b, kg, cm) * ACTIVITY[b.activity].factor;
  const kcal = Math.round(Math.max(FLOOR_KCAL[b.sex], maintenance * pace.factor) / 50) * 50;
  // Con mucho peso, 2 g/kg se comerían todas las calorías: como mucho un 35 % de proteína y un 30 % de grasa.
  const protein = Math.round(Math.min(kg * pace.protein, (kcal * 0.35) / KCAL_PER_GRAM.protein));
  const fat = Math.round(Math.min(kg * FAT_PER_KG, (kcal * 0.3) / KCAL_PER_GRAM.fat));
  const carbs = Math.round((kcal - protein * KCAL_PER_GRAM.protein - fat * KCAL_PER_GRAM.fat) / KCAL_PER_GRAM.carbs);
  return { resting: Math.round(restingKcal(b, kg, cm)), maintenance: Math.round(maintenance / 50) * 50, targets: { kcal, protein, carbs, fat } };
}

/** Recomendación corta para llevar el plan a la práctica. Dos o tres frases, sin prometer resultados. */
export function planAdvice(b: BodyInfo, plan: EnergyPlan, kg: number): string {
  const { protein } = plan.targets;
  const meals = `Reparte la proteína en 4 comidas de unos ${Math.round(protein / 4)} g.`;
  const perWeek = (low: number, high: number) => `${fmtNum((kg * low) / 100, 1)}-${fmtNum((kg * high) / 100, 1)} kg por semana`;
  const train = (b.days ?? 1) === 0 ? ' Entrenar fuerza 2 o 3 días te ayudará más que cualquier ajuste de comida.' : '';
  if (b.pace === 'gain') return `${meals} Lo razonable es subir ${perWeek(0.25, 0.5)}: si subes más rápido, quita 150 kcal; si no subes, súmalas.${train}`;
  if (b.pace === 'lose' && b.age >= ADULT_AGE) {
    // Con el mínimo de calorías por delante, el recorte real puede ser pequeño.
    return `${meals} Lo razonable es bajar ${perWeek(0.5, 0.8)} y mantener las pesas para no perder músculo. Si te notas sin fuerza, súmale 150 kcal.${train}`;
  }
  return `${meals} Pésate un par de días por semana: si en tres semanas el peso se mueve sin querer, ajusta 150 kcal.${train}`;
}
