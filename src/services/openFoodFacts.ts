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

/** Busca por nombre. Solo al pulsar un botón: OpenFoodFacts limita las búsquedas y no permite hacer una por cada tecla. */
export async function searchProducts(query: string): Promise<FoodItem[]> {
  const params = new URLSearchParams({
    search_terms: query,
    search_simple: '1',
    action: 'process',
    json: '1',
    page_size: '24',
    sort_by: 'unique_scans_n',
    lc: 'es',
    fields: FIELDS,
  });
  let res: Response;
  try {
    res = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?${params}`, { signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new Error('No he podido buscar en OpenFoodFacts. Revisa la conexión y prueba otra vez.');
  }
  if (!res.ok) throw new Error('OpenFoodFacts no responde ahora mismo. Prueba en un minuto.');
  return parseOpenFoodFactsSearch(await res.json());
}
