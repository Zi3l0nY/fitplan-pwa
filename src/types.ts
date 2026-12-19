export type TabId = 'today' | 'plan' | 'shopping' | 'recipes' | 'progress';

export type SourceKind = 'homemade' | 'ready';

export type ShopCategory =
  | 'dairy'
  | 'meat'
  | 'produce'
  | 'grains'
  | 'fats_spices'
  | 'sweets_snacks'
  | 'other';

export type RecipeGroup =
  | 'jajeczne'
  | 'miesne'
  | 'makarony_ryz'
  | 'kanapki_tortille'
  | 'slodkie'
  | 'salatki'
  | 'gotowce'
  | 'niespodzianki'
  | 'inne';

export type PrepFilter = 'all' | 'express' | 'fast' | 'medium' | 'long';

export interface MealSlotConfig {
  id: string;
  name: string;
  defaultTime: string;
  codePrefix: string;
  enabled: boolean;
}

export interface Macros {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

export interface Product {
  id: string;
  name: string;
  brand?: string;
  category: ShopCategory;
  kcalPer100g: number;
  proteinPer100g: number;
  fatPer100g: number;
  carbsPer100g: number;
  defaultUnitName?: string;
  defaultUnitGrams?: number;
  sourceKind: SourceKind;
  incompleteMacros?: boolean;
}

export interface RecipeIngredient {
  productId: string;
  grams: number;
  unitLabel?: string;
}

export interface Recipe {
  id: string;
  code: string;
  name: string;
  mealTypes: string[];
  group: RecipeGroup;
  prepMinutes: number;
  reheatMinutes?: number;
  sourceKind: SourceKind;
  inPlanner: boolean;
  isSurprise?: boolean;
  image?: string;
  ingredients: RecipeIngredient[];
  manualMacros?: Macros;
  incompleteMacros?: boolean;
  steps: string[];
  notes?: string;
  defaultBatchDays?: number;
}

export interface PlannedMealEntry {
  id: string;
  date: string; // YYYY-MM-DD
  slotId: string;
  time: string;
  kind: 'recipe' | 'product' | 'quick';
  recipeId?: string;
  productId?: string;
  grams?: number;
  servings: number;
  customTitle?: string;
  quickMacros?: Macros;
  eaten: boolean;
  batchGroupId?: string;
  batchDayIndex?: number;
  batchTotalDays?: number;
  isSurprise?: boolean;
  reducedForSurprise?: boolean;
}

export interface WeightEntry {
  date: string; // YYYY-MM-DD
  weightKg: number;
  note?: string;
}

export interface CustomShoppingItem {
  id: string;
  name: string;
  amountText?: string;
  category: ShopCategory;
  checked: boolean;
}

export interface UserSettings {
  appName: string;
  targetKcal: number;
  targetProtein: number;
  targetFat: number;
  targetCarbs: number;
  goalWeightKg?: number;
  mealSlots: MealSlotConfig[];
  /** Days of week (0=Sun..6=Sat) with Surprise treat + smaller dinner (default [3, 6] = Wed & Sat) */
  surpriseDaysOfWeek?: number[];
}

export interface AppDatabase {
  version: number;
  settings: UserSettings;
  products: Product[];
  recipes: Recipe[];
  entries: PlannedMealEntry[];
  weights: WeightEntry[];
  shoppingCheckedKeys: Record<string, boolean>;
  customShoppingItems: CustomShoppingItem[];
}
