import { describe, expect, it } from 'vitest';
import { elapsedSec, intervalAt, pauseTimer, resumeTimer, skipPhase, type IntervalPlan } from '../../src/core/intervals';

const plan: IntervalPlan = { work: [180, 180, 180], restSec: 60, prepSec: 10 };
const at = (sec: number) => {
  const { phase, round, remaining, completed } = intervalAt(plan, sec);
  return [phase, round, remaining, completed];
};

describe('intervalAt', () => {
  it('recorre preparación, asalto y descanso', () => {
    expect(at(0)).toEqual(['prep', 0, 10, 0]);
    expect(at(10)).toEqual(['work', 0, 180, 0]);
    expect(at(189)).toEqual(['work', 0, 1, 0]);
    expect(at(190)).toEqual(['rest', 1, 60, 1]);
    expect(at(250)).toEqual(['work', 1, 180, 1]);
  });

  it('no hay descanso tras el último asalto', () => {
    const total = 10 + 3 * 180 + 2 * 60;
    expect(at(total - 1)).toEqual(['work', 2, 1, 2]);
    expect(at(total)).toEqual(['done', 2, 0, 3]);
  });

  it('se pone al día si el móvil ha estado bloqueado', () => {
    // 440 s = 10 + 180 + 60 + 180 + 10: diez segundos dentro del segundo descanso.
    expect(at(440)).toEqual(['rest', 2, 50, 2]);
    expect(at(99_999)[0]).toBe('done');
  });

  it('sin descanso ni preparación pasa de un asalto al siguiente', () => {
    const p = { work: [30, 30], restSec: 0, prepSec: 0 };
    expect(intervalAt(p, 0).phase).toBe('work');
    expect(intervalAt(p, 30)).toMatchObject({ phase: 'work', round: 1, completed: 1 });
  });
});

describe('pausar, seguir y saltar', () => {
  const t0 = 1_000_000;
  it('la pausa no gasta tiempo', () => {
    const paused = pauseTimer({ startedAt: t0, from: 0 }, t0 + 50_000);
    expect(elapsedSec(paused, t0 + 500_000)).toBe(50);
    const resumed = resumeTimer(paused, t0 + 500_000);
    expect(elapsedSec(resumed, t0 + 510_000)).toBe(60);
    expect(resumed.pausedAt).toBeUndefined();
  });

  it('saltar el descanso empieza el asalto siguiente', () => {
    const now = t0 + 200_000; // 10 s de descanso
    const { timer, worked } = skipPhase({ startedAt: t0, from: 0 }, plan, now);
    expect(worked).toBeUndefined();
    expect(intervalAt(plan, elapsedSec(timer, now))).toMatchObject({ phase: 'work', round: 1, remaining: 180 });
  });

  it('cortar un asalto apunta lo que ha durado de verdad', () => {
    const now = t0 + 70_400; // 60,4 s de asalto
    const { timer, worked } = skipPhase({ startedAt: t0, from: 0 }, plan, now);
    expect(worked).toBe(60);
    const cut = { ...plan, work: [60, 180, 180] };
    expect(intervalAt(cut, elapsedSec(timer, now))).toMatchObject({ phase: 'rest', round: 1, completed: 1, remaining: 60 });
  });
});
