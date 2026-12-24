import { describe, expect, it } from 'vitest';
import { normalize, parseFoodText } from '../../src/core/foodText';
import { kcalFromMacros } from '../../src/core/macros';
import { BUILTIN_FOODS } from '../../src/data/foodDb';

describe('alimentos de serie', () => {
  it('las calorías cuadran con sus macros (detecta erratas)', () => {
    for (const { name, per100g: m } of BUILTIN_FOODS) {
      // La cerveza lleva alcohol: 7 kcal por gramo que no son ningún macro.
      if (name === 'Cerveza') continue;
      const diff = Math.abs(kcalFromMacros(m) - m.kcal);
      // La fibra y el redondeo explican hasta un 20 %, o 12 kcal en lo que casi no tiene.
      expect(diff, `${name}: ${m.kcal} frente a ${Math.round(kcalFromMacros(m))}`).toBeLessThanOrEqual(Math.max(12, m.kcal * 0.2));
      expect(m.protein + m.carbs + m.fat, name).toBeLessThanOrEqual(100);
    }
  });

  it('no hay alias repetidos ni con tildes, que no se encontrarían', () => {
    const all = BUILTIN_FOODS.flatMap((f) => f.aliases);
    expect(all.filter((a, i) => all.indexOf(a) !== i)).toEqual([]);
    for (const a of all) expect(normalize(a)).toBe(a);
  });

  it('cada nombre se reconoce al escribirlo tal cual', () => {
    const conAlias = (t: string) => parseFoodText(t, BUILTIN_FOODS).items.map((i) => i.name);
    expect(conAlias('200 g de patatas fritas')).toEqual(['Patatas fritas']);
    expect(conAlias('un yogur griego')).toEqual(['Yogur griego']);
    expect(conAlias('un yogur')).toEqual(['Skyr / yogur proteico']);
    expect(conAlias('30 g de mantequilla de cacahuete')).toEqual(['Crema de cacahuete']);
  });
});
