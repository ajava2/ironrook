import { afterEach, describe, expect, it, vi } from 'vitest';
import { searchProducts } from '../../src/services/openFoodFacts';

const nutriments = { 'energy-kcal_100g': 60, proteins_100g: 10, carbohydrates_100g: 4, fat_100g: 0.2 };
const reply = (body: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })));
afterEach(() => vi.unstubAllGlobals());

describe('buscar productos por nombre', () => {
  it('se queda con los que tienen código, nombre y tabla completa', async () => {
    reply({
      products: [
        { code: '8480000000001', product_name: 'Skyr natural', brands: 'Hacendado', nutriments },
        { code: '8480000000002', product_name: 'Sin tabla', nutriments: {} },
        { code: '8480000000003', nutriments },
        { product_name: 'Sin código', nutriments },
      ],
    });
    const foods = await searchProducts('skyr & queso');
    expect(foods.map((f) => [f.barcode, f.name, f.per100g.protein])).toEqual([['8480000000001', 'Skyr natural', 10]]);
    const url = new URL(String(vi.mocked(fetch).mock.calls[0]![0]));
    expect(url.searchParams.get('search_terms')).toBe('skyr & queso');
  });

  it('pide solo lo de España y pone antes lo que lleva la palabra en el nombre', async () => {
    reply({
      products: [
        { code: '8480000000001', product_name: 'Postre de chocolate', nutriments },
        { code: '8480000000002', product_name: 'Léche entera', nutriments },
      ],
    });
    expect((await searchProducts('leche hacendado')).map((f) => f.name)).toEqual(['Léche entera', 'Postre de chocolate']);
    expect(String(vi.mocked(fetch).mock.calls[0]![0])).toContain('tag_0=spain');
  });

  it('si está saturado prueba una vez más', async () => {
    const answers = [new Response('', { status: 503 }), new Response(JSON.stringify({ products: [] }))];
    vi.stubGlobal('fetch', vi.fn(async () => answers.shift()!));
    expect(await searchProducts('x')).toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('explica el fallo si no hay red, no responde o contesta otra cosa', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(searchProducts('x')).rejects.toThrow('Revisa la conexión');
    reply({}, 503);
    await expect(searchProducts('x')).rejects.toThrow('saturado');
    reply({ error: 'raro' });
    await expect(searchProducts('x')).rejects.toThrow('no entiendo');
  });
});
