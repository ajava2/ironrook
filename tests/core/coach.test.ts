import { describe, expect, it } from 'vitest';
import { buildCoachSystemPrompt, localDinnerAdvice, localProgress, localSwap, splitReply, topicOf, type CoachSnapshot } from '../../src/core/coach';
import { EXERCISE_MAP } from '../../src/data/catalog';
import { DEFAULT_FAVORITES, DEFAULT_PROFILE } from '../../src/data/defaults';
import { generateDemo } from '../../src/data/demo';

const demo = generateDemo('2026-10-28');

function snapshot(remaining = { kcal: 700, protein: 55, carbs: 70, fat: 20 }): CoachSnapshot {
  return {
    date: '2026-10-28',
    profile: DEFAULT_PROFILE,
    day: {
      targets: DEFAULT_PROFILE.targets,
      legDay: false,
      lowerBodySets: 0,
      bonusKcal: 0,
      consumed: { kcal: 2000 - remaining.kcal, protein: 150 - remaining.protein, carbs: 220 - remaining.carbs, fat: 65 - remaining.fat },
      remaining,
    },
    mealsToday: [],
    recentWorkouts: demo.workouts,
    weights: demo.weights,
    favorites: DEFAULT_FAVORITES,
  };
}

describe('buildCoachSystemPrompt', () => {
  it('inyecta lo que falta hoy, entrenos de la semana, peso y favoritos', () => {
    const prompt = buildCoachSystemPrompt(snapshot(), EXERCISE_MAP);
    expect(prompt).toContain('Falta: 700 kcal · P 55 g');
    expect(prompt).toContain('## Entrenos últimos 7 días');
    expect(prompt).toContain('V-Squat');
    expect(prompt).toMatch(/Tendencia \(EMA 7 días\): \d+\.?\d* kg/);
    expect(prompt).toContain('Bocadillo de lomo');
    // Nada que dé por hecho cómo es la persona.
    expect(prompt).not.toMatch(/estudiante|hombro delicado/i);
  });
});

describe('coach local', () => {
  it('propone cena a partir de los favoritos que mejor encajan', () => {
    const text = localDinnerAdvice(snapshot());
    expect(text).toContain('Te faltan **700 kcal**');
    expect(text).toMatch(/1\. \*\*.+\*\*/);
  });

  it('si ya no quedan kcal sugiere solo proteína', () => {
    expect(localDinnerAdvice(snapshot({ kcal: 50, protein: 10, carbs: 0, fat: 0 }))).toContain('skyr');
  });

  it('analiza la progresión del último mes, no solo la de pierna', () => {
    const text = localProgress(snapshot(), EXERCISE_MAP);
    expect(text).toContain('V-Squat');
    expect(text).toMatch(/máximo estimado [\d,]+ → [\d,]+ kg/);
    expect(text).not.toContain('pierna');
  });

  it('sustituye un ejercicio por otros del mismo músculo y clase', () => {
    expect(localSwap('smith_incline_press', EXERCISE_MAP)).toContain('Press inclinado en máquina');
    const bag = localSwap('heavy_bag', EXERCISE_MAP);
    expect(bag).toMatch(/Manoplas|Sombra/);
    expect(bag).not.toContain('Estiramientos');
  });
});

describe('entender la conversación', () => {
  it('sabe de qué va la pregunta', () => {
    const topics = ['¿Qué puedo comer con lo que tengo en la nevera?', '¿Qué ceno hoy?', 'Me molesta el hombro, ¿qué entreno?', 'Hoy no me apetece hacer pierna', 'tengo esta hora libre', '¿Cómo voy este mes?', '¿Cuántas series de pecho hago por semana?', '¿Es buena la creatina?'];
    expect(topics.map(topicOf)).toEqual(['meal', 'meal', 'workout', 'workout', 'workout', 'progress', 'free', 'free']);
  });
  it('un bloque de comidas mal hecho no rompe la respuesta', () => {
    expect(splitReply('Prueba esto.\n```comidas\n[{"name":')).toEqual({ text: 'Prueba esto.' });
  });
  it('a un menor nunca le propone un déficit', () => {
    const s = snapshot();
    s.profile = { ...s.profile, body: { sex: 'male', age: 16, activity: 'light', pace: 'lose' } };
    expect(buildCoachSystemPrompt(s, EXERCISE_MAP)).toContain('nunca le propongas comer menos');
  });
});
