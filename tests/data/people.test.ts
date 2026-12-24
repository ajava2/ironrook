import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createWorkout, finalizeWorkout } from '../../src/core/session';
import { defaultTarget } from '../../src/core/sets';
import { DB_NAME, openFitDb } from '../../src/data/db';
import { dbNameOf, loadActivePerson, MAIN_ID, PeopleStore } from '../../src/data/people';
import { Repository } from '../../src/data/repository';

let store: PeopleStore;
let n = 0;

beforeEach(async () => {
  store = await PeopleStore.open(`people-${n++}`);
});

const repoOf = async (id: string) => new Repository(await openFitDb(dbNameOf(id)));

describe('PeopleStore', () => {
  it('la primera persona usa la base que ya existía', async () => {
    expect((await store.all()).map((p) => p.id)).toEqual([MAIN_ID]);
    expect(dbNameOf(MAIN_ID)).toBe(DB_NAME);
  });

  it('los datos de cada persona están separados', async () => {
    const a = await store.add('Ana');
    const b = await store.add('Beto');
    const [ra, rb] = [await repoOf(a.id), await repoOf(b.id)];
    await ra.saveWeight('2026-12-24', 60);
    await ra.saveTemplate({ id: 't', name: 'De Ana', exercises: [] });
    expect(await rb.allWeights()).toEqual([]);
    expect(await rb.allTemplates()).toEqual([]);
    expect(await ra.allTemplates()).toHaveLength(1);
  });

  it('quitar a alguien borra solo lo suyo', async () => {
    const a = await store.add('Ana');
    const b = await store.add('Beto');
    for (const p of [a, b]) {
      const r = await repoOf(p.id);
      await r.saveWeight('2026-12-24', 60);
      r.close();
    }
    await store.remove(a.id);
    expect((await store.all()).map((p) => p.name)).toEqual(['Yo', 'Beto']);
    expect(await (await repoOf(a.id)).allWeights()).toEqual([]);
    expect(await (await repoOf(b.id)).allWeights()).toHaveLength(1);
  });

  it('no se puede quitar a la primera, repetir nombre ni dejarlo vacío', async () => {
    await store.add('Ana');
    await expect(store.remove(MAIN_ID)).rejects.toThrow();
    await expect(store.add(' ana ')).rejects.toThrow('Ya hay alguien');
    await expect(store.add('  ')).rejects.toThrow('Escribe un nombre');
    await store.rename(MAIN_ID, 'Carla');
    expect((await store.all())[0]!.name).toBe('Carla');
  });

  it('si la última persona ya no existe, abre la primera', async () => {
    expect(loadActivePerson(await store.all()).id).toBe(MAIN_ID);
  });
});

describe('copia de seguridad', () => {
  it('conserva asaltos, cardio y rutinas sin tipo', async () => {
    const a = await repoOf('copia-a');
    const tpl = { id: 't', name: 'Boxeo', exercises: [defaultTarget('heavy_bag', 'rounds'), { ...defaultTarget('running', 'cardio'), distanceKm: 5 }] };
    await a.saveTemplate(tpl);
    const w = createWorkout(tpl, [], '2026-12-24', 0);
    await a.saveWorkout(finalizeWorkout({ ...w, exercises: w.exercises.map((ex) => ({ ...ex, sets: ex.sets.map((s) => ({ ...s, done: true })) })) }, 1));
    const b = await repoOf('copia-b');
    await b.importBackup(JSON.parse(JSON.stringify(await a.exportBackup())));
    expect(await b.allWorkouts()).toEqual(await a.allWorkouts());
    expect((await b.allTemplates())[0]!.exercises).toEqual(tpl.exercises);
    expect((await b.allWorkouts())[0]!.exercises[1]!.sets[0]!.distanceKm).toBe(5);
  });
});
