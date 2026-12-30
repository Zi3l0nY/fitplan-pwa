import { get, set } from 'idb-keyval';
import {
  createInitialDatabase,
  CURRENT_DB_VERSION,
  SEED_PRODUCTS,
  SEED_RECIPES,
  SEED_SHOPPING_TEMPLATES
} from '../data/seed';
import {
  AppDatabase,
  CustomShoppingItem,
  DailyTargetSnapshot,
  FridgeItem,
  PantryItem,
  PlannedMealEntry,
  Product,
  Recipe,
  ShoppingTemplate,
  WeightEntry
} from '../types';
import { DEFAULT_BODY_PROFILE, toISODate } from '../utils/nutrition';

const DB_KEY = 'fitplan_pwa_db_v1';
const FALLBACK_LS_KEY = 'fitplan_pwa_db_fallback_v1';

const LEGACY_SEED_ENTRY_IDS = new Set([
  'e_y1',
  'e_y2',
  'e_y3',
  'e_y4',
  'e_t1',
  'e_t2',
  'e_t3',
  'e_t4',
  'e_tm1',
  'e_tm2',
  'e_tm3',
  'e_tm4'
]);

const LEGACY_SEED_WEIGHTS = new Set([86.4, 86.1, 85.8, 85.5, 85.2, 84.9]);

const LEGACY_V3_RECIPE_IDS = new Set([
  'r_s01', 'r_s02', 'r_s03', 'r_s04', 'r_s05', 'r_s06', 'r_s07', 'r_s08', 'r_s09', 'r_s10',
  'r_o01', 'r_o02', 'r_o03', 'r_o04', 'r_o05', 'r_o06', 'r_o07', 'r_o08', 'r_o09', 'r_o10',
  'r_p01', 'r_p02', 'r_p03', 'r_p04', 'r_p05', 'r_p06', 'r_p07', 'r_p08', 'r_p09',
  'r_k01', 'r_k02', 'r_k03', 'r_k04', 'r_k05', 'r_k06', 'r_k07', 'r_k08', 'r_k09',
  'r_n01', 'r_n02', 'r_n03', 'r_n04', 'r_n05', 'r_n06', 'r_n07', 'r_n08'
]);

const LEGACY_V3_REMOVED_PRODUCT_IDS = new Set([
  'p_bacon',
  'p_turkey_ham',
  'p_cream_cheese_light',
  'p_cheddar',
  'p_protein_pudding',
  'p_strawberries',
  'p_hotdog_bun',
  'p_ketchup_mustard',
  'p_tomato',
  'p_cucumber',
  'p_salad_mix',
  'p_cottage_cheese',
  'p_flour',
  'p_honey',
  'p_sundried_tomato',
  'p_beef_lean',
  'p_tomato_passata',
  'p_blueberries',
  'p_smoked_salmon',
  'p_kinder_bueno',
  'p_magnum_icecream',
  'p_snickers',
  'p_protein_icecream',
  'p_protein_bar',
  'p_knoppers',
  'p_cone_icecream',
  'p_sweet_bun'
]);

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage && navigator.storage.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore browser permission quirks
  }
  return false;
}

const SWEETS_MEAL_SLOT = {
  id: 'sweets',
  name: 'Słodycze',
  defaultTime: '21:00',
  codePrefix: 'C',
  enabled: true
} as const;

function ensureRequiredMealSlots(
  settings: AppDatabase['settings']
): { settings: AppDatabase['settings']; changed: boolean } {
  if (settings.mealSlots.some((s) => s.id === 'sweets')) {
    return { settings, changed: false };
  }
  return {
    settings: {
      ...settings,
      mealSlots: [...settings.mealSlots, { ...SWEETS_MEAL_SLOT }]
    },
    changed: true
  };
}

/**
 * Automatically injects newly added SEED_PRODUCTS and SEED_RECIPES from code updates
 * without overwriting user-edited recipes, daily meal entries, or weight logs.
 */
function upgradeAndSyncSeedCatalog(db: AppDatabase): { db: AppDatabase; changed: boolean } {
  let changed = false;
  let nextSettings = db.settings;
  let nextEntries = db.entries;
  let nextWeights = db.weights;
  let nextProducts = [...db.products];
  let nextRecipes = [...db.recipes];

  // One-time migration from v3 -> v4: swap old factory recipes/products for the new
  // user-tailored budget & zero-waste catalog while preserving every user entry, weight,
  // and custom recipe.
  if ((db.version ?? 1) < 4) {
    const referencedRecipeIds = new Set(
      nextEntries.map((e) => e.recipeId).filter((id): id is string => Boolean(id))
    );

    nextRecipes = nextRecipes
      .filter((r) => !LEGACY_V3_RECIPE_IDS.has(r.id) || referencedRecipeIds.has(r.id))
      .map((r) =>
        LEGACY_V3_RECIPE_IDS.has(r.id) && r.inPlanner ? { ...r, inPlanner: false } : r
      );

    const referencedProductIds = new Set<string>();
    for (const e of nextEntries) {
      if (e.productId) referencedProductIds.add(e.productId);
    }
    for (const r of nextRecipes) {
      for (const ing of r.ingredients) {
        referencedProductIds.add(ing.productId);
      }
    }

    nextProducts = nextProducts.filter(
      (p) => !LEGACY_V3_REMOVED_PRODUCT_IDS.has(p.id) || referencedProductIds.has(p.id)
    );

    // Refresh shared seed product definitions (clean names/units) while keeping custom products
    const seedProdMap = new Map(SEED_PRODUCTS.map((sp) => [sp.id, sp]));
    nextProducts = nextProducts.map((p) => seedProdMap.get(p.id) ?? p);

    // Switch default meal plan to 3 main meals (disable snack by default; recipes stay available)
    nextSettings = {
      ...nextSettings,
      mealSlots: nextSettings.mealSlots.map((slot) =>
        slot.id === 'snack' ? { ...slot, enabled: false } : slot
      )
    };
    changed = true;
  }

  const prodIds = new Set(nextProducts.map((p) => p.id));
  for (const sp of SEED_PRODUCTS) {
    if (!prodIds.has(sp.id)) {
      nextProducts.push(sp);
      changed = true;
    }
  }

  const recIds = new Set(nextRecipes.map((r) => r.id));
  for (const sr of SEED_RECIPES) {
    if (!recIds.has(sr.id)) {
      nextRecipes.push(sr);
      changed = true;
    }
  }

  if (!Array.isArray(nextSettings.surpriseDaysOfWeek)) {
    nextSettings = {
      ...nextSettings,
      surpriseDaysOfWeek: [3, 6]
    };
    changed = true;
  }

  if (!nextSettings.bodyProfile) {
    nextSettings = {
      ...nextSettings,
      bodyProfile: { ...DEFAULT_BODY_PROFILE }
    };
    changed = true;
  }

  // One-time migration from v1/v2 -> v3: strip untouched factory demo entries & demo weights
  // while preserving every meal or weight logged by the user.
  if ((db.version ?? 1) < 3) {
    const filteredEntries = nextEntries.filter((e) => !LEGACY_SEED_ENTRY_IDS.has(e.id));
    if (filteredEntries.length !== nextEntries.length) {
      nextEntries = filteredEntries;
      changed = true;
    }

    const looksLikePureDemoWeights =
      nextWeights.length > 0 &&
      nextWeights.length <= 6 &&
      nextWeights.every(
        (w) =>
          LEGACY_SEED_WEIGHTS.has(w.weightKg) &&
          (!w.note || w.note === 'Start planu' || w.note === 'Poranny pomiar')
      );
    if (looksLikePureDemoWeights) {
      nextWeights = [];
      if (nextSettings.goalWeightKg === 80 && nextSettings.targetKcal === 2700) {
        nextSettings = {
          ...nextSettings,
          goalWeightKg: undefined
        };
      }
      changed = true;
    }
  }

  let nextDeletedIds = db.deletedIds ?? {};
  let nextLastModifiedAt = db.lastModifiedAt;

  if ((db.version ?? 1) < 5) {
    if (!db.deletedIds) {
      nextDeletedIds = {};
    }
    if (!nextLastModifiedAt) {
      nextLastModifiedAt = Date.now();
    }
    changed = true;
  }

  // One-time migration from v5 -> v6:
  // 1) Backfill `packGrams` / `packName` on existing seed products for smart full-pack batch rounding.
  // 2) Upgrade untouched factory seed recipes (`r_v2_*`) with detailed gram-based step-by-step instructions
  //    without touching user meals, weights, settings, or custom/edited recipes.
  if ((db.version ?? 1) < 6) {
    const seedProdMap = new Map(SEED_PRODUCTS.map((sp) => [sp.id, sp]));
    nextProducts = nextProducts.map((p) => {
      const sp = seedProdMap.get(p.id);
      if (sp?.packGrams && !p.packGrams) {
        return { ...p, packGrams: sp.packGrams, packName: sp.packName };
      }
      return p;
    });

    const seedRecMap = new Map(SEED_RECIPES.map((sr) => [sr.id, sr]));
    nextRecipes = nextRecipes.map((r) => {
      const sr = seedRecMap.get(r.id);
      if (!sr) return r;
      if (!r.updatedAt || r.steps.length <= 3) {
        return {
          ...r,
          steps: sr.steps,
          notes: r.notes ?? sr.notes
        };
      }
      return r;
    });

    changed = true;
  }

  // v7 migration: fix grocery store units (remove "1/4 puszki", "pół szt.", "garść", "porcja" on produce/dairy)
  // and add missing packGrams/packName (pieczarki tacka 250g, jogurt 400g, szczypiorek pęczek)
  if ((db.version ?? 1) < 7) {
    const seedProdMap = new Map(SEED_PRODUCTS.map((sp) => [sp.id, sp]));
    nextProducts = nextProducts.map((p) => {
      const sp = seedProdMap.get(p.id);
      if (!sp) return p;
      // Preserve user-edited custom products, update default seed catalog units & packaging
      if (!p.updatedAt) {
        return {
          ...p,
          defaultUnitName: sp.defaultUnitName,
          defaultUnitGrams: sp.defaultUnitGrams,
          packGrams: sp.packGrams ?? p.packGrams,
          packName: sp.packName ?? p.packName
        };
      }
      return p;
    });
    changed = true;
  }

  let nextShoppingTemplates = Array.isArray(db.shoppingTemplates)
    ? [...db.shoppingTemplates]
    : undefined;
  let nextFridgeItems = Array.isArray(db.fridgeItems) ? [...db.fridgeItems] : undefined;

  const hasAnyDeletedTemplate = Object.keys(db.deletedIds ?? {}).some((k) =>
    k.startsWith('template:')
  );

  // v8 migration: seed 3-day zero-waste shopping templates and initialize live fridge inventory
  // without touching existing meals, weights, recipes, or settings.
  if ((db.version ?? 1) < 8) {
    if (!nextShoppingTemplates || nextShoppingTemplates.length === 0) {
      nextShoppingTemplates = SEED_SHOPPING_TEMPLATES.map((t) => ({ ...t }));
    }
    if (!nextFridgeItems) {
      nextFridgeItems = [];
    }
    changed = true;
  }

  if (!nextShoppingTemplates || (nextShoppingTemplates.length === 0 && !hasAnyDeletedTemplate)) {
    nextShoppingTemplates = SEED_SHOPPING_TEMPLATES.map((t) => ({ ...t }));
    changed = true;
  }
  if (!nextFridgeItems) {
    nextFridgeItems = [];
    changed = true;
  }

  // v9 migration & safeguard: always ensure the optional "Słodycze" slot exists below Kolacja
  // (users can toggle `enabled: false` in Settings, but older Gist/DB payloads must not erase it)
  const ensuredSlots = ensureRequiredMealSlots(nextSettings);
  if (ensuredSlots.changed) {
    nextSettings = ensuredSlots.settings;
    changed = true;
  }

  // v10 migration: initialize per-day historical target snapshots so future target/weight changes
  // never rewrite the calorie/macro target shown on past days.
  let nextDailyTargets: Record<string, DailyTargetSnapshot> = { ...(db.dailyTargets ?? {}) };
  if ((db.version ?? 1) < 10 || !db.dailyTargets) {
    const now = Date.now();
    for (const entry of nextEntries) {
      if (!nextDailyTargets[entry.date]) {
        nextDailyTargets[entry.date] = {
          kcal: nextSettings.targetKcal,
          protein: nextSettings.targetProtein,
          fat: nextSettings.targetFat,
          carbs: nextSettings.targetCarbs,
          updatedAt: now
        };
      }
    }
    changed = true;
  }

  // v11 migration: unified pantry & shopping list (`pantryItems`) with 🟢 inStock / 🔴 to-buy status.
  // Safely migrates existing fridge items (🟢) and custom shopping items (checked -> 🟢, unchecked -> 🔴)
  // without touching meals, weights, recipes, or settings.
  let nextPantryItems: PantryItem[] = Array.isArray(db.pantryItems) ? [...db.pantryItems] : [];
  if ((db.version ?? 1) < 11 || !Array.isArray(db.pantryItems)) {
    if (nextPantryItems.length === 0) {
      const now = Date.now();
      const prodMap = new Map(nextProducts.map((p) => [p.id, p]));
      const seenNames = new Set<string>();

      for (const f of nextFridgeItems) {
        const prod = prodMap.get(f.productId);
        if (!prod) continue;
        const key = prod.name.trim().toLowerCase();
        if (!key || seenNames.has(key)) continue;
        seenNames.add(key);
        nextPantryItems.push({
          id: `pantry_${f.productId}`,
          name: prod.name,
          category: prod.category,
          inStock: true,
          productId: prod.id,
          updatedAt: f.updatedAt ?? now
        });
      }

      for (const c of db.customShoppingItems ?? []) {
        const label = c.amountText ? `${c.name} (${c.amountText})` : c.name;
        const key = c.name.trim().toLowerCase();
        if (!key || seenNames.has(key)) continue;
        seenNames.add(key);
        nextPantryItems.push({
          id: `pantry_shop_${c.id}`,
          name: label.trim(),
          category: c.category,
          inStock: Boolean(c.checked),
          updatedAt: c.updatedAt ?? now
        });
      }
    }
    changed = true;
  }

  if ((db.version ?? 1) < CURRENT_DB_VERSION) {
    changed = true;
  }

  if (!changed) return { db, changed: false };
  return {
    db: {
      ...db,
      version: CURRENT_DB_VERSION,
      settings: nextSettings,
      products: nextProducts,
      recipes: nextRecipes,
      entries: nextEntries,
      weights: nextWeights,
      shoppingTemplates: nextShoppingTemplates,
      fridgeItems: nextFridgeItems,
      pantryItems: nextPantryItems,
      dailyTargets: nextDailyTargets,
      deletedIds: nextDeletedIds,
      lastModifiedAt: nextLastModifiedAt ?? Date.now()
    },
    changed: true
  };
}

export async function loadDatabase(): Promise<AppDatabase> {
  try {
    const stored = await get<AppDatabase>(DB_KEY);
    if (stored && stored.version && Array.isArray(stored.recipes)) {
      const { db: upgraded, changed } = upgradeAndSyncSeedCatalog(stored);
      if (changed) await saveDatabase(upgraded);
      return upgraded;
    }
  } catch {
    try {
      const raw = localStorage.getItem(FALLBACK_LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppDatabase;
        if (parsed && Array.isArray(parsed.recipes)) {
          const { db: upgraded, changed } = upgradeAndSyncSeedCatalog(parsed);
          if (changed) await saveDatabase(upgraded);
          return upgraded;
        }
      }
    } catch {
      // ignore
    }
  }

  const initial = createInitialDatabase();
  await saveDatabase(initial);
  return initial;
}

export async function saveDatabase(db: AppDatabase): Promise<void> {
  try {
    await set(DB_KEY, db);
  } catch {
    try {
      localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(db));
    } catch {
      // ignore quota
    }
  }
}

export function validateBackupPayload(data: unknown): data is Partial<AppDatabase> {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  return Array.isArray(obj.recipes) || Array.isArray(obj.products);
}

export function mergeCatalogIntoDb(
  current: AppDatabase,
  incoming: Partial<AppDatabase>
): { nextDb: AppDatabase; addedRecipes: number; addedProducts: number } {
  const existingProducts = new Map<string, Product>(current.products.map((p) => [p.id, p]));
  let addedProducts = 0;
  for (const prod of incoming.products ?? []) {
    if (!prod || !prod.id || !prod.name) continue;
    if (!existingProducts.has(prod.id)) addedProducts++;
    existingProducts.set(prod.id, prod);
  }

  const existingRecipes = new Map<string, Recipe>(current.recipes.map((r) => [r.id, r]));
  let addedRecipes = 0;
  for (const rec of incoming.recipes ?? []) {
    if (!rec || !rec.id || !rec.name) continue;
    if (!existingRecipes.has(rec.id)) addedRecipes++;
    existingRecipes.set(rec.id, rec);
  }

  return {
    nextDb: {
      ...current,
      products: Array.from(existingProducts.values()),
      recipes: Array.from(existingRecipes.values()),
      lastModifiedAt: Date.now()
    },
    addedRecipes,
    addedProducts
  };
}

const TOMBSTONE_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;

function stampCollection<T extends { updatedAt?: number }>(
  prevItems: T[],
  nextItems: T[],
  getKey: (item: T) => string,
  prefix: string,
  now: number,
  deletedIds: Record<string, number>
): T[] {
  const prevMap = new Map(prevItems.map((item) => [getKey(item), item]));
  const nextKeys = new Set<string>();

  const stamped = nextItems.map((item) => {
    const key = getKey(item);
    nextKeys.add(key);
    const prevItem = prevMap.get(key);
    if (!prevItem || prevItem !== item) {
      return { ...item, updatedAt: Math.max(now, item.updatedAt ?? 0) };
    }
    return item;
  });

  for (const key of prevMap.keys()) {
    if (!nextKeys.has(key)) {
      deletedIds[`${prefix}:${key}`] = now;
    }
  }

  return stamped;
}

/**
 * Automatically stamps updatedAt on mutated records and records soft-delete tombstones
 * so multi-device GitHub Gist sync can merge changes cleanly without losing edits.
 */
export function stampDatabaseMutation(prev: AppDatabase, next: AppDatabase): AppDatabase {
  const now = Date.now();
  const nextDeletedIds: Record<string, number> = { ...(next.deletedIds ?? prev.deletedIds ?? {}) };

  const products =
    prev.products === next.products
      ? next.products
      : stampCollection(prev.products, next.products, (p) => p.id, 'product', now, nextDeletedIds);

  const recipes =
    prev.recipes === next.recipes
      ? next.recipes
      : stampCollection(prev.recipes, next.recipes, (r) => r.id, 'recipe', now, nextDeletedIds);

  const entries =
    prev.entries === next.entries
      ? next.entries
      : stampCollection(prev.entries, next.entries, (e) => e.id, 'entry', now, nextDeletedIds);

  const weights =
    prev.weights === next.weights
      ? next.weights
      : stampCollection(prev.weights, next.weights, (w) => w.date, 'weight', now, nextDeletedIds);

  const customShoppingItems =
    prev.customShoppingItems === next.customShoppingItems
      ? next.customShoppingItems
      : stampCollection(
          prev.customShoppingItems,
          next.customShoppingItems,
          (c) => c.id,
          'shop',
          now,
          nextDeletedIds
        );

  const prevTemplates = prev.shoppingTemplates ?? [];
  const nextTemplatesRaw = next.shoppingTemplates ?? [];
  const shoppingTemplates =
    prev.shoppingTemplates === next.shoppingTemplates
      ? nextTemplatesRaw
      : stampCollection(
          prevTemplates,
          nextTemplatesRaw,
          (t) => t.id,
          'template',
          now,
          nextDeletedIds
        );

  const prevFridge = prev.fridgeItems ?? [];
  const nextFridgeRaw = next.fridgeItems ?? [];
  const fridgeItems =
    prev.fridgeItems === next.fridgeItems
      ? nextFridgeRaw
      : stampCollection(
          prevFridge,
          nextFridgeRaw,
          (f) => f.productId,
          'fridge',
          now,
          nextDeletedIds
        );

  const prevPantry = prev.pantryItems ?? [];
  const nextPantryRaw = next.pantryItems ?? [];
  const pantryItems =
    prev.pantryItems === next.pantryItems
      ? nextPantryRaw
      : stampCollection(
          prevPantry,
          nextPantryRaw,
          (p) => p.id,
          'pantry',
          now,
          nextDeletedIds
        );

  const settings =
    prev.settings === next.settings
      ? next.settings
      : { ...next.settings, updatedAt: Math.max(now, next.settings.updatedAt ?? 0) };

  // Keep per-day target snapshots up to date:
  // - Whenever a day receives meal entries and doesn't have a snapshot yet, lock in current targets for that day.
  // - Whenever targets change in settings (e.g. new weight or manual edit), update ONLY today's snapshot
  //   so past days keep their historical target.
  const nextDailyTargets: Record<string, DailyTargetSnapshot> = {
    ...(next.dailyTargets ?? prev.dailyTargets ?? {})
  };
  const targetsChanged =
    prev.settings.targetKcal !== settings.targetKcal ||
    prev.settings.targetProtein !== settings.targetProtein ||
    prev.settings.targetFat !== settings.targetFat ||
    prev.settings.targetCarbs !== settings.targetCarbs;

  if (prev.entries !== next.entries) {
    for (const e of entries) {
      if (!nextDailyTargets[e.date]) {
        nextDailyTargets[e.date] = {
          kcal: settings.targetKcal,
          protein: settings.targetProtein,
          fat: settings.targetFat,
          carbs: settings.targetCarbs,
          updatedAt: now
        };
      }
    }
  }
  if (targetsChanged) {
    const todayIso = toISODate(new Date());
    nextDailyTargets[todayIso] = {
      kcal: settings.targetKcal,
      protein: settings.targetProtein,
      fat: settings.targetFat,
      carbs: settings.targetCarbs,
      updatedAt: now
    };
  }

  // Prune very old tombstones (>90 days)
  const cutoff = now - TOMBSTONE_MAX_AGE_MS;
  for (const [k, ts] of Object.entries(nextDeletedIds)) {
    if (ts < cutoff) delete nextDeletedIds[k];
  }

  return {
    ...next,
    version: CURRENT_DB_VERSION,
    settings,
    products,
    recipes,
    entries,
    weights,
    customShoppingItems,
    shoppingTemplates,
    fridgeItems,
    pantryItems,
    dailyTargets: nextDailyTargets,
    deletedIds: nextDeletedIds,
    lastModifiedAt: now
  };
}

function mergeCollectionByTimestamp<T extends { updatedAt?: number }>(
  localItems: T[],
  remoteItems: T[],
  getKey: (item: T) => string,
  prefix: string,
  mergedDeleted: Record<string, number>
): { items: T[]; changedFromLocal: boolean; changedFromRemote: boolean } {
  const localMap = new Map(localItems.map((i) => [getKey(i), i]));
  const remoteMap = new Map(remoteItems.map((i) => [getKey(i), i]));
  const allKeys = new Set<string>([...localMap.keys(), ...remoteMap.keys()]);

  const result: T[] = [];
  let changedFromLocal = false;
  let changedFromRemote = false;

  for (const key of allKeys) {
    const loc = localMap.get(key);
    const rem = remoteMap.get(key);
    const delTs = mergedDeleted[`${prefix}:${key}`] ?? 0;
    const locTs = loc?.updatedAt ?? 0;
    const remTs = rem?.updatedAt ?? 0;

    if (delTs > Math.max(locTs, remTs)) {
      if (loc) changedFromLocal = true;
      if (rem) changedFromRemote = true;
      continue;
    }

    if (loc && !rem) {
      result.push(loc);
      changedFromRemote = true;
    } else if (!loc && rem) {
      result.push(rem);
      changedFromLocal = true;
    } else if (loc && rem) {
      if (remTs > locTs) {
        result.push(rem);
        changedFromLocal = true;
      } else if (locTs > remTs) {
        result.push(loc);
        changedFromRemote = true;
      } else {
        // Equal timestamp: keep local, check if content differs
        result.push(loc);
      }
    }
  }

  return { items: result, changedFromLocal, changedFromRemote };
}

export function mergeDatabasesForSync(
  local: AppDatabase,
  remote: AppDatabase
): {
  merged: AppDatabase;
  localChanged: boolean;
  remoteNeedsPush: boolean;
} {
  const mergedDeleted: Record<string, number> = { ...(local.deletedIds ?? {}) };
  let deletedChangedLocal = false;
  let deletedChangedRemote = false;

  for (const [k, remTs] of Object.entries(remote.deletedIds ?? {})) {
    const locTs = mergedDeleted[k] ?? 0;
    if (remTs > locTs) {
      mergedDeleted[k] = remTs;
      deletedChangedLocal = true;
    } else if (locTs > remTs) {
      deletedChangedRemote = true;
    }
  }
  for (const k of Object.keys(local.deletedIds ?? {})) {
    if (!(k in (remote.deletedIds ?? {}))) {
      deletedChangedRemote = true;
    }
  }

  const productsRes = mergeCollectionByTimestamp<Product>(
    local.products,
    remote.products ?? [],
    (p) => p.id,
    'product',
    mergedDeleted
  );
  const recipesRes = mergeCollectionByTimestamp<Recipe>(
    local.recipes,
    remote.recipes ?? [],
    (r) => r.id,
    'recipe',
    mergedDeleted
  );
  const entriesRes = mergeCollectionByTimestamp<PlannedMealEntry>(
    local.entries,
    remote.entries ?? [],
    (e) => e.id,
    'entry',
    mergedDeleted
  );
  const weightsRes = mergeCollectionByTimestamp<WeightEntry>(
    local.weights,
    remote.weights ?? [],
    (w) => w.date,
    'weight',
    mergedDeleted
  );
  const customShopRes = mergeCollectionByTimestamp<CustomShoppingItem>(
    local.customShoppingItems ?? [],
    remote.customShoppingItems ?? [],
    (c) => c.id,
    'shop',
    mergedDeleted
  );
  const templatesRes = mergeCollectionByTimestamp<ShoppingTemplate>(
    local.shoppingTemplates ?? [],
    remote.shoppingTemplates ?? [],
    (t) => t.id,
    'template',
    mergedDeleted
  );
  const fridgeRes = mergeCollectionByTimestamp<FridgeItem>(
    local.fridgeItems ?? [],
    remote.fridgeItems ?? [],
    (f) => f.productId,
    'fridge',
    mergedDeleted
  );
  const pantryRes = mergeCollectionByTimestamp<PantryItem>(
    local.pantryItems ?? [],
    remote.pantryItems ?? [],
    (p) => p.id,
    'pantry',
    mergedDeleted
  );

  const localSettingsTs = local.settings.updatedAt ?? 0;
  const remoteSettingsTs = remote.settings?.updatedAt ?? 0;
  const useRemoteSettings = Boolean(remote.settings) && remoteSettingsTs > localSettingsTs;
  const rawMergedSettings = useRemoteSettings ? remote.settings : local.settings;
  const ensuredMergedSlots = ensureRequiredMealSlots(rawMergedSettings);
  const mergedSettings = ensuredMergedSlots.settings;
  const settingsChangedLocal =
    useRemoteSettings ||
    (ensuredMergedSlots.changed && !local.settings.mealSlots.some((s) => s.id === 'sweets'));
  const settingsChangedRemote =
    localSettingsTs > remoteSettingsTs ||
    (ensuredMergedSlots.changed && !(remote.settings?.mealSlots ?? []).some((s) => s.id === 'sweets'));

  const localMod = local.lastModifiedAt ?? 0;
  const remoteMod = remote.lastModifiedAt ?? 0;
  const mergedShoppingChecked =
    remoteMod > localMod
      ? { ...(local.shoppingCheckedKeys ?? {}), ...(remote.shoppingCheckedKeys ?? {}) }
      : { ...(remote.shoppingCheckedKeys ?? {}), ...(local.shoppingCheckedKeys ?? {}) };

  // Merge per-day target snapshots by updatedAt per date key
  const mergedDailyTargets: Record<string, DailyTargetSnapshot> = {};
  const allTargetDates = new Set<string>([
    ...Object.keys(local.dailyTargets ?? {}),
    ...Object.keys(remote.dailyTargets ?? {})
  ]);
  let dailyTargetsChangedLocal = false;
  let dailyTargetsChangedRemote = false;
  for (const dateKey of allTargetDates) {
    const loc = local.dailyTargets?.[dateKey];
    const rem = remote.dailyTargets?.[dateKey];
    if (loc && !rem) {
      mergedDailyTargets[dateKey] = loc;
      dailyTargetsChangedRemote = true;
    } else if (!loc && rem) {
      mergedDailyTargets[dateKey] = rem;
      dailyTargetsChangedLocal = true;
    } else if (loc && rem) {
      if ((rem.updatedAt ?? 0) > (loc.updatedAt ?? 0)) {
        mergedDailyTargets[dateKey] = rem;
        dailyTargetsChangedLocal = true;
      } else if ((loc.updatedAt ?? 0) > (rem.updatedAt ?? 0)) {
        mergedDailyTargets[dateKey] = loc;
        dailyTargetsChangedRemote = true;
      } else {
        mergedDailyTargets[dateKey] = loc;
      }
    }
  }

  const localChanged =
    deletedChangedLocal ||
    productsRes.changedFromLocal ||
    recipesRes.changedFromLocal ||
    entriesRes.changedFromLocal ||
    weightsRes.changedFromLocal ||
    customShopRes.changedFromLocal ||
    templatesRes.changedFromLocal ||
    fridgeRes.changedFromLocal ||
    pantryRes.changedFromLocal ||
    settingsChangedLocal ||
    dailyTargetsChangedLocal ||
    remoteMod > localMod;

  const remoteNeedsPush =
    deletedChangedRemote ||
    productsRes.changedFromRemote ||
    recipesRes.changedFromRemote ||
    entriesRes.changedFromRemote ||
    weightsRes.changedFromRemote ||
    customShopRes.changedFromRemote ||
    templatesRes.changedFromRemote ||
    fridgeRes.changedFromRemote ||
    pantryRes.changedFromRemote ||
    settingsChangedRemote ||
    dailyTargetsChangedRemote ||
    localMod > remoteMod;

  const merged: AppDatabase = {
    version: Math.max(local.version, remote.version ?? CURRENT_DB_VERSION, CURRENT_DB_VERSION),
    settings: mergedSettings,
    products: productsRes.items,
    recipes: recipesRes.items,
    entries: entriesRes.items,
    weights: weightsRes.items,
    shoppingCheckedKeys: mergedShoppingChecked,
    customShoppingItems: customShopRes.items,
    shoppingTemplates: templatesRes.items,
    fridgeItems: fridgeRes.items,
    pantryItems: pantryRes.items,
    dailyTargets: mergedDailyTargets,
    deletedIds: mergedDeleted,
    lastModifiedAt: Math.max(localMod, remoteMod, Date.now())
  };

  return { merged, localChanged, remoteNeedsPush };
}
