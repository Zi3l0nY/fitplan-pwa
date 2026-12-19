import {
  BodyProfile,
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

export function calcEntryMacros(
  entry: PlannedMealEntry,
  recipesMap: Map<string, Recipe>,
  productsMap: Map<string, Product>
): Macros {
  const mult = entry.servings > 0 ? entry.servings : 1;
  if (entry.kind === 'recipe' && entry.recipeId) {
    const recipe = recipesMap.get(entry.recipeId);
    if (!recipe) return { kcal: 0, protein: 0, fat: 0, carbs: 0 };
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
  if (batchTotalDays && batchTotalDays > 1 && batchDayIndex && batchDayIndex > 1) {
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
