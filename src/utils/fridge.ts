import {
  FridgeItem,
  Macros,
  PantryItem,
  PlannedMealEntry,
  Product,
  Recipe,
  RecipeIngredient,
  ShopCategory,
  ShoppingTemplate
} from '../types';
import {
  calcBatchPerDayMacros,
  fitDayServingsToTarget,
  formatPlNumber,
  isRecipeBatchCookable,
  resolveRecipeBatchIngredients,
  round2
} from './nutrition';

export interface TemplateShoppingProduct {
  product: Product;
  neededGrams: number;
  purchaseGrams: number;
  packCount?: number;
  utilizationPct: number;
}

export interface TemplateSummary {
  items: TemplateShoppingProduct[];
  avgDailyMacros: Macros;
  overallUtilizationPct: number;
  /** Resolved per-meal serving multiplier (aligned by index with template.meals) */
  resolvedServings: number[];
  /** True when portions were automatically scaled to user's daily targetKcal */
  isAutoScaled: boolean;
}

/**
 * Resolves effective serving multipliers for each meal in a shopping template.
 * When `targetKcal` is provided and `template.autoScaleToTarget !== false`,
 * portions are automatically scaled in 0.05 steps (within [0.5, 2.0]) to match
 * `targetKcal` without exceeding it — using the same snapToPacks & whole-piece
 * rounding as the 3-day Catering Menu planner.
 */
export function resolveTemplateMealServings(
  template: ShoppingTemplate,
  recipesMap: Map<string, Recipe>,
  productsMap: Map<string, Product>,
  targetKcal?: number
): { servingsByIndex: number[]; isAutoScaled: boolean } {
  const baseServings = template.meals.map((m) =>
    m.servings && m.servings > 0 ? m.servings : 1
  );

  if (!targetKcal || targetKcal <= 0 || template.autoScaleToTarget === false) {
    return { servingsByIndex: baseServings, isAutoScaled: false };
  }

  const templateDays = Math.max(1, template.days || 3);
  const validItems: Array<{
    mealIdx: number;
    recipe: Recipe;
    days: number;
    batchDays: number;
  }> = [];

  template.meals.forEach((meal, idx) => {
    const recipe = recipesMap.get(meal.recipeId);
    if (!recipe) return;
    const days = Math.max(1, meal.days || 1);
    const batchDays = isRecipeBatchCookable(recipe) && days > 1 ? days : 1;
    validItems.push({ mealIdx: idx, recipe, days, batchDays });
  });

  if (validItems.length === 0) {
    return { servingsByIndex: baseServings, isAutoScaled: false };
  }

  const allFullTemplateDays = validItems.every((item) => item.days === templateDays);
  let fitted: number[];

  if (allFullTemplateDays) {
    fitted = fitDayServingsToTarget(
      validItems.map((item) => ({
        recipe: item.recipe,
        batchDays: item.batchDays,
        preferStable: item.batchDays > 1
      })),
      productsMap,
      targetKcal
    );
  } else {
    // Weighted generalization when meals span different numbers of days within the template
    const STEP = 0.05;
    const MIN_S = 0.5;
    const MAX_S = 2.0;
    const clampStep = (v: number) =>
      Math.max(MIN_S, Math.min(MAX_S, Math.round(v * 20) / 20));

    const weightedKcalAt = (idx: number, s: number): number => {
      const item = validItems[idx];
      const perDay = calcBatchPerDayMacros(item.recipe, productsMap, s, item.batchDays, true).kcal;
      return (perDay * item.days) / templateDays;
    };

    const rawDaily = validItems.reduce((sum, _, idx) => sum + weightedKcalAt(idx, 1), 0);
    const rawRatio = rawDaily > 0 ? targetKcal / rawDaily : 1;
    const startScale = Math.max(MIN_S, Math.min(MAX_S, Math.floor(rawRatio * 20 + 1e-9) / 20));
    fitted = validItems.map(() => startScale);

    const totalDailyKcal = () =>
      fitted.reduce((sum, s, idx) => sum + weightedKcalAt(idx, s), 0);

    const adjustOrder = validItems
      .map((item, idx) => ({ idx, stable: item.batchDays > 1 }))
      .sort((a, b) => Number(a.stable) - Number(b.stable))
      .map((x) => x.idx);

    for (let guard = 0; guard < 60 && totalDailyKcal() > targetKcal + 0.5; guard++) {
      let stepped = false;
      for (const idx of adjustOrder) {
        if (fitted[idx] <= MIN_S + 1e-9) continue;
        const nextS = clampStep(fitted[idx] - STEP);
        if (weightedKcalAt(idx, nextS) < weightedKcalAt(idx, fitted[idx])) {
          fitted[idx] = nextS;
          stepped = true;
          break;
        }
      }
      if (!stepped) {
        const anyIdx = adjustOrder.find((idx) => fitted[idx] > MIN_S + 1e-9);
        if (anyIdx === undefined) break;
        fitted[anyIdx] = clampStep(fitted[anyIdx] - STEP);
      }
    }

    for (let guard = 0; guard < 60; guard++) {
      const remaining = targetKcal - totalDailyKcal();
      if (remaining < 10) break;

      let bestIdx = -1;
      let bestGain = -1;
      const minServ = Math.min(...fitted);

      for (const passStable of [false, true]) {
        for (const idx of adjustOrder) {
          if ((validItems[idx].batchDays > 1) !== passStable) continue;
          if (fitted[idx] >= MAX_S - 1e-9) continue;
          if (fitted[idx] - minServ >= 0.15 - 1e-9) continue;

          const nextS = clampStep(fitted[idx] + STEP);
          const gain = weightedKcalAt(idx, nextS) - weightedKcalAt(idx, fitted[idx]);
          if (gain > 0 && gain <= remaining + 0.5 && gain > bestGain) {
            bestIdx = idx;
            bestGain = gain;
          }
        }
        if (bestIdx !== -1) break;
      }

      if (bestIdx === -1) break;
      fitted[bestIdx] = clampStep(fitted[bestIdx] + STEP);
    }
  }

  const servingsByIndex = [...baseServings];
  validItems.forEach((item, i) => {
    servingsByIndex[item.mealIdx] = fitted[i] ?? 1;
  });

  return { servingsByIndex, isAutoScaled: true };
}

/**
 * Aggregates all ingredients from a 3-day shopping template into whole store packs,
 * calculates pack utilization %, and computes average daily macros.
 */
export function computeTemplateSummary(
  template: ShoppingTemplate,
  recipesMap: Map<string, Recipe>,
  productsMap: Map<string, Product>,
  targetKcal?: number
): TemplateSummary {
  const { servingsByIndex, isAutoScaled } = resolveTemplateMealServings(
    template,
    recipesMap,
    productsMap,
    targetKcal
  );

  const neededMap = new Map<string, number>();
  let totalKcal = 0;
  let totalProtein = 0;
  let totalFat = 0;
  let totalCarbs = 0;

  template.meals.forEach((meal, idx) => {
    const recipe = recipesMap.get(meal.recipeId);
    if (!recipe) return;
    const days = Math.max(1, meal.days || 1);
    const mult = servingsByIndex[idx] && servingsByIndex[idx] > 0 ? servingsByIndex[idx] : 1;
    const batchDays = isRecipeBatchCookable(recipe) && days > 1 ? days : 1;
    const resolved = resolveRecipeBatchIngredients(recipe, productsMap, mult, batchDays, true);

    for (const ing of resolved) {
      const totalForMeal = ing.perDayGrams * days;
      neededMap.set(ing.productId, (neededMap.get(ing.productId) ?? 0) + totalForMeal);
    }

    const m = calcBatchPerDayMacros(recipe, productsMap, mult, batchDays, true);
    totalKcal += m.kcal * days;
    totalProtein += m.protein * days;
    totalFat += m.fat * days;
    totalCarbs += m.carbs * days;
  });

  for (const extra of template.extraItems ?? []) {
    if (extra.grams > 0) {
      neededMap.set(extra.productId, (neededMap.get(extra.productId) ?? 0) + extra.grams);
    }
  }

  const items: TemplateShoppingProduct[] = [];
  let sumNeededPackaged = 0;
  let sumPurchasedPackaged = 0;

  neededMap.forEach((rawGrams, productId) => {
    const product = productsMap.get(productId);
    if (!product || rawGrams <= 0) return;

    const neededGrams = round2(rawGrams);
    let purchaseGrams = neededGrams;
    let packCount: number | undefined;

    if (product.packGrams && product.packGrams > 0) {
      // If within 12% over whole pack, snap down slightly? No, for shopping list round to nearest whole pack (min 1)
      const exactPacks = neededGrams / product.packGrams;
      packCount = Math.max(1, exactPacks - Math.floor(exactPacks) <= 0.12 && Math.floor(exactPacks) >= 1
        ? Math.floor(exactPacks)
        : Math.ceil(exactPacks));
      purchaseGrams = round2(packCount * product.packGrams);
      if (product.category !== 'fats_spices') {
        sumNeededPackaged += Math.min(neededGrams, purchaseGrams);
        sumPurchasedPackaged += purchaseGrams;
      }
    } else if (product.defaultUnitGrams && product.defaultUnitGrams >= 40 && product.category === 'produce') {
      const count = Math.max(1, Math.round(neededGrams / product.defaultUnitGrams));
      purchaseGrams = round2(count * product.defaultUnitGrams);
    }

    const utilizationPct =
      purchaseGrams > 0 ? Math.min(100, Math.round((neededGrams / purchaseGrams) * 100)) : 100;

    items.push({
      product,
      neededGrams,
      purchaseGrams,
      packCount,
      utilizationPct
    });
  });

  items.sort((a, b) => a.product.name.localeCompare(b.product.name, 'pl'));

  const daysDivisor = Math.max(1, template.days || 3);
  const overallUtilizationPct =
    sumPurchasedPackaged > 0
      ? Math.min(100, Math.round((sumNeededPackaged / sumPurchasedPackaged) * 100))
      : 100;

  return {
    items,
    avgDailyMacros: {
      kcal: Math.round(totalKcal / daysDivisor),
      protein: Math.round(totalProtein / daysDivisor),
      fat: Math.round(totalFat / daysDivisor),
      carbs: Math.round(totalCarbs / daysDivisor)
    },
    overallUtilizationPct,
    resolvedServings: servingsByIndex,
    isAutoScaled
  };
}

/**
 * Formats product quantity for shopping list / fridge display in Polish.
 */
export function formatFridgeAmount(product: Product, grams: number): string {
  const g = Math.round(grams);
  if (product.packGrams && product.packGrams > 0) {
    const packs = grams / product.packGrams;
    const roundedPacks = Math.round(packs * 10) / 10;
    const packLabel = product.packName || `opak. ${product.packGrams} g`;
    if (Math.abs(packs - Math.round(packs)) < 0.08 && Math.round(packs) >= 1) {
      return `${Math.round(packs)}× ${packLabel} (${g} g)`;
    }
    if (roundedPacks >= 0.3) {
      return `${formatPlNumber(roundedPacks, 1)}× ${packLabel} (${g} g)`;
    }
  }
  if (product.defaultUnitName && product.defaultUnitGrams && product.defaultUnitGrams > 0) {
    const units = grams / product.defaultUnitGrams;
    if (units >= 0.45) {
      const display = Math.abs(units - Math.round(units)) < 0.12
        ? String(Math.round(units))
        : formatPlNumber(units, 1);
      return `${display} ${product.defaultUnitName} (${g} g)`;
    }
  }
  return `${g} g`;
}

/**
 * Resolves the exact per-day ingredients of any planned meal entry
 * (regular recipe, single product, or one-off AI fridge meal with customIngredients).
 */
export function resolveEntryIngredientsForFridge(
  entry: PlannedMealEntry,
  recipesMap: Map<string, Recipe>,
  productsMap: Map<string, Product>
): RecipeIngredient[] {
  const mult = entry.servings > 0 ? entry.servings : 1;

  if (entry.kind === 'recipe' && entry.recipeId) {
    const recipe = recipesMap.get(entry.recipeId);
    if (!recipe) return [];
    const batchDays =
      isRecipeBatchCookable(recipe) && entry.batchTotalDays && entry.batchTotalDays > 1
        ? entry.batchTotalDays
        : 1;
    const snap = entry.snapToPacks !== false;
    const resolved = resolveRecipeBatchIngredients(recipe, productsMap, mult, batchDays, snap);
    return resolved.map((r) => ({ productId: r.productId, grams: r.perDayGrams }));
  }

  if (entry.kind === 'product' && entry.productId) {
    const grams = round2((entry.grams ?? 100) * mult);
    return grams > 0 ? [{ productId: entry.productId, grams }] : [];
  }

  if (entry.kind === 'quick' && Array.isArray(entry.customIngredients) && entry.customIngredients.length > 0) {
    return entry.customIngredients
      .filter((i) => i.grams > 0)
      .map((i) => ({ productId: i.productId, grams: round2(i.grams * mult) }));
  }

  return [];
}

/**
 * Automatically updates fridge inventory when a meal is marked eaten (deduct)
 * or un-marked eaten (restore). Never goes below 0 g.
 */
export function applyMealEatenDeltaToFridge(
  fridgeItems: FridgeItem[],
  entry: PlannedMealEntry,
  isNowEaten: boolean,
  recipesMap: Map<string, Recipe>,
  productsMap: Map<string, Product>
): FridgeItem[] {
  const ingredients = resolveEntryIngredientsForFridge(entry, recipesMap, productsMap);
  if (ingredients.length === 0) return fridgeItems;

  const map = new Map<string, FridgeItem>(fridgeItems.map((item) => [item.productId, { ...item }]));
  let touched = false;
  const now = Date.now();

  for (const ing of ingredients) {
    if (ing.grams <= 0) continue;
    const prod = productsMap.get(ing.productId);
    const existing = map.get(ing.productId);

    if (isNowEaten) {
      if (!existing) continue;
      const nextGrams = round2(existing.grams - ing.grams);
      touched = true;
      if (nextGrams <= 3) {
        map.delete(ing.productId);
      } else {
        map.set(ing.productId, { productId: ing.productId, grams: nextGrams, updatedAt: now });
      }
    } else {
      // Un-checked eaten: restore ingredients back into fridge (skip tiny pantry fats/spices unless already tracked)
      if (!existing && prod?.category === 'fats_spices') continue;
      const prevGrams = existing?.grams ?? 0;
      touched = true;
      map.set(ing.productId, {
        productId: ing.productId,
        grams: round2(prevGrams + ing.grams),
        updatedAt: now
      });
    }
  }

  if (!touched) return fridgeItems;
  return Array.from(map.values());
}

/**
 * Adds a list of purchased/manual items into the fridge inventory (summing with existing grams).
 */
export function addItemsToFridge(
  fridgeItems: FridgeItem[],
  additions: Array<{ productId: string; grams: number }>
): FridgeItem[] {
  if (additions.length === 0) return fridgeItems;
  const map = new Map<string, FridgeItem>(fridgeItems.map((item) => [item.productId, { ...item }]));
  const now = Date.now();

  for (const add of additions) {
    if (add.grams <= 0) continue;
    const prev = map.get(add.productId);
    map.set(add.productId, {
      productId: add.productId,
      grams: round2((prev?.grams ?? 0) + add.grams),
      updatedAt: now
    });
  }

  return Array.from(map.values());
}

export interface FridgeRecipeMatch {
  recipe: Recipe;
  matchedCore: number;
  totalCore: number;
  coveragePct: number;
  canCookNow: boolean;
  missingProducts: Array<{ product: Product; neededGrams: number; haveGrams: number }>;
}

/**
 * Matches catalog recipes against current fridge contents (offline).
 * Basic pantry items (fats_spices) don't penalize match percentage.
 */
export function matchRecipesToFridge(
  recipes: Recipe[],
  fridgeItems: FridgeItem[],
  productsMap: Map<string, Product>
): FridgeRecipeMatch[] {
  if (fridgeItems.length === 0) return [];

  const fridgeMap = new Map<string, number>(fridgeItems.map((f) => [f.productId, f.grams]));
  const matches: FridgeRecipeMatch[] = [];

  for (const recipe of recipes) {
    if (recipe.isSurprise) continue;
    if (!recipe.ingredients || recipe.ingredients.length === 0) continue;

    const coreIngredients = recipe.ingredients.filter((ing) => {
      const p = productsMap.get(ing.productId);
      return p && p.category !== 'fats_spices';
    });
    const listToCheck = coreIngredients.length > 0 ? coreIngredients : recipe.ingredients;

    let matchedCore = 0;
    const missingProducts: Array<{ product: Product; neededGrams: number; haveGrams: number }> = [];

    for (const ing of listToCheck) {
      const prod = productsMap.get(ing.productId);
      if (!prod) continue;
      const haveGrams = fridgeMap.get(ing.productId) ?? 0;
      if (haveGrams >= ing.grams * 0.7) {
        matchedCore++;
      } else {
        missingProducts.push({
          product: prod,
          neededGrams: ing.grams,
          haveGrams: round2(haveGrams)
        });
      }
    }

    if (matchedCore === 0) continue;

    const totalCore = listToCheck.length;
    const coveragePct = Math.round((matchedCore / totalCore) * 100);
    const canCookNow = missingProducts.length === 0;

    matches.push({
      recipe,
      matchedCore,
      totalCore,
      coveragePct,
      canCookNow,
      missingProducts
    });
  }

  return matches.sort((a, b) => {
    if (a.canCookNow !== b.canCookNow) return a.canCookNow ? -1 : 1;
    if (b.coveragePct !== a.coveragePct) return b.coveragePct - a.coveragePct;
    if (a.missingProducts.length !== b.missingProducts.length) {
      return a.missingProducts.length - b.missingProducts.length;
    }
    return b.matchedCore - a.matchedCore;
  });
}

export const PANTRY_CATEGORY_ORDER: ShopCategory[] = [
  'produce',
  'dairy',
  'meat',
  'grains',
  'fats_spices',
  'sweets_snacks',
  'other'
];

function normalizePolish(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .trim();
}

const CATEGORY_KEYWORDS: Array<{ category: ShopCategory; keywords: string[] }> = [
  {
    category: 'sweets_snacks',
    keywords: [
      'czekolad', 'baton', 'wafel', 'ciastk', 'chips', 'orzech', 'migdal', 'nerkowc',
      'pistacj', 'slonecznik', 'pestk', 'budyn', 'pudding', 'lody', 'zelk', 'cukierk',
      'krakers', 'paluszk', 'popcorn', 'przekask', 'deser', 'twix', 'snickers', 'kinder',
      'mars', 'bounty', 'knoppers', 'nutell', 'krem czekoladow', 'protein bar', 'batonik',
      'drozdzo', 'paczek', 'czekotubk', 'sezamk', 'chałw', 'chalw', 'biszkopt'
    ]
  },
  {
    category: 'fats_spices',
    keywords: [
      'olej', 'oliw', 'ketchup', 'keczup', 'musztard', 'majonez', 'sos', 'ocet',
      'przypraw', 'sol ', 'pieprz', 'curry', 'oregano', 'bazyli', 'tymianek', 'miod',
      'syrop', 'maslo orzech', 'tahini', 'pesto', 'passat', 'koncentrat', 'przecier',
      'bulion', 'kostk', 'smalec', 'margaryn', 'sriracha', 'tabasco', 'chrzan',
      'cwikl', 'cynamon', 'kakao', 'slodzik', 'erytrytol', 'ksylitol', 'cukier',
      'proszek do pieczen', 'drozdze', 'soda'
    ]
  },
  {
    category: 'meat',
    keywords: [
      'kurczak', 'indyk', 'piers', 'udko', 'szynk', 'poledwic', 'schab', 'karkowk',
      'wolowin', 'wieprzow', 'mielon', 'kielbas', 'parowk', 'kabanos', 'boczek',
      'bekon', 'salami', 'losos', 'tunczyk', 'dorsz', 'makrel', 'sledz', 'krewetk',
      'ryb', 'filet', 'wedlin', 'pasztet', 'tofu', 'tempeh', 'kacz', 'cielen',
      'pstrag', 'mintaj', 'morszczuk', 'paluszki ryb', 'nuggets', 'kotlet', 'burger',
      'wolow', 'drób', 'drob', 'golonk', 'zeberk', 'stek'
    ]
  },
  {
    category: 'dairy',
    keywords: [
      'mlek', 'skyr', 'jogurt', 'twarog', 'twaroz', 'ser ', 'serek', 'sery', 'mozzarell',
      'feta', 'parmezan', 'cheddar', 'smietan', 'kefir', 'maslank', 'jajk', 'jajo',
      'jaja', 'maslo', 'ricott', 'halloumi', 'goud', 'camembert', 'almette', 'bieluch',
      'grani', 'wiejski', 'topion', 'zolty', 'plesniow', 'mascarpon', 'kvarg', 'serwatk',
      'bialko wpc', 'odzywk', 'whey', 'napoj owsian', 'napoj sojow', 'napoj migdal'
    ]
  },
  {
    category: 'produce',
    keywords: [
      'pomidor', 'ogorek', 'ogork', 'papryk', 'cebul', 'czosnek', 'salat', 'szpinak',
      'rukol', 'brokul', 'kalafior', 'marchew', 'ziemniak', 'batat', 'cukini',
      'baklazan', 'pieczark', 'grzyb', 'kapust', 'por ', 'seler', 'burak', 'rzodkiew',
      'szczypior', 'koperek', 'pietruszk', 'awokado', 'banan', 'jablk', 'gruszk',
      'pomarancz', 'mandarynk', 'cytryn', 'limonk', 'truskawk', 'malin', 'borowk',
      'jagod', 'winogron', 'kiwi', 'mango', 'ananas', 'arbuz', 'melon', 'brzoskwini',
      'nektarynk', 'sliwk', 'wisni', 'czeresni', 'warzyw', 'owoc', 'mrozonk',
      'kukurydz', 'groszek', 'fasol', 'ciecierzyc', 'soczewic', 'dyni', 'szparag',
      'kalarep', 'roszponk', 'jarmuz', 'oliwk', 'kapar', 'kiszony', 'kiszon'
    ]
  },
  {
    category: 'grains',
    keywords: [
      'chleb', 'bulk', 'bagietk', 'tost', 'tortill', 'wrap', 'pita', 'ryz', 'makaron',
      'kasz', 'platk', 'owsian', 'musli', 'granol', 'maka', 'kuskus', 'komos', 'quinoa',
      'peczak', 'gryczan', 'jaglan', 'wafel ryz', 'wafle ryz', 'pieczyw', 'kajzerk',
      'grahamk', 'wek', 'ciasto', 'pizza', 'spaghetti', 'penne', 'tagliatelle', 'gnocchi',
      'kopytk', 'pierog', 'kluski', 'nalesnik', 'pankejk', 'bulka tarta', 'otręb', 'otreb',
      'chia', 'siemie', 'bagiel', 'brioszk', 'rogal', 'grzank', 'suchar'
    ]
  }
];

/**
 * Instant offline Polish auto-classifier for pantry/shopping items.
 * Checks catalog products first, then falls back to normalized keyword matching.
 */
export function classifyPantryItemCategory(
  rawName: string,
  products?: Product[]
): { category: ShopCategory; matchedProductId?: string } {
  const norm = normalizePolish(rawName);
  if (!norm) return { category: 'other' };

  if (products && products.length > 0) {
    const exact = products.find((p) => normalizePolish(p.name) === norm);
    if (exact) return { category: exact.category, matchedProductId: exact.id };

    if (norm.length >= 3) {
      const partial = products.find((p) => {
        const pn = normalizePolish(p.name);
        return pn.includes(norm) || (pn.length >= 4 && norm.includes(pn));
      });
      if (partial) return { category: partial.category, matchedProductId: partial.id };
    }
  }

  const padded = ` ${norm} `;
  for (const group of CATEGORY_KEYWORDS) {
    for (const kw of group.keywords) {
      if (kw.endsWith(' ')) {
        if (padded.includes(` ${kw}`) || norm === kw.trim()) {
          return { category: group.category };
        }
      } else if (norm.includes(kw)) {
        return { category: group.category };
      }
    }
  }

  return { category: 'other' };
}

/**
 * Matches catalog recipes against 🟢 in-stock pantry items (offline, no gram tracking).
 */
export function matchRecipesToPantry(
  recipes: Recipe[],
  pantryItems: PantryItem[],
  productsMap: Map<string, Product>
): FridgeRecipeMatch[] {
  const inStock = pantryItems.filter((item) => item.inStock);
  if (inStock.length === 0) return [];

  const inStockProductIds = new Set(
    inStock.map((i) => i.productId).filter((id): id is string => Boolean(id))
  );
  const inStockNormNames = inStock
    .map((i) => normalizePolish(i.name))
    .filter((n) => n.length >= 3);

  const hasProductInPantry = (product: Product): boolean => {
    if (inStockProductIds.has(product.id)) return true;
    const prodNorm = normalizePolish(product.name);
    for (const pantryName of inStockNormNames) {
      if (prodNorm.includes(pantryName) || pantryName.includes(prodNorm)) {
        return true;
      }
      // Match first meaningful stem (e.g. "jajka" vs "jaja kurze", "kurczak" vs "piers z kurczaka")
      const tokens = pantryName.split(/\s+/).filter((t) => t.length >= 4);
      if (tokens.some((t) => prodNorm.includes(t.slice(0, Math.max(4, t.length - 1))))) {
        return true;
      }
    }
    return false;
  };

  const matches: FridgeRecipeMatch[] = [];

  for (const recipe of recipes) {
    if (recipe.isSurprise) continue;
    if (!recipe.ingredients || recipe.ingredients.length === 0) continue;

    const coreIngredients = recipe.ingredients.filter((ing) => {
      const p = productsMap.get(ing.productId);
      return p && p.category !== 'fats_spices';
    });
    const listToCheck = coreIngredients.length > 0 ? coreIngredients : recipe.ingredients;

    let matchedCore = 0;
    const missingProducts: Array<{ product: Product; neededGrams: number; haveGrams: number }> = [];

    for (const ing of listToCheck) {
      const prod = productsMap.get(ing.productId);
      if (!prod) continue;
      if (hasProductInPantry(prod)) {
        matchedCore++;
      } else {
        missingProducts.push({
          product: prod,
          neededGrams: ing.grams,
          haveGrams: 0
        });
      }
    }

    if (matchedCore === 0) continue;

    const totalCore = listToCheck.length;
    const coveragePct = Math.round((matchedCore / totalCore) * 100);
    const canCookNow = missingProducts.length === 0;

    matches.push({
      recipe,
      matchedCore,
      totalCore,
      coveragePct,
      canCookNow,
      missingProducts
    });
  }

  return matches.sort((a, b) => {
    if (a.canCookNow !== b.canCookNow) return a.canCookNow ? -1 : 1;
    if (b.coveragePct !== a.coveragePct) return b.coveragePct - a.coveragePct;
    if (a.missingProducts.length !== b.missingProducts.length) {
      return a.missingProducts.length - b.missingProducts.length;
    }
    return b.matchedCore - a.matchedCore;
  });
}
