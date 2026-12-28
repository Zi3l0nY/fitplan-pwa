import {
  BodyProfile,
  DailyTargetSnapshot,
  Macros,
  PlannedMealEntry,
  PrepFilter,
  Product,
  Recipe,
  RecipeGroup,
  ShopCategory,
  UserSettings,
  WeightEntry
} from '../types';

export const SHOP_CATEGORY_LABELS: Record<ShopCategory, string> = {
  dairy: 'Nabiał i jaja',
  meat: 'Mięso, wędliny i ryby',
  produce: 'Warzywa i owoce',
  grains: 'Pieczywo, makarony i zboża',
  fats_spices: 'Tłuszcze, sosy i dodatki',
  sweets_snacks: 'Fit desery i przekąski',
  other: 'Inne'
};

export const RECIPE_GROUP_LABELS: Record<RecipeGroup, string> = {
  jajeczne: 'Jajeczne',
  miesne: 'Mięsne i drobiowe',
  makarony_ryz: 'Makarony, ryż i kasze',
  kanapki_tortille: 'Kanapki, bułki i tortille',
  slodkie: 'Słodkie i proteinowe',
  salatki: 'Sałatki i miski',
  gotowce: 'Szybkie i gotowce',
  niespodzianki: 'Niespodzianki (batony i lody)',
  inne: 'Inne'
};

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatPlNumber(n: number, maxDecimals = 2): string {
  const rounded = maxDecimals === 0 ? Math.round(n) : round2(n);
  return rounded.toLocaleString('pl-PL', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals
  });
}

export function calcProductMacros(product: Product, grams: number): Macros {
  const factor = Math.max(0, grams) / 100;
  return {
    kcal: round2(product.kcalPer100g * factor),
    protein: round2(product.proteinPer100g * factor),
    fat: round2(product.fatPer100g * factor),
    carbs: round2(product.carbsPer100g * factor)
  };
}

export function calcRecipeMacros(recipe: Recipe, productsMap: Map<string, Product>): Macros {
  if (recipe.manualMacros && recipe.ingredients.length === 0) {
    return {
      kcal: round2(recipe.manualMacros.kcal),
      protein: round2(recipe.manualMacros.protein),
      fat: round2(recipe.manualMacros.fat),
      carbs: round2(recipe.manualMacros.carbs)
    };
  }

  let kcal = 0;
  let protein = 0;
  let fat = 0;
  let carbs = 0;

  for (const ing of recipe.ingredients) {
    const prod = productsMap.get(ing.productId);
    if (!prod) continue;
    const m = calcProductMacros(prod, ing.grams);
    kcal += m.kcal;
    protein += m.protein;
    fat += m.fat;
    carbs += m.carbs;
  }

  if (recipe.manualMacros && kcal === 0) {
    return recipe.manualMacros;
  }

  return {
    kcal: round2(kcal),
    protein: round2(protein),
    fat: round2(fat),
    carbs: round2(carbs)
  };
}

export function isRecipeMacroIncomplete(recipe: Recipe, productsMap: Map<string, Product>): boolean {
  if (recipe.incompleteMacros) return true;
  if (recipe.ingredients.length === 0 && !recipe.manualMacros) return true;
  for (const ing of recipe.ingredients) {
    const p = productsMap.get(ing.productId);
    if (!p || p.incompleteMacros) return true;
  }
  const m = calcRecipeMacros(recipe, productsMap);
  return m.kcal <= 0;
}

export interface ResolvedBatchIngredient {
  productId: string;
  product?: Product;
  unitLabel?: string;
  perDayGrams: number;
  batchGrams: number;
  rawBatchGrams: number;
  snappedToPack: boolean;
  packCount?: number;
  packName?: string;
}

/**
 * Computes per-day and total-batch ingredient grams for a recipe.
 * When `snapToPacks` is enabled and `batchDays > 1` (or even 1 day for whole-pack items),
 * ingredients with `packGrams` are rounded to nearest whole store packages (within ±30%)
 * so you don't end up with awkward leftover fractions like 188g of frozen veggies.
 */
const DISCRETE_KITCHEN_UNITS = new Set(['szt.', 'kromka', 'placek', 'plaster']);

/**
 * Resolves recipe ingredients for a given daily multiplier and batch duration.
 * When `snapToPacks` is enabled:
 * - On multi-day batch meals (`batchDays > 1`), packaged ingredients (`packGrams`) are
 *   snapped to nearest whole store packages (eliminating awkward leftover fractions like 662 g of 500 g meat).
 * - On scaled meals (`servings !== 1`), discrete countable items (eggs, rolls, tortillas, slices)
 *   are rounded to whole pieces so you never get "12,4 eggs", "2,7 rolls" or "1,5 tortilla".
 */
export function resolveRecipeBatchIngredients(
  recipe: Recipe,
  productsMap: Map<string, Product>,
  servings: number,
  batchDays = 1,
  snapToPacks = true
): ResolvedBatchIngredient[] {
  const safeServings = servings > 0 ? servings : 1;
  const safeDays = Math.max(1, Math.round(batchDays));

  return recipe.ingredients.map((ing) => {
    const product = productsMap.get(ing.productId);
    const rawPerDay = ing.grams * safeServings;
    const rawBatch = rawPerDay * safeDays;

    let batchGrams = round2(rawBatch);
    let perDayGrams = round2(rawPerDay);
    let snappedToPack = false;
    let packCount: number | undefined;

    if (product?.packGrams && product.packGrams > 0) {
      const exactPacks = rawBatch / product.packGrams;
      if (snapToPacks && safeDays > 1 && rawBatch >= product.packGrams * 0.65) {
        const nearest = Math.max(1, Math.round(exactPacks));
        const candidate = nearest * product.packGrams;
        const relDiff = Math.abs(candidate - rawBatch) / rawBatch;
        if (relDiff <= 0.38) {
          batchGrams = round2(candidate);
          perDayGrams = round2(candidate / safeDays);
          packCount = nearest;
          snappedToPack = Math.abs(candidate - rawBatch) >= 5;
        }
      } else if (Math.abs(exactPacks - Math.round(exactPacks)) < 0.04 && exactPacks >= 0.96) {
        packCount = Math.round(exactPacks);
      }
    }

    // Whole-piece rounding for discrete countable items (eggs, rolls, tortillas, slices)
    if (
      snapToPacks &&
      !snappedToPack &&
      Math.abs(safeServings - 1) > 0.01 &&
      product?.defaultUnitName &&
      product.defaultUnitGrams &&
      product.defaultUnitGrams > 0 &&
      product.defaultUnitGrams <= 120 &&
      DISCRETE_KITCHEN_UNITS.has(product.defaultUnitName.trim().toLowerCase())
    ) {
      const wholePerDay = Math.max(1, Math.round(rawPerDay / product.defaultUnitGrams));
      const snappedPerDay = round2(wholePerDay * product.defaultUnitGrams);
      perDayGrams = snappedPerDay;
      batchGrams = round2(snappedPerDay * safeDays);
    }

    return {
      productId: ing.productId,
      product,
      unitLabel: ing.unitLabel,
      perDayGrams,
      batchGrams,
      rawBatchGrams: round2(rawBatch),
      snappedToPack,
      packCount,
      packName: product?.packName
    };
  });
}

export function calcBatchPerDayMacros(
  recipe: Recipe,
  productsMap: Map<string, Product>,
  servings: number,
  batchDays = 1,
  snapToPacks = true
): Macros {
  if (recipe.manualMacros && recipe.ingredients.length === 0) {
    const mult = servings > 0 ? servings : 1;
    return {
      kcal: round2(recipe.manualMacros.kcal * mult),
      protein: round2(recipe.manualMacros.protein * mult),
      fat: round2(recipe.manualMacros.fat * mult),
      carbs: round2(recipe.manualMacros.carbs * mult)
    };
  }
  const resolved = resolveRecipeBatchIngredients(
    recipe,
    productsMap,
    servings,
    batchDays,
    snapToPacks
  );
  let kcal = 0;
  let protein = 0;
  let fat = 0;
  let carbs = 0;
  for (const item of resolved) {
    if (!item.product) continue;
    const m = calcProductMacros(item.product, item.perDayGrams);
    kcal += m.kcal;
    protein += m.protein;
    fat += m.fat;
    carbs += m.carbs;
  }
  if (recipe.manualMacros && kcal === 0) {
    const mult = servings > 0 ? servings : 1;
    return {
      kcal: round2(recipe.manualMacros.kcal * mult),
      protein: round2(recipe.manualMacros.protein * mult),
      fat: round2(recipe.manualMacros.fat * mult),
      carbs: round2(recipe.manualMacros.carbs * mult)
    };
  }
  return {
    kcal: round2(kcal),
    protein: round2(protein),
    fat: round2(fat),
    carbs: round2(carbs)
  };
}

export function getTargetsForDate(
  dateIso: string,
  settings: UserSettings,
  dailyTargets?: Record<string, DailyTargetSnapshot>
): Macros {
  const snap = dailyTargets?.[dateIso];
  if (snap && snap.kcal > 0) {
    return {
      kcal: snap.kcal,
      protein: snap.protein,
      fat: snap.fat,
      carbs: snap.carbs
    };
  }
  return {
    kcal: settings.targetKcal,
    protein: settings.targetProtein,
    fat: settings.targetFat,
    carbs: settings.targetCarbs
  };
}

export function isRecipeBatchCookable(recipe?: Recipe): boolean {
  return Boolean(recipe && (recipe.defaultBatchDays ?? 1) > 1);
}

const PL_UNIT_FORMS: Record<string, [string, string, string, string]> = {
  // [1, 2-4, 5+, fraction]
  plaster: ['plaster', 'plastry', 'plastrów', 'plastra'],
  kubeczek: ['kubeczek', 'kubeczki', 'kubeczków', 'kubeczka'],
  garść: ['garść', 'garście', 'garści', 'garści'],
  garstka: ['garstka', 'garstki', 'garstek', 'garstki'],
  porcja: ['porcja', 'porcje', 'porcji', 'porcji'],
  kromka: ['kromka', 'kromki', 'kromek', 'kromki'],
  kulka: ['kulka', 'kulki', 'kulek', 'kulki'],
  kostka: ['kostka', 'kostki', 'kostek', 'kostki'],
  miarka: ['miarka', 'miarki', 'miarek', 'miarki'],
  woreczek: ['woreczek', 'woreczki', 'woreczków', 'woreczka'],
  szklanka: ['szklanka', 'szklanki', 'szklanek', 'szklanki'],
  opakowanie: ['opakowanie', 'opakowania', 'opakowań', 'opakowania'],
  placek: ['placek', 'placki', 'placków', 'placka'],
  puszka: ['puszka', 'puszki', 'puszek', 'puszki'],
  paczka: ['paczka', 'paczki', 'paczek', 'paczki'],
  kubek: ['kubek', 'kubki', 'kubków', 'kubka'],
  tacka: ['tacka', 'tacki', 'tacek', 'tacki'],
  pęczek: ['pęczek', 'pęczki', 'pęczków', 'pęczka'],
  główka: ['główka', 'główki', 'główek', 'główki'],
  łyżka: ['łyżka', 'łyżki', 'łyżek', 'łyżki'],
  łyżeczka: ['łyżeczka', 'łyżeczki', 'łyżeczek', 'łyżeczki']
};

export function pluralizePlUnit(amount: number, unit: string): string {
  const u = unit.trim().toLowerCase();
  if (u.endsWith('.')) return unit; // e.g. "szt."
  const forms = PL_UNIT_FORMS[u];
  if (!forms) return unit;
  if (!Number.isInteger(amount)) return forms[3];
  if (amount === 1) return forms[0];
  const mod10 = amount % 10;
  const mod100 = amount % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}

export function formatScaledUnitHint(
  product: Product | undefined,
  grams: number,
  fallbackUnitLabel?: string,
  servings = 1
): string | undefined {
  if (servings === 1 && fallbackUnitLabel) return fallbackUnitLabel;
  if (!product?.defaultUnitName || !product.defaultUnitGrams || product.defaultUnitGrams <= 0) {
    return undefined;
  }
  const unitLower = product.defaultUnitName.trim().toLowerCase();
  // Skip generic "porcja" or compound fractions like "1/2 paczki" when scaling
  if (unitLower === 'porcja' || unitLower.includes('/') || unitLower.startsWith('pół')) {
    return undefined;
  }
  const rawUnits = grams / product.defaultUnitGrams;
  // Round to nearest 0.5 for clean kitchen readability (e.g. 6 kromek, 1,5 łyżki)
  const rounded = Math.round(rawUnits * 2) / 2;
  if (rounded < 0.5) return undefined;
  return `${formatPlNumber(rounded, 1)} ${pluralizePlUnit(rounded, product.defaultUnitName)}`;
}

export function calcEntryMacros(
  entry: PlannedMealEntry,
  recipesMap: Map<string, Recipe>,
  productsMap: Map<string, Product>
): Macros {
  const mult = entry.servings > 0 ? entry.servings : 1;
  if (entry.kind === 'recipe' && entry.recipeId) {
    const recipe = recipesMap.get(entry.recipeId);
    if (!recipe) return { kcal: 0, protein: 0, fat: 0, carbs: 0 };
    const batchDays =
      isRecipeBatchCookable(recipe) && entry.batchTotalDays && entry.batchTotalDays > 1
        ? entry.batchTotalDays
        : 1;
    const snap = entry.snapToPacks !== false;
    if (snap) {
      return calcBatchPerDayMacros(recipe, productsMap, mult, batchDays, true);
    }
    const base = calcRecipeMacros(recipe, productsMap);
    return {
      kcal: round2(base.kcal * mult),
      protein: round2(base.protein * mult),
      fat: round2(base.fat * mult),
      carbs: round2(base.carbs * mult)
    };
  }
  if (entry.kind === 'product' && entry.productId) {
    const product = productsMap.get(entry.productId);
    if (!product) return { kcal: 0, protein: 0, fat: 0, carbs: 0 };
    return calcProductMacros(product, (entry.grams ?? 100) * mult);
  }
  if (entry.quickMacros) {
    return {
      kcal: round2(entry.quickMacros.kcal * mult),
      protein: round2(entry.quickMacros.protein * mult),
      fat: round2(entry.quickMacros.fat * mult),
      carbs: round2(entry.quickMacros.carbs * mult)
    };
  }
  return { kcal: 0, protein: 0, fat: 0, carbs: 0 };
}

export interface FitMealInput {
  recipe: Recipe;
  batchDays?: number;
  preferStable?: boolean;
  fixedServings?: number;
}

/**
 * Computes per-meal serving multipliers (in 0.05 steps, within [0.5, 2.0])
 * so that the actual daily kcal (including snapToPacks and whole-piece rounding)
 * stays as close as possible to `targetKcal` WITHOUT exceeding it.
 */
export function fitDayServingsToTarget(
  meals: FitMealInput[],
  productsMap: Map<string, Product>,
  targetKcal: number,
  extraKcal = 0
): number[] {
  if (meals.length === 0) return [];
  const budgetKcal = Math.max(400, targetKcal - extraKcal);

  const effectiveBatchDays = meals.map((m) =>
    isRecipeBatchCookable(m.recipe) && m.batchDays && m.batchDays > 1 ? m.batchDays : 1
  );

  const mealKcalAt = (idx: number, s: number): number => {
    const bd = effectiveBatchDays[idx];
    return calcBatchPerDayMacros(meals[idx].recipe, productsMap, s, bd, true).kcal;
  };

  const STEP = 0.05;
  const MIN_S = 0.5;
  const MAX_S = 2.0;

  const clampStep = (v: number) =>
    Math.max(MIN_S, Math.min(MAX_S, Math.round(v * 20) / 20));

  const fixedMask = meals.map((m) => typeof m.fixedServings === 'number' && m.fixedServings > 0);
  const fixedKcal = meals.reduce(
    (sum, m, idx) => (fixedMask[idx] ? sum + mealKcalAt(idx, m.fixedServings!) : sum),
    0
  );
  const flexRawTotal = meals.reduce(
    (sum, _, idx) => (!fixedMask[idx] ? sum + mealKcalAt(idx, 1) : sum),
    0
  );

  const flexBudget = Math.max(200, budgetKcal - fixedKcal);
  const rawRatio = flexRawTotal > 0 ? flexBudget / flexRawTotal : 1;
  const startScale = Math.max(
    MIN_S,
    Math.min(MAX_S, Math.floor(rawRatio * 20 + 1e-9) / 20)
  );
  const servings = meals.map((m, idx) => (fixedMask[idx] ? m.fixedServings! : startScale));

  const totalKcal = () =>
    servings.reduce((sum, s, idx) => sum + mealKcalAt(idx, s), 0);

  const isStable = (idx: number) =>
    Boolean(meals[idx].preferStable || effectiveBatchDays[idx] > 1);

  const adjustOrder = meals
    .map((_, idx) => ({ idx, stable: isStable(idx), fixed: fixedMask[idx] }))
    .filter((x) => !x.fixed)
    .sort((a, b) => Number(a.stable) - Number(b.stable))
    .map((x) => x.idx);

  if (adjustOrder.length === 0) return servings;

  // 1. If snapToPacks / whole-piece rounding pushed total above budgetKcal, step down until <= budgetKcal
  for (let guard = 0; guard < 60 && totalKcal() > budgetKcal + 0.5; guard++) {
    let stepped = false;
    for (const idx of adjustOrder) {
      if (servings[idx] <= MIN_S + 1e-9) continue;
      const nextS = clampStep(servings[idx] - STEP);
      if (mealKcalAt(idx, nextS) < mealKcalAt(idx, servings[idx])) {
        servings[idx] = nextS;
        stepped = true;
        break;
      }
    }
    if (!stepped) {
      const anyIdx = adjustOrder.find((idx) => servings[idx] > MIN_S + 1e-9);
      if (anyIdx === undefined) break;
      servings[anyIdx] = clampStep(servings[anyIdx] - STEP);
    }
  }

  // 2. Greedily bump meals by +0.05 while totalKcal stays <= budgetKcal
  for (let guard = 0; guard < 60; guard++) {
    const remaining = budgetKcal - totalKcal();
    if (remaining < 10) break;

    let bestIdx = -1;
    let bestGain = -1;
    const minFlexServ = Math.min(...adjustOrder.map((i) => servings[i]));

    for (const passStable of [false, true]) {
      for (const idx of adjustOrder) {
        if (isStable(idx) !== passStable) continue;
        if (servings[idx] >= MAX_S - 1e-9) continue;
        if (servings[idx] - minFlexServ >= 0.15 - 1e-9) continue;

        const nextS = clampStep(servings[idx] + STEP);
        const gain = mealKcalAt(idx, nextS) - mealKcalAt(idx, servings[idx]);
        if (gain > 0 && gain <= remaining + 0.5 && gain > bestGain) {
          bestIdx = idx;
          bestGain = gain;
        }
      }
      if (bestIdx !== -1) break;
    }

    if (bestIdx === -1) break;
    servings[bestIdx] = clampStep(servings[bestIdx] + STEP);
  }

  return servings;
}

export function sumMacros(list: Macros[]): Macros {
  return list.reduce(
    (acc, item) => ({
      kcal: round2(acc.kcal + item.kcal),
      protein: round2(acc.protein + item.protein),
      fat: round2(acc.fat + item.fat),
      carbs: round2(acc.carbs + item.carbs)
    }),
    { kcal: 0, protein: 0, fat: 0, carbs: 0 }
  );
}

export function getPrepSpeedBucket(minutes: number): Exclude<PrepFilter, 'all'> {
  if (minutes <= 5) return 'express';
  if (minutes <= 15) return 'fast';
  if (minutes <= 30) return 'medium';
  return 'long';
}

export function formatPrepLabel(
  recipe: Recipe,
  batchDayIndex?: number,
  batchTotalDays?: number
): string {
  if (
    isRecipeBatchCookable(recipe) &&
    batchTotalDays &&
    batchTotalDays > 1 &&
    batchDayIndex &&
    batchDayIndex > 1
  ) {
    const reheat = recipe.reheatMinutes ?? 4;
    return `Odgrzanie i podanie · ok. ${reheat} min`;
  }
  const bucket = getPrepSpeedBucket(recipe.prepMinutes);
  const label =
    bucket === 'express'
      ? 'Ekspresowy'
      : bucket === 'fast'
        ? 'Szybki'
        : bucket === 'medium'
          ? 'Standardowy'
          : 'Dłuższy';
  return `${label} · ${recipe.prepMinutes} min`;
}

// Date helpers (local timezone safe)
export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function addDaysISO(iso: string, delta: number): string {
  const dt = parseISODate(iso);
  dt.setDate(dt.getDate() + delta);
  return toISODate(dt);
}

const PL_WEEKDAYS = [
  'Niedziela',
  'Poniedziałek',
  'Wtorek',
  'Środa',
  'Czwartek',
  'Piątek',
  'Sobota'
];

const PL_WEEKDAYS_SHORT = ['Nd', 'Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'Sb'];

const PL_MONTHS_GENITIVE = [
  'stycznia',
  'lutego',
  'marca',
  'kwietnia',
  'maja',
  'czerwca',
  'lipca',
  'sierpnia',
  'września',
  'października',
  'listopada',
  'grudnia'
];

export function formatPolishLongDate(iso: string): string {
  const dt = parseISODate(iso);
  const wd = PL_WEEKDAYS[dt.getDay()];
  const day = dt.getDate();
  const month = PL_MONTHS_GENITIVE[dt.getMonth()];
  return `${wd}, ${day} ${month}`;
}

export function formatPolishShortDay(iso: string): { weekday: string; dayMonth: string } {
  const dt = parseISODate(iso);
  const weekday = PL_WEEKDAYS_SHORT[dt.getDay()];
  const day = dt.getDate();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  return { weekday, dayMonth: `${day}.${month}` };
}

export function getRelativeDayTitle(iso: string, todayIso: string): string {
  if (iso === todayIso) return 'Dziś';
  if (iso === addDaysISO(todayIso, -1)) return 'Wczoraj';
  if (iso === addDaysISO(todayIso, 1)) return 'Jutro';
  const dt = parseISODate(iso);
  return PL_WEEKDAYS[dt.getDay()];
}

export async function compressImageFile(file: File, maxSize = 280): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Nie udało się odczytać zdjęcia'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Nieprawidłowy plik graficzny'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        canvas.width = maxSize;
        canvas.height = maxSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Brak kontekstu Canvas'));
          return;
        }
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, maxSize, maxSize);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses a photo for Gemini Vision analysis while preserving aspect ratio
 * (important for full plates and nutrition labels). Never persisted to IndexedDB.
 */
export function compressImageForAi(
  file: File,
  maxDimension = 1024
): Promise<{ mimeType: string; base64: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Nie udało się odczytać zdjęcia.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Nieprawidłowy plik graficzny.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Brak kontekstu Canvas.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const previewUrl = canvas.toDataURL('image/jpeg', 0.82);
        const base64 = previewUrl.split(',')[1] || '';
        resolve({ mimeType: 'image/jpeg', base64, previewUrl });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function makeId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export const DEFAULT_BODY_PROFILE: BodyProfile = {
  sex: 'male',
  age: 30,
  heightCm: 178,
  activityFactor: 1.375,
  goalDeltaKcal: -500,
  autoAdaptTargets: true,
  configured: false
};

export function getLatestWeightEntry(weights: WeightEntry[]): WeightEntry | undefined {
  if (weights.length === 0) return undefined;
  return [...weights].sort((a, b) => b.date.localeCompare(a.date))[0];
}

export interface CalculatedTargets {
  bmr: number;
  tdee: number;
  targetKcal: number;
  targetProtein: number;
  targetFat: number;
  targetCarbs: number;
}

/**
 * Calculates daily kcal and macro targets from current body weight and metabolic profile
 * using Mifflin-St Jeor formula. Protein is scaled for fat-loss muscle retention without
 * over-shooting at higher starting weights.
 */
export function calculateTargetsFromWeight(
  weightKg: number,
  profile: BodyProfile
): CalculatedTargets {
  const w = Math.max(30, Math.min(300, weightKg));
  const h = Math.max(120, Math.min(240, profile.heightCm || 178));
  const a = Math.max(14, Math.min(100, profile.age || 30));
  const act = profile.activityFactor || 1.375;
  const delta = Number.isFinite(profile.goalDeltaKcal) ? profile.goalDeltaKcal : -500;

  const bmr = Math.round(10 * w + 6.25 * h - 5 * a + (profile.sex === 'male' ? 5 : -161));
  const tdee = Math.round(bmr * act);
  const minSafeKcal = profile.sex === 'male' ? 1500 : 1300;
  const targetKcal = Math.max(minSafeKcal, Math.round((tdee + delta) / 10) * 10);

  // Protein: ~1.8 g/kg capped at 32% of daily kcal so it stays realistic during long-term fat loss
  const targetProtein = Math.max(
    70,
    Math.min(Math.round(w * 1.8), Math.round((targetKcal * 0.32) / 4))
  );
  // Fat: 27% of kcal (min 40 g for hormonal health)
  const targetFat = Math.max(40, Math.round((targetKcal * 0.27) / 9));
  // Carbs: remaining calories
  const targetCarbs = Math.max(
    50,
    Math.round((targetKcal - targetProtein * 4 - targetFat * 9) / 4)
  );

  return { bmr, tdee, targetKcal, targetProtein, targetFat, targetCarbs };
}

export function applyAutoTargetsIfEnabled(
  settings: UserSettings,
  weights: WeightEntry[]
): UserSettings {
  const profile = settings.bodyProfile;
  if (!profile || !profile.autoAdaptTargets) return settings;
  const latest = getLatestWeightEntry(weights);
  if (!latest) return settings;

  const calc = calculateTargetsFromWeight(latest.weightKg, profile);
  return {
    ...settings,
    targetKcal: calc.targetKcal,
    targetProtein: calc.targetProtein,
    targetFat: calc.targetFat,
    targetCarbs: calc.targetCarbs
  };
}

export function getGoalDeltaLabel(goalDeltaKcal: number): string {
  if (goalDeltaKcal <= -600) return `Szybsze odchudzanie (${goalDeltaKcal} kcal)`;
  if (goalDeltaKcal <= -450) return `Odchudzanie długofalowe (${goalDeltaKcal} kcal)`;
  if (goalDeltaKcal < 0) return `Spokojne odchudzanie (${goalDeltaKcal} kcal)`;
  if (goalDeltaKcal === 0) return 'Utrzymanie wagi (0 kcal)';
  return `Budowa masy (+${goalDeltaKcal} kcal)`;
}
