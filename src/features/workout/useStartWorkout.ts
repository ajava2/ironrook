import { useCallback } from 'react';
import { today } from '../../core/dates';
import { createWorkout, type WorkoutPlan } from '../../core/session';
import { useAppData } from '../../state/AppData';
import { unlockAudio } from '../../ui/feedback';

/** Empieza un entreno desde cualquier pantalla y lleva a él. Si ya hay uno a medias, no lo pisa. */
export function useStartWorkout(): (plan?: WorkoutPlan) => Promise<void> {
  const { repo, invalidate, toast } = useAppData();
  return useCallback(
    async (plan) => {
      unlockAudio();
      if (await repo.getActiveWorkout()) {
        toast('Ya tienes un entreno en marcha. Termínalo antes de empezar otro.', 'warn');
      } else {
        await repo.setActiveWorkout(createWorkout(plan, await repo.allWorkouts(), today()));
        invalidate();
      }
      window.location.hash = 'workout';
    },
    [repo, invalidate, toast],
  );
}
