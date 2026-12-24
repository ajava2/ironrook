import { parseOpenFoodFacts, parseOpenFoodFactsSearch } from '../core/openFoodFacts';
import type { FoodItem } from '../core/types';

const FIELDS = 'code,product_name,product_name_es,generic_name,brands,nutriments';

export async function fetchProduct(barcode: string, signal?: AbortSignal): Promise<FoodItem | null> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`;
  const res = await fetch(url, { signal });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`OpenFoodFacts respondió HTTP ${res.status}`);
  return parseOpenFoodFacts(barcode, await res.json());
}

const RETRY_MS = 1500;

/**
 * Busca por nombre entre los productos que se venden en España. Solo al pulsar un botón: OpenFoodFacts limita las búsquedas y no
 * permite hacer una por cada tecla.
 */
export async function searchProducts(query: string): Promise<FoodItem[]> {
  const params = new URLSearchParams({
    search_terms: query,
    search_simple: '1',
    action: 'process',
    json: '1',
    page_size: '40',
    sort_by: 'unique_scans_n',
    tagtype_0: 'countries',
    tag_contains_0: 'contains',
    tag_0: 'spain',
    lc: 'es',
    fields: FIELDS,
  });
  const ask = () => fetch(`https://world.openfoodfacts.org/cgi/search.pl?${params}`, { signal: AbortSignal.timeout(15_000) });
  let res: Response;
  try {
    res = await ask();
    if (res.status === 503) {
      // Con mucha gente contesta 503 a ratos, y casi siempre va a la segunda. Una sola vez, para no cargarlo más.
      await new Promise((r) => setTimeout(r, RETRY_MS));
      res = await ask();
    }
  } catch {
    throw new Error('No he podido buscar en OpenFoodFacts. Revisa la conexión y prueba otra vez.');
  }
  if (!res.ok) throw new Error('OpenFoodFacts está saturado ahora mismo. Prueba en un minuto.');
  return parseOpenFoodFactsSearch(await res.json(), query);
}
