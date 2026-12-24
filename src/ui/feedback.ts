let ctx: AudioContext | undefined;

/** iOS solo permite crear/reanudar el AudioContext dentro de un gesto del usuario. */
export function unlockAudio(): void {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = undefined;
  }
}

export function beep(times = 3): void {
  if (!ctx) return;
  const now = ctx.currentTime;
  for (let i = 0; i < times; i++) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = i === times - 1 ? 1320 : 880;
    gain.gain.setValueAtTime(0.0001, now + i * 0.22);
    gain.gain.exponentialRampToValueAtTime(0.25, now + i * 0.22 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.22 + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + i * 0.22);
    osc.stop(now + i * 0.22 + 0.18);
  }
}

/** Avisos del reloj de asaltos, distintos para reconocerlos sin mirar la pantalla. */
export type Cue = 'start' | 'end' | 'warn' | 'tick';

const CUES: Record<Cue, { hz: number; at: number[]; sec: number; buzz: number[] }> = {
  start: { hz: 1320, at: [0], sec: 0.7, buzz: [500] },
  end: { hz: 880, at: [0, 0.3, 0.6], sec: 0.22, buzz: [200, 100, 200, 100, 200] },
  warn: { hz: 1100, at: [0, 0.16], sec: 0.08, buzz: [80, 60, 80] },
  tick: { hz: 700, at: [0], sec: 0.08, buzz: [40] },
};

export function cue(kind: Cue): void {
  const { hz, at, sec, buzz } = CUES[kind];
  vibrate(buzz);
  if (!ctx) return;
  for (const delay of at) {
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.3, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + sec);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + sec + 0.02);
  }
}

export function vibrate(pattern: number | number[]): void {
  if ('vibrate' in navigator) navigator.vibrate(pattern);
}
