import { Product, ShopCategory } from '../types';
import { makeId, round2 } from './nutrition';

export interface OpenFoodFactsResult {
  barcode: string;
  name: string;
  brand?: string;
  category: ShopCategory;
  kcalPer100g: number;
  proteinPer100g: number;
  fatPer100g: number;
  carbsPer100g: number;
  packGrams?: number;
  packName?: string;
  servingGrams?: number;
  servingLabel?: string;
  imageUrl?: string;
  incompleteMacros: boolean;
}

export function normalizeBarcode(raw: string): string {
  return raw.replace(/\D/g, '').trim();
}

function parseGramsFromText(text?: string | number | null): number | undefined {
  if (typeof text === 'number' && Number.isFinite(text) && text > 0) {
    return Math.round(text);
  }
  if (typeof text !== 'string' || !text.trim()) return undefined;
  const norm = text.toLowerCase().replace(',', '.');
  const kgMatch = norm.match(/(\d+(?:\.\d+)?)\s*(kg|l)\b/);
  if (kgMatch) {
    const val = Math.round(Number(kgMatch[1]) * 1000);
    return val > 0 && val <= 10000 ? val : undefined;
  }
  const gMatch = norm.match(/(\d+(?:\.\d+)?)\s*(g|ml)\b/);
  if (gMatch) {
    const val = Math.round(Number(gMatch[1]));
    return val > 0 && val <= 10000 ? val : undefined;
  }
  return undefined;
}

function inferShopCategory(name: string, categoriesTags?: string[]): ShopCategory {
  const hay = `${name} ${(categoriesTags ?? []).join(' ')}`.toLowerCase();

  if (
    /(meat|poultry|sausage|ham|pork|chicken|turkey|fish|tuna|salmon|wędlin|szynk|kiełbas|parówk|kabanos|kurczak|indyk|mięs|tuńczyk|łosoś|filet)/.test(
      hay
    )
  ) {
    return 'meat';
  }
  if (
    /(dair|cheese|yogurt|skyr|milk|kefir|curd|egg|ser|gouda|mozzarella|twaróg|twarog|serek|jogurt|mleko|śmietan|jaj)/.test(
      hay
    )
  ) {
    return 'dairy';
  }
  if (
    /(bread|pasta|rice|cereal|oat|flour|tortilla|bakery|chleb|bułk|wek|makaron|ryż|kasza|płatki|owsian|pieczyw|wrap)/.test(
      hay
    )
  ) {
    return 'grains';
  }
  if (
    /(sauce|ketchup|mustard|oil|butter|spice|mayo|dressing|sos|musztard|olej|oliw|masło|majonez|przypraw)/.test(
      hay
    )
  ) {
    return 'fats_spices';
  }
  if (
    /(sweet|snack|chocolate|biscuit|cookie|bar|chip|candy|ice-cream|baton|czekolad|ciastk|chips|lody|słodycz|orzech)/.test(
      hay
    )
  ) {
    return 'sweets_snacks';
  }
  if (
    /(vegetable|fruit|salad|tomato|apple|banana|berry|warzyw|owoc|pomidor|ogórek|sałat|jabłk|banan)/.test(
      hay
    )
  ) {
    return 'produce';
  }
  return 'other';
}

interface OffApiProduct {
  product_name_pl?: string;
  product_name?: string;
  generic_name_pl?: string;
  brands?: string;
  quantity?: string;
  product_quantity?: string | number;
  serving_size?: string;
  serving_quantity?: string | number;
  categories_tags?: string[];
  image_front_small_url?: string;
  nutriments?: Record<string, number | string | undefined>;
}

/**
 * Fetches exact nutrition label data for an EAN/UPC barcode from Open Food Facts (free, no API key).
 * Covers a large share of Polish supermarket products (Biedronka, Lidl, Dino, Żabka, etc.).
 */
export async function lookupBarcodeOpenFoodFacts(
  rawBarcode: string
): Promise<OpenFoodFactsResult | null> {
  const barcode = normalizeBarcode(rawBarcode);
  if (barcode.length < 6) {
    throw new Error('Kod kreskowy jest zbyt krótki (wpisz min. 6 cyfr).');
  }

  const fields = [
    'product_name_pl',
    'product_name',
    'generic_name_pl',
    'brands',
    'quantity',
    'product_quantity',
    'serving_size',
    'serving_quantity',
    'categories_tags',
    'image_front_small_url',
    'nutriments'
  ].join(',');

  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
    barcode
  )}.json?fields=${fields}`;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 12000);

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        Accept: 'application/json'
      }
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Przekroczono czas połączenia z bazą Open Food Facts. Spróbuj ponownie.');
    }
    throw new Error('Brak połączenia z internetem lub błąd sieci Open Food Facts.');
  } finally {
    window.clearTimeout(timer);
  }

  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`Błąd serwera Open Food Facts (HTTP ${res.status}).`);
  }

  const json = (await res.json()) as { status?: number; product?: OffApiProduct };
  if (json.status === 0 || !json.product) {
    return null;
  }

  const p = json.product;
  const nut = p.nutriments ?? {};
  const num = (key: string): number | undefined => {
    const v = nut[key];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '') {
      const parsed = Number(v.replace(',', '.'));
      if (Number.isFinite(parsed)) return parsed;
    }
    return undefined;
  };

  const protein = Math.max(0, round2(num('proteins_100g') ?? 0));
  const fat = Math.max(0, round2(num('fat_100g') ?? 0));
  const carbs = Math.max(0, round2(num('carbohydrates_100g') ?? 0));

  let kcal = num('energy-kcal_100g');
  if (kcal === undefined) {
    const kj = num('energy-kj_100g') ?? num('energy_100g');
    if (kj !== undefined && kj > 0) {
      kcal = kj / 4.184;
    }
  }
  if (kcal === undefined && (protein > 0 || fat > 0 || carbs > 0)) {
    kcal = protein * 4 + fat * 9 + carbs * 4;
  }
  const safeKcal = Math.max(0, Math.round(kcal ?? 0));

  const rawBrand = p.brands?.split(',')[0]?.trim() || undefined;
  const rawName =
    p.product_name_pl?.trim() ||
    p.product_name?.trim() ||
    p.generic_name_pl?.trim() ||
    (rawBrand ? `${rawBrand} (kod ${barcode})` : `Produkt ${barcode}`);

  // Avoid duplicating brand if already in name
  const displayName =
    rawBrand && !rawName.toLowerCase().includes(rawBrand.toLowerCase())
      ? `${rawName} (${rawBrand})`
      : rawName;

  const packGrams =
    parseGramsFromText(p.product_quantity) ?? parseGramsFromText(p.quantity);
  const packName =
    p.quantity?.trim() || (packGrams ? `opak. ${packGrams} g` : undefined);

  const servingGrams =
    parseGramsFromText(p.serving_quantity) ?? parseGramsFromText(p.serving_size);
  const servingLabel = p.serving_size?.trim() || undefined;

  const category = inferShopCategory(displayName, p.categories_tags);
  const incompleteMacros = safeKcal <= 0 && protein <= 0 && fat <= 0 && carbs <= 0;

  return {
    barcode,
    name: displayName,
    brand: rawBrand,
    category,
    kcalPer100g: safeKcal,
    proteinPer100g: protein,
    fatPer100g: fat,
    carbsPer100g: carbs,
    packGrams,
    packName,
    servingGrams,
    servingLabel,
    imageUrl: p.image_front_small_url || undefined,
    incompleteMacros
  };
}

export function buildProductFromOff(off: OpenFoodFactsResult): Product {
  return {
    id: makeId('p_ean'),
    name: off.name,
    brand: off.brand,
    barcode: off.barcode,
    category: off.category,
    kcalPer100g: off.kcalPer100g,
    proteinPer100g: off.proteinPer100g,
    fatPer100g: off.fatPer100g,
    carbsPer100g: off.carbsPer100g,
    defaultUnitName: off.servingGrams ? 'porcja' : off.packGrams ? 'opakowanie' : 'porcja',
    defaultUnitGrams: off.servingGrams ?? off.packGrams ?? 100,
    packGrams: off.packGrams,
    packName: off.packName,
    sourceKind: 'ready',
    incompleteMacros: off.incompleteMacros,
    updatedAt: Date.now()
  };
}
