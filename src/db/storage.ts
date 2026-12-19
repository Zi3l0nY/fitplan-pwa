import { get, set } from 'idb-keyval';
import {
  createInitialDatabase,
  CURRENT_DB_VERSION,
  SEED_PRODUCTS,
  SEED_RECIPES
} from '../data/seed';
import { AppDatabase, Product, Recipe } from '../types';

const DB_KEY = 'fitplan_pwa_db_v1';
const FALLBACK_LS_KEY = 'fitplan_pwa_db_fallback_v1';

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

/**
 * Automatically injects newly added SEED_PRODUCTS and SEED_RECIPES from code updates
 * without overwriting user-edited recipes, daily meal entries, or weight logs.
 */
function upgradeAndSyncSeedCatalog(db: AppDatabase): { db: AppDatabase; changed: boolean } {
  let changed = false;
  const prodIds = new Set(db.products.map((p) => p.id));
  const nextProducts = [...db.products];
  for (const sp of SEED_PRODUCTS) {
    if (!prodIds.has(sp.id)) {
      nextProducts.push(sp);
      changed = true;
    }
  }

  const recIds = new Set(db.recipes.map((r) => r.id));
  const nextRecipes = [...db.recipes];
  for (const sr of SEED_RECIPES) {
    if (!recIds.has(sr.id)) {
      nextRecipes.push(sr);
      changed = true;
    }
  }

  let nextSettings = db.settings;
  if (!Array.isArray(db.settings.surpriseDaysOfWeek)) {
    nextSettings = {
      ...db.settings,
      surpriseDaysOfWeek: [3, 6]
    };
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
      recipes: nextRecipes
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
      recipes: Array.from(existingRecipes.values())
    },
    addedRecipes,
    addedProducts
  };
}
