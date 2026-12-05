import type { Macros } from './food';

/** Barcode scanning (ROADMAP M2.17 #8) — `BarcodeDetector` is only reliably available on Android
 * Chrome today (no iOS Safari support, inconsistent on desktop), so this is gated on the platform
 * as well as the API existing, not just a feature-detect. The scan button hides rather than
 * erroring when any of that isn't true. */
export function isAndroidChrome(userAgent: string): boolean {
  return /Android/.test(userAgent) && /Chrome\/[0-9]/.test(userAgent);
}

export function canScanBarcode(opts: { userAgent: string; hasBarcodeDetector: boolean; online: boolean }): boolean {
  return opts.hasBarcodeDetector && opts.online && isAndroidChrome(opts.userAgent);
}

export type ScannedProduct = { barcode: string; name: string; per100: Macros };

const num = (v: unknown): number => (typeof v === 'number' && v >= 0 ? v : 0);

/** Pulls the per-100g macros and name out of an Open Food Facts `/api/v2/product/{barcode}.json`
 * response — `null` when the product isn't in their database or is missing the nutrients we need,
 * so the caller can show "not found" rather than log bad numbers. */
export function parseOpenFoodFactsProduct(barcode: string, json: unknown): ScannedProduct | null {
  const data = json as { status?: number; product?: { product_name?: string; nutriments?: Record<string, unknown> } };
  if (data.status !== 1 || !data.product) return null;
  const n = data.product.nutriments;
  if (!n || typeof n['energy-kcal_100g'] !== 'number') return null;
  return {
    barcode,
    name: data.product.product_name ?? '',
    per100: { kcal: num(n['energy-kcal_100g']), protein: num(n.proteins_100g), carbs: num(n.carbohydrates_100g), fat: num(n.fat_100g) },
  };
}

/** Fetches a product by barcode from Open Food Facts (no API key) — `null` on a 404/not-found or
 * any network error, never throws, since a missed scan should fall back to manual entry. */
export async function fetchProductByBarcode(barcode: string, fetchImpl: typeof fetch = fetch): Promise<ScannedProduct | null> {
  try {
    const res = await fetchImpl(`https://world.openfoodfacts.org/api/v2/product/${barcode}.json`);
    if (!res.ok) return null;
    return parseOpenFoodFactsProduct(barcode, await res.json());
  } catch {
    return null;
  }
}

/** A product's per-100g macros scaled to the grams actually entered, rounded for display/logging. */
export function scaleProductMacros(product: ScannedProduct, grams: number): Macros {
  const f = grams / 100;
  return {
    kcal: Math.round(product.per100.kcal * f), protein: Math.round(product.per100.protein * f),
    carbs: Math.round(product.per100.carbs * f), fat: Math.round(product.per100.fat * f),
  };
}
