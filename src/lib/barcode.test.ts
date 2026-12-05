import { describe, expect, it } from 'vitest';
import { canScanBarcode, fetchProductByBarcode, isAndroidChrome, parseOpenFoodFactsProduct, scaleProductMacros, type ScannedProduct } from './barcode';

const ANDROID_CHROME_UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const IOS_SAFARI_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const DESKTOP_CHROME_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

describe('isAndroidChrome (ROADMAP M2.17 #8)', () => {
  it('is true for an Android Chrome user agent', () => { expect(isAndroidChrome(ANDROID_CHROME_UA)).toBe(true); });
  it('is false for iOS Safari', () => { expect(isAndroidChrome(IOS_SAFARI_UA)).toBe(false); });
  it('is false for desktop Chrome (not Android)', () => { expect(isAndroidChrome(DESKTOP_CHROME_UA)).toBe(false); });
});

describe('canScanBarcode (ROADMAP M2.17 #8)', () => {
  const base = { userAgent: ANDROID_CHROME_UA, hasBarcodeDetector: true, online: true };
  it('is true when Android Chrome, BarcodeDetector exists, and online', () => { expect(canScanBarcode(base)).toBe(true); });
  it('is false without BarcodeDetector', () => { expect(canScanBarcode({ ...base, hasBarcodeDetector: false })).toBe(false); });
  it('is false offline', () => { expect(canScanBarcode({ ...base, online: false })).toBe(false); });
  it('is false on iOS even with BarcodeDetector somehow present', () => { expect(canScanBarcode({ ...base, userAgent: IOS_SAFARI_UA })).toBe(false); });
});

describe('parseOpenFoodFactsProduct (ROADMAP M2.17 #8)', () => {
  it('parses a found product\'s per-100g macros and name', () => {
    const json = {
      status: 1,
      product: {
        product_name: 'Peanut butter',
        nutriments: { 'energy-kcal_100g': 588, proteins_100g: 25, carbohydrates_100g: 20, fat_100g: 50 },
      },
    };
    expect(parseOpenFoodFactsProduct('5449000000996', json)).toEqual({
      barcode: '5449000000996', name: 'Peanut butter', per100: { kcal: 588, protein: 25, carbs: 20, fat: 50 },
    });
  });

  it('is null when the product is not found (status 0)', () => {
    expect(parseOpenFoodFactsProduct('0000000000000', { status: 0 })).toBeNull();
  });

  it('is null when nutriments are missing', () => {
    expect(parseOpenFoodFactsProduct('123', { status: 1, product: { product_name: 'Mystery' } })).toBeNull();
  });

  it('falls back to a blank name rather than throwing when product_name is missing', () => {
    const json = { status: 1, product: { nutriments: { 'energy-kcal_100g': 100, proteins_100g: 1, carbohydrates_100g: 2, fat_100g: 3 } } };
    expect(parseOpenFoodFactsProduct('123', json)?.name).toBe('');
  });
});

describe('fetchProductByBarcode (ROADMAP M2.17 #8)', () => {
  it('fetches the OFF v2 product endpoint and parses the response', async () => {
    const json = { status: 1, product: { product_name: 'Water', nutriments: { 'energy-kcal_100g': 0, proteins_100g: 0, carbohydrates_100g: 0, fat_100g: 0 } } };
    const stub = (async (url: string) => { expect(url).toBe('https://world.openfoodfacts.org/api/v2/product/123.json'); return { ok: true, json: async () => json } as Response; }) as typeof fetch;
    expect(await fetchProductByBarcode('123', stub)).toEqual({ barcode: '123', name: 'Water', per100: { kcal: 0, protein: 0, carbs: 0, fat: 0 } });
  });

  it('is null on a network error rather than throwing', async () => {
    const stub = (async () => { throw new Error('offline'); }) as typeof fetch;
    expect(await fetchProductByBarcode('123', stub)).toBeNull();
  });

  it('is null on a non-ok response', async () => {
    const stub = (async () => ({ ok: false, json: async () => ({}) }) as Response) as typeof fetch;
    expect(await fetchProductByBarcode('123', stub)).toBeNull();
  });
});

describe('scaleProductMacros (ROADMAP M2.17 #8)', () => {
  const product: ScannedProduct = { barcode: 'x', name: 'Test', per100: { kcal: 200, protein: 10, carbs: 20, fat: 8 } };
  it('scales per-100g macros by grams entered', () => {
    expect(scaleProductMacros(product, 150)).toEqual({ kcal: 300, protein: 15, carbs: 30, fat: 12 });
  });
  it('is zero for 0 grams', () => {
    expect(scaleProductMacros(product, 0)).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });
});
