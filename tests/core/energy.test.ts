import { describe, expect, it } from 'vitest';
import { activityForDays, planAdvice, planTargets, restingKcal } from '../../src/core/energy';
import { kcalFromMacros } from '../../src/core/macros';
import { ProfileSchema } from '../../src/core/schemas';
import type { BodyInfo } from '../../src/core/types';
import { DEFAULT_PROFILE } from '../../src/data/defaults';

const man: BodyInfo = { sex: 'male', age: 25, activity: 'medium', pace: 'keep' };

describe('calculadora de objetivos', () => {
  it('Mifflin-St Jeor: 80 kg, 180 cm, 25 años', () => {
    expect(restingKcal(man, 80, 180)).toBe(1805);
    expect(restingKcal({ sex: 'female', age: 25 }, 60, 165)).toBeCloseTo(1345.25);
  });

  it('perder baja y ganar sube respecto a mantenerse', () => {
    const kcal = (pace: BodyInfo['pace']) => planTargets({ ...man, pace }, 80, 180).targets.kcal;
    expect([kcal('lose'), kcal('keep'), kcal('gain')]).toEqual([2300, 2800, 3100]);
  });

  it('a un menor nunca le propone comer menos de lo que gasta', () => {
    const p = planTargets({ ...man, age: 16, pace: 'lose' }, 60, 170);
    expect(p.targets.kcal).toBeGreaterThanOrEqual(p.maintenance);
  });

  it('para cualquier persona da macros positivos que cuadran y que se pueden guardar', () => {
    for (const sex of ['male', 'female'] as const)
      for (const age of [14, 18, 40, 100])
        for (const activity of ['low', 'high'] as const)
          for (const pace of ['lose', 'keep', 'gain'] as const)
            for (const [kg, cm] of [[35, 140], [70, 175], [200, 200]] as const) {
              const { targets } = planTargets({ sex, age, activity, pace }, kg, cm);
              expect(Math.abs(kcalFromMacros(targets) - targets.kcal)).toBeLessThan(10);
              expect(targets.kcal).toBeGreaterThanOrEqual(1200);
              ProfileSchema.parse({ ...DEFAULT_PROFILE, targets, body: { sex, age, activity, pace } });
            }
  });
});

describe('días de entreno y consejo', () => {
  it('los días dan el factor de actividad', () => {
    expect([0, 1, 3, 4, 5, 6, 7].map(activityForDays)).toEqual(['low', 'light', 'light', 'medium', 'medium', 'high', 'high']);
  });
  it('hace la cuenta de Mifflin-St Jeor paso a paso', () => {
    const plan = planTargets({ sex: 'male', age: 30, activity: activityForDays(4), pace: 'gain', days: 4 }, 80, 180);
    // 10·80 + 6,25·180 − 5·30 + 5 = 1780; × 1,55 = 2759; + 10 % = 3035
    expect(plan).toMatchObject({ resting: 1780, maintenance: 2750, targets: { kcal: 3050 } });
  });
  it('a un menor no le habla de bajar de peso', () => {
    const body = { sex: 'female', age: 16, activity: 'light', pace: 'lose', days: 3 } as const;
    expect(planAdvice(body, planTargets(body, 60, 165), 60)).not.toMatch(/bajar/);
  });
});
