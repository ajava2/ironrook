import { remainingMacros, sumMacros } from '../core/macros';
import { dailyTargets, type DailyTargets } from '../core/targets';
import type { ISODate, Macros, MealEntry, Workout } from '../core/types';
import { EXERCISE_MAP } from '../data/catalog';
import { useAppData, useLoad } from './AppData';

export interface DaySummary extends DailyTargets {
  meals: MealEntry[];
  workouts: Workout[];
  consumed: Macros;
  remaining: Macros;
  loading: boolean;
}

/** Comidas, entrenos (incluido el que está en curso) y objetivo dinámico de un día. */
export function useDaySummary(date: ISODate): DaySummary {
  const { profile } = useAppData();
  const data = useLoad(
    async (r) => {
      const [meals, workouts, active] = await Promise.all([r.mealsOn(date), r.workoutsOn(date), r.getActiveWorkout()]);
      return { date, meals, workouts: active && active.date === date ? [...workouts, active] : workouts };
    },
    [date],
  );
  const loading = data?.date !== date;
  const meals: MealEntry[] = loading ? [] : data.meals;
  const workouts: Workout[] = loading ? [] : data.workouts;
  const consumed = sumMacros(meals.flatMap((m) => m.items));
  const daily = dailyTargets(profile, workouts, EXERCISE_MAP);
  return { ...daily, meals, workouts, consumed, loading, remaining: remainingMacros(daily.targets, consumed) };
}
