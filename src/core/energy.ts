import { KCAL_PER_GRAM } from './macros';
import type { Activity, BodyInfo, GoalPace, Macros } from './types';

export const ACTIVITY: Record<Activity, { factor: number; label: string; hint: string }> = {
  low: { factor: 1.2, label: 'Poca', hint: 'Sentado casi todo el día' },
  light: { factor: 1.375, label: 'Algo', hint: 'Entrenas 1-3 días por semana' },
  medium: { factor: 1.55, label: 'Bastante', hint: 'Entrenas 3-5 días por semana' },
  high: { factor: 1.725, label: 'Mucha', hint: 'Entrenas 6-7 días o trabajas de pie' },
};

export const PACE: Record<GoalPace, { factor: number; protein: number; label: string }> = {
  lose: { factor: 0.82, protein: 2, label: 'Perder grasa' },
  keep: { factor: 1, protein: 1.6, label: 'Mantenerme' },
  gain: { factor: 1.1, protein: 1.8, label: 'Ganar músculo' },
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
  return { maintenance: Math.round(maintenance / 50) * 50, targets: { kcal, protein, carbs, fat } };
}
