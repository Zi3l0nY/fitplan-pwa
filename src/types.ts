export type TabId = 'today' | 'kitchen' | 'history' | 'progress';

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

export interface DailyTargetSnapshot extends Macros {
  updatedAt?: number;
}

export interface Product {
  id: string;
  name: string;
  brand?: string;
  /** Optional EAN/UPC barcode for instant offline re-scanning */
  barcode?: string;
  category: ShopCategory;
  kcalPer100g: number;
  proteinPer100g: number;
  fatPer100g: number;
  carbsPer100g: number;
  defaultUnitName?: string;
  defaultUnitGrams?: number;
  /** Standard store package weight in grams (e.g. 750 for frozen veggies, 450 for skyr) for smart zero-waste batch rounding */
  packGrams?: number;
  /** Human-readable package label (e.g. 'paczka 750 g', 'puszka 120 g') */
  packName?: string;
  sourceKind: SourceKind;
  incompleteMacros?: boolean;
  updatedAt?: number;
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
  updatedAt?: number;
}

export interface AiMealBreakdownItem {
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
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
  /** When true (default for multi-day batches), rounds packaged ingredients to whole store packs */
  snapToPacks?: boolean;
  /** Optional ingredients for one-off AI fridge meals (kind: 'quick') so eaten-toggle deducts from fridge */
  customIngredients?: RecipeIngredient[];
  /** Optional cooking steps for one-off AI fridge meals */
  customSteps?: string[];
  /** Optional prep time in minutes for one-off AI fridge meals */
  customPrepMinutes?: number;
  /** Optional itemized breakdown from AI meal analysis (saved in history without storing photos) */
  aiBreakdown?: AiMealBreakdownItem[];
  /** AI confidence level for photo/label/text meal estimates */
  aiConfidence?: 'high' | 'medium' | 'estimate';
  /** Short AI note about assumptions (e.g. frying oil, sauce) */
  aiNote?: string;
  /** How this AI meal was logged */
  aiSource?: 'photo' | 'label' | 'text';
  isSurprise?: boolean;
  reducedForSurprise?: boolean;
  updatedAt?: number;
}

export interface WeightEntry {
  date: string; // YYYY-MM-DD
  weightKg: number;
  note?: string;
  updatedAt?: number;
}

export interface CustomShoppingItem {
  id: string;
  name: string;
  amountText?: string;
  category: ShopCategory;
  checked: boolean;
  updatedAt?: number;
}

export interface ShoppingTemplateMeal {
  slotId: string;
  recipeId: string;
  /** Number of days within the template (typically 1..3) */
  days: number;
  servings?: number;
}

export interface ShoppingTemplateItem {
  productId: string;
  grams: number;
}

export interface ShoppingTemplate {
  id: string;
  name: string;
  description?: string;
  days: number;
  meals: ShoppingTemplateMeal[];
  extraItems?: ShoppingTemplateItem[];
  /** When true (default when undefined), automatically scales meal portions to match user's daily targetKcal */
  autoScaleToTarget?: boolean;
  updatedAt?: number;
}

export interface FridgeItem {
  productId: string;
  grams: number;
  updatedAt?: number;
}

export interface PantryItem {
  id: string;
  name: string;
  category: ShopCategory;
  /** true = 🟢 mam w domu (dostępne dla AI), false = 🔴 brak / do kupienia */
  inStock: boolean;
  /** Optional link to catalog Product for offline recipe matching */
  productId?: string;
  updatedAt?: number;
}

export interface BodyProfile {
  sex: 'male' | 'female';
  age: number;
  heightCm: number;
  activityFactor: number;
  /** Daily calorie adjustment relative to TDEE (e.g. -500 for long-term fat loss) */
  goalDeltaKcal: number;
  /** When true, saving/deleting weight entries automatically recalculates kcal & macro targets */
  autoAdaptTargets: boolean;
  /** Becomes true once the user confirms their body profile */
  configured: boolean;
}

export interface UserSettings {
  appName: string;
  targetKcal: number;
  targetProtein: number;
  targetFat: number;
  targetCarbs: number;
  goalWeightKg?: number;
  bodyProfile?: BodyProfile;
  mealSlots: MealSlotConfig[];
  /** Days of week (0=Sun..6=Sat) with Surprise treat + smaller dinner (default [3, 6] = Wed & Sat) */
  surpriseDaysOfWeek?: number[];
  /** When true, shows the legacy planner-derived shopping list tab inside ShoppingView */
  showLegacyPlannerShopping?: boolean;
  updatedAt?: number;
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
  /** Reusable 3-day shopping list templates with assigned zero-waste dishes */
  shoppingTemplates?: ShoppingTemplate[];
  /** Live fridge inventory (legacy, kept for backwards compatibility) */
  fridgeItems?: FridgeItem[];
  /** Unified pantry & shopping list (🟢 inStock = have at home, 🔴 !inStock = need to buy) */
  pantryItems?: PantryItem[];
  /** Historical daily kcal & macro target snapshots keyed by YYYY-MM-DD so past days keep the target active on that day */
  dailyTargets?: Record<string, DailyTargetSnapshot>;
  /** Epoch ms of last local modification (for cross-device Gist sync) */
  lastModifiedAt?: number;
  /** Soft-delete tombstones (key like "recipe:r_1" -> deletedAt ms) for safe multi-device merge */
  deletedIds?: Record<string, number>;
}
