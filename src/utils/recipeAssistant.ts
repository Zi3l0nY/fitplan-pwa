import {
  AiMealBreakdownItem,
  FridgeItem,
  Macros,
  PantryItem,
  Product,
  Recipe,
  RecipeGroup,
  RecipeIngredient,
  ShopCategory
} from '../types';
import { calcRecipeMacros, makeId, round2 } from './nutrition';

export interface AiRecipeProposal {
  engine: 'offline' | 'gemini';
  action: 'update_recipe' | 'create_recipe';
  summary: string;
  changes: string[];
  beforeRecipe?: Recipe;
  afterRecipe: Recipe;
  newProducts: Product[];
}

function normalizePl(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/[^a-z0-9\s.,%-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stemPl(word: string): string {
  const w = normalizePl(word);
  if (w.length <= 3) return w;
  return w.replace(/(ami|ach|owi|ego|emu|ych|imi|iem|ów|ow|em|om|ie|iu|ej|a|e|i|o|u|y)$/, '');
}

function scoreNameMatch(query: string, candidateName: string): number {
  const q = normalizePl(query);
  const c = normalizePl(candidateName);
  if (!q || !c) return 0;
  if (c === q) return 100;
  if (c.includes(q)) return 85 + Math.min(10, q.length);

  const qTokens = q.split(' ').filter((t) => t.length >= 2);
  const cTokens = c.split(' ').filter((t) => t.length >= 2);
  if (qTokens.length === 0 || cTokens.length === 0) return 0;

  let matched = 0;
  for (const qt of qTokens) {
    const qStem = stemPl(qt);
    const hit = cTokens.some((ct) => {
      const cStem = stemPl(ct);
      return (
        ct === qt ||
        ct.startsWith(qStem) ||
        qt.startsWith(cStem) ||
        (qStem.length >= 3 && cStem.length >= 3 && (ct.includes(qStem) || qt.includes(cStem)))
      );
    });
    if (hit) matched++;
  }

  if (matched === 0) return 0;
  const ratio = matched / qTokens.length;
  // Slightly prefer shorter exact-ish product names when ratio is equal
  return Math.round(ratio * 75) + Math.max(0, 10 - cTokens.length);
}

function findBestProduct(
  query: string,
  products: Product[],
  restrictToIds?: Set<string>
): Product | null {
  const pool = restrictToIds
    ? products.filter((p) => restrictToIds.has(p.id))
    : products;
  let best: Product | null = null;
  let bestScore = 0;
  for (const p of pool) {
    const score = scoreNameMatch(query, p.name);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return bestScore >= 40 ? best : null;
}

export function detectRecipeInPrompt(prompt: string, recipes: Recipe[]): Recipe | null {
  const codeMatch = prompt.match(/\b([SOKPNDsokpnd]\d{2})\b/);
  if (codeMatch) {
    const code = codeMatch[1].toUpperCase();
    const byCode = recipes.find((r) => r.code.toUpperCase() === code);
    if (byCode) return byCode;
  }

  const norm = normalizePl(prompt);
  let best: Recipe | null = null;
  let bestScore = 0;
  for (const r of recipes) {
    const score = scoreNameMatch(r.name, norm);
    if (score > bestScore) {
      bestScore = score;
      best = r;
    }
  }
  return bestScore >= 65 ? best : null;
}

/**
 * 100% offline Polish natural-language command engine for modifying recipes.
 * Handles swaps, adding/removing ingredients, gram adjustments, kcal & protein scaling,
 * prep time, and renaming — zero network, zero model download, instant execution.
 */
export function runOfflineRecipeAssistant(
  prompt: string,
  targetRecipe: Recipe | null,
  products: Product[],
  recipes: Recipe[]
): { proposal?: AiRecipeProposal; error?: string; canQueueForGemini?: boolean } {
  const trimmed = prompt.trim();
  if (!trimmed) {
    return { error: 'Wpisz polecenie, np. „zamień kurczaka na indyka i zmniejsz ryż do 50 g”.' };
  }

  const recipe = targetRecipe ?? detectRecipeInPrompt(trimmed, recipes);
  if (!recipe) {
    return {
      error:
        'Wybierz przepis z listy powyżej lub podaj jego kod (np. O03, S01) — w trybie offline modyfikuję konkretny przepis.',
      canQueueForGemini: true
    };
  }

  const productsMap = new Map(products.map((p) => [p.id, p]));
  let working: Recipe = {
    ...recipe,
    ingredients: recipe.ingredients.map((i) => ({ ...i })),
    steps: [...recipe.steps]
  };
  const changes: string[] = [];

  // Split compound Polish commands by ";", ",", " i ", " oraz "
  const rawClauses = trimmed
    .split(/\s*(?:;|,|\boraz\b|\bi\b)\s*/i)
    .map((c) => c.trim())
    .filter(Boolean);

  for (const clause of rawClauses) {
    const norm = normalizePl(clause);
    const currentIngIds = new Set(working.ingredients.map((i) => i.productId));

    // 1) Swap ingredient: "zamień X na Y" / "podmień X na Y" / "zamiast X daj Y"
    const swapMatch =
      norm.match(/(?:zamien|podmien|zmien)\s+(.+?)\s+na\s+(.+)/) ||
      norm.match(/zamiast\s+(.+?)\s+(?:daj|uzyj|wrzuc|dodaj)\s+(.+)/);
    if (swapMatch) {
      const fromQuery = swapMatch[1].replace(/\b(w|przepisie|[sokpnd]\d{2})\b/g, '').trim();
      const toQuery = swapMatch[2].trim();
      const fromProd = findBestProduct(fromQuery, products, currentIngIds);
      const toProd = findBestProduct(toQuery, products);
      if (fromProd && toProd) {
        if (fromProd.id !== toProd.id) {
          working.ingredients = working.ingredients.map((ing) =>
            ing.productId === fromProd.id
              ? { productId: toProd.id, grams: ing.grams, unitLabel: undefined }
              : ing
          );
          changes.push(`Zamieniono „${fromProd.name}” → „${toProd.name}”`);
          continue;
        }
      }
    }

    // 2) Scale total calories: "skaluj do 550 kcal" / "zrób 600 kcal" / "ustaw 500 kcal"
    const kcalMatch = norm.match(
      /(?:skaluj|zrob|ustaw|dopasuj|zmniejsz|zwieksz|dostosuj)?\s*(?:do|na)?\s*(\d{3,4})\s*kcal/
    );
    if (kcalMatch) {
      const targetKcal = Math.max(150, Math.min(2500, Number(kcalMatch[1])));
      const currentMacros = calcRecipeMacros(working, productsMap);
      if (currentMacros.kcal > 0) {
        const factor = targetKcal / currentMacros.kcal;
        working.ingredients = working.ingredients.map((ing) => ({
          ...ing,
          grams: Math.max(5, Math.round((ing.grams * factor) / 5) * 5),
          unitLabel: undefined
        }));
        changes.push(`Przeskalowano proporcjonalnie porcję do ~${targetKcal} kcal`);
        continue;
      }
    }

    // 3) Scale protein: "podbij białko do 45g" / "zwiększ białko do 50 g" / "białko 45g"
    const proteinMatch = norm.match(
      /(?:podbij|zwieksz|ustaw|zmniejsz|dostosuj)?\s*bialk[oa]\s*(?:do|na)?\s*(\d{2,3})\s*g?/
    );
    if (proteinMatch) {
      const targetProt = Math.max(10, Math.min(120, Number(proteinMatch[1])));
      const currentMacros = calcRecipeMacros(working, productsMap);
      const diffProt = targetProt - currentMacros.protein;
      if (Math.abs(diffProt) >= 1 && working.ingredients.length > 0) {
        // Find ingredient with highest protein per 100g
        let bestIdx = -1;
        let bestProtPer100 = 0;
        working.ingredients.forEach((ing, idx) => {
          const p = productsMap.get(ing.productId);
          if (p && p.proteinPer100g > bestProtPer100) {
            bestProtPer100 = p.proteinPer100g;
            bestIdx = idx;
          }
        });
        if (bestIdx >= 0 && bestProtPer100 >= 8) {
          const targetIng = working.ingredients[bestIdx];
          const prod = productsMap.get(targetIng.productId)!;
          const deltaGrams = (diffProt / bestProtPer100) * 100;
          const nextGrams = Math.max(20, Math.round((targetIng.grams + deltaGrams) / 5) * 5);
          working.ingredients[bestIdx] = {
            ...targetIng,
            grams: nextGrams,
            unitLabel: undefined
          };
          changes.push(
            `Dopasowano „${prod.name}” (${targetIng.grams} g → ${nextGrams} g), aby osiągnąć ~${targetProt} g białka`
          );
          continue;
        }
      }
    }

    // 4) Remove ingredient: "usuń X" / "wywal X" / "bez X"
    const removeMatch = norm.match(/^(?:usun|wywal|skasuj|bez)\s+(.+)/);
    if (removeMatch) {
      const targetProd = findBestProduct(removeMatch[1], products, currentIngIds);
      if (targetProd) {
        working.ingredients = working.ingredients.filter((i) => i.productId !== targetProd.id);
        changes.push(`Usunięto składnik „${targetProd.name}”`);
        continue;
      }
    }

    // 5) Relative gram change: "zwiększ kurczaka o 40g" / "zmniejsz ryż o 20g" / "odejmij 30g makaronu"
    const relMatch =
      norm.match(/(zwieksz|dodaj|dorzuc|zmniejsz|odejmij|ujmij)\s+(.+?)\s+o\s+(\d+)\s*g/) ||
      norm.match(/(odejmij|ujmij)\s+(\d+)\s*g\s+(.+)/);
    if (relMatch) {
      const verb = relMatch[1];
      const isReverse = verb === 'odejmij' || verb === 'ujmij';
      const gramsVal = Number(isReverse && /^\d+$/.test(relMatch[2]) ? relMatch[2] : relMatch[3]);
      const queryPart = isReverse && /^\d+$/.test(relMatch[2]) ? relMatch[3] : relMatch[2];
      const sign = verb === 'zmniejsz' || verb === 'odejmij' || verb === 'ujmij' ? -1 : 1;
      const targetProd = findBestProduct(queryPart, products, currentIngIds);
      if (targetProd && gramsVal > 0) {
        working.ingredients = working.ingredients
          .map((ing) => {
            if (ing.productId !== targetProd.id) return ing;
            const nextGrams = Math.max(0, round2(ing.grams + sign * gramsVal));
            return { ...ing, grams: nextGrams, unitLabel: undefined };
          })
          .filter((ing) => ing.grams > 0);
        changes.push(
          `${sign > 0 ? 'Zwiększono' : 'Zmniejszono'} „${targetProd.name}” o ${gramsVal} g`
        );
        continue;
      }
    }

    // 6) Absolute gram change: "zmniejsz ryż do 50g" / "ustaw kurczaka na 200g"
    const absMatch = norm.match(
      /(?:zmniejsz|zwieksz|ustaw|zmien)\s+(.+?)\s+(?:do|na)\s+(\d+)\s*g/
    );
    if (absMatch) {
      const targetProd = findBestProduct(absMatch[1], products, currentIngIds);
      const nextGrams = Number(absMatch[2]);
      if (targetProd && nextGrams > 0) {
        working.ingredients = working.ingredients.map((ing) =>
          ing.productId === targetProd.id
            ? { ...ing, grams: nextGrams, unitLabel: undefined }
            : ing
        );
        changes.push(`Ustawiono „${targetProd.name}” na ${nextGrams} g`);
        continue;
      }
    }

    // 7) Add ingredient: "dodaj 100g banana" / "dorzuć skyr 150g"
    const addMatchA = norm.match(/(?:dodaj|dorzuc|doloz)\s+(\d+)\s*g\s+(.+)/);
    const addMatchB = norm.match(/(?:dodaj|dorzuc|doloz)\s+(.+?)\s+(\d+)\s*g/);
    if (addMatchA || addMatchB) {
      const gramsVal = Number(addMatchA ? addMatchA[1] : addMatchB![2]);
      const queryPart = addMatchA ? addMatchA[2] : addMatchB![1];
      const prod = findBestProduct(queryPart, products);
      if (prod && gramsVal > 0) {
        const existingIdx = working.ingredients.findIndex((i) => i.productId === prod.id);
        if (existingIdx >= 0) {
          const prevG = working.ingredients[existingIdx].grams;
          working.ingredients[existingIdx] = {
            ...working.ingredients[existingIdx],
            grams: round2(prevG + gramsVal),
            unitLabel: undefined
          };
          changes.push(`Dodano +${gramsVal} g do „${prod.name}” (razem ${round2(prevG + gramsVal)} g)`);
        } else {
          working.ingredients.push({ productId: prod.id, grams: gramsVal });
          changes.push(`Dodano składnik „${prod.name}” (${gramsVal} g)`);
        }
        continue;
      }
    }

    // 8) Prep time: "czas 15 min" / "skróć czas do 10 min"
    const timeMatch = norm.match(/(?:czas|przygotowanie).{0,12}?(\d{1,3})\s*min/);
    if (timeMatch) {
      const mins = Math.max(1, Math.min(180, Number(timeMatch[1])));
      working.prepMinutes = mins;
      changes.push(`Zmieniono czas przygotowania na ${mins} min`);
      continue;
    }

    // 9) Rename: "zmień nazwę na ..."
    const renameMatch = clause.match(/(?:zmie[nń]\s+nazw[eę]\s+na|nazwij)\s+(.+)/i);
    if (renameMatch) {
      const nextName = renameMatch[1].trim().replace(/^["„]|["”]$/g, '');
      if (nextName.length >= 2) {
        working.name = nextName;
        changes.push(`Zmieniono nazwę na „${nextName}”`);
        continue;
      }
    }
  }

  if (changes.length === 0) {
    return {
      error:
        'Lokalny tryb offline nie rozpoznał tej prośby. Użyj trybu Gemini AI (online) lub wpisz konkretną komendę (np. „zamień kurczaka na indyka”, „zmniejsz ryż do 50 g”, „podbij białko do 45 g”).',
      canQueueForGemini: true
    };
  }

  return {
    proposal: {
      engine: 'offline',
      action: 'update_recipe',
      summary: `Wprowadzono ${changes.length} ${
        changes.length === 1 ? 'zmianę' : changes.length < 5 ? 'zmiany' : 'zmian'
      } w przepisie ${working.code} (tryb offline).`,
      changes,
      beforeRecipe: recipe,
      afterRecipe: working,
      newProducts: []
    }
  };
}

const VALID_GROUPS = new Set<RecipeGroup>([
  'jajeczne',
  'miesne',
  'makarony_ryz',
  'kanapki_tortille',
  'slodkie',
  'salatki',
  'gotowce',
  'niespodzianki',
  'inne'
]);

const VALID_SHOP_CATS = new Set<ShopCategory>([
  'dairy',
  'meat',
  'produce',
  'grains',
  'fats_spices',
  'sweets_snacks',
  'other'
]);

const TRANSIENT_GEMINI_STATUSES = new Set([429, 500, 502, 503, 504]);

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function buildGeminiCandidateModels(configuredModel: string, preferFast: boolean): string[] {
  const configured = configuredModel.trim() || 'gemini-pro-latest';
  const list = preferFast
    ? [
        'gemini-flash-lite-latest',
        'gemini-2.5-flash-lite',
        configured,
        'gemini-2.5-flash',
        'gemini-flash-latest',
        'gemini-2.0-flash-lite',
        'gemini-2.0-flash'
      ]
    : [
        configured,
        'gemini-pro-latest',
        'gemini-2.5-pro',
        'gemini-2.5-flash',
        'gemini-flash-latest',
        'gemini-2.5-flash-lite',
        'gemini-flash-lite-latest',
        'gemini-2.0-flash'
      ];
  return Array.from(new Set(list.filter(Boolean)));
}

async function callGeminiGenerateContent(params: {
  apiKey: string;
  configuredModel: string;
  preferFast?: boolean;
  systemInstruction: string;
  parts: Array<Record<string, unknown>>;
  temperature: number;
  maxOutputTokens?: number;
  thinkingBudget?: number | null;
  timeoutMs?: number;
}): Promise<Response> {
  const {
    apiKey,
    configuredModel,
    preferFast = false,
    systemInstruction,
    parts,
    temperature,
    maxOutputTokens,
    thinkingBudget = null,
    timeoutMs = 18000
  } = params;

  const cleanKey = apiKey.trim();
  const candidates = buildGeminiCandidateModels(configuredModel, preferFast);

  const attemptSingleModel = async (
    modelName: string,
    budget: number | null,
    reqTimeoutMs: number
  ): Promise<Response> => {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName
    )}:generateContent`;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), reqTimeoutMs);
    const generationConfig: Record<string, unknown> = {
      temperature,
      responseMimeType: 'application/json'
    };
    if (maxOutputTokens !== undefined) {
      generationConfig.maxOutputTokens = maxOutputTokens;
    }
    if (budget !== null) {
      generationConfig.thinkingConfig = { thinkingBudget: budget };
    }
    try {
      return await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': cleanKey
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts }],
          generationConfig
        })
      });
    } finally {
      window.clearTimeout(timer);
    }
  };

  let lastRes: Response | null = null;
  let lastError: string | null = null;
  const retryableModels: string[] = [];

  for (let idx = 0; idx < candidates.length; idx++) {
    const candidate = candidates[idx];
    try {
      let attempt = await attemptSingleModel(candidate, thinkingBudget, timeoutMs);
      // Fallback if a specific model version does not support thinkingConfig
      if (attempt.status === 400 && thinkingBudget !== null) {
        attempt = await attemptSingleModel(candidate, null, timeoutMs);
      }
      if (attempt.ok) {
        return attempt;
      }
      // Invalid API key / forbidden — stop immediately
      if (attempt.status === 401 || attempt.status === 403) {
        return attempt;
      }
      lastRes = attempt;
      if (TRANSIENT_GEMINI_STATUSES.has(attempt.status)) {
        retryableModels.push(candidate);
        if (idx < candidates.length - 1) {
          await sleepMs(350);
        }
      }
    } catch (err) {
      retryableModels.push(candidate);
      if (err instanceof DOMException && err.name === 'AbortError') {
        lastError = `Model ${candidate} nie odpowiedział w czasie (timeout).`;
      } else {
        lastError = 'Brak połączenia z Gemini API.';
      }
    }
  }

  // Second quick pass after a short backoff if all live models had transient 503/5xx/429/timeouts
  if (retryableModels.length > 0 && (!lastRes || TRANSIENT_GEMINI_STATUSES.has(lastRes.status))) {
    await sleepMs(1600);
    for (const candidate of retryableModels.slice(0, 2)) {
      try {
        let attempt = await attemptSingleModel(candidate, thinkingBudget, timeoutMs);
        if (attempt.status === 400 && thinkingBudget !== null) {
          attempt = await attemptSingleModel(candidate, null, timeoutMs);
        }
        if (attempt.ok || attempt.status === 401 || attempt.status === 403) {
          return attempt;
        }
        lastRes = attempt;
      } catch {
        // keep lastRes / lastError
      }
    }
  }

  if (!lastRes) {
    throw new Error(lastError || 'Nie udało się połączyć z Gemini API. Spróbuj ponownie.');
  }
  return lastRes;
}

async function throwGeminiHttpError(res: Response): Promise<never> {
  let apiMsg = '';
  try {
    const errJson = await res.json();
    apiMsg = errJson?.error?.message ? ` (${String(errJson.error.message).slice(0, 120)})` : '';
  } catch {
    // ignore
  }
  if (res.status === 400 || res.status === 401 || res.status === 403) {
    throw new Error(`Nieprawidłowy klucz Gemini API lub brak dostępu.${apiMsg}`);
  }
  if (res.status === 429) {
    throw new Error(`Przekroczono chwilowy limit zapytań Gemini (429). Spróbuj za chwilę.${apiMsg}`);
  }
  if (res.status === 503) {
    throw new Error(
      'Serwery Google Gemini są chwilowo przeciążone (HTTP 503). Apka sprawdziła kilka modeli zapasowych — spróbuj ponownie za kilkanaście sekund.'
    );
  }
  throw new Error(`Błąd Gemini API (HTTP ${res.status})${apiMsg}`);
}

interface GeminiRawResponse {
  summary?: string;
  changes?: string[];
  action?: 'update_recipe' | 'create_recipe';
  targetRecipeId?: string;
  newProducts?: Array<{
    id?: string;
    name?: string;
    category?: string;
    kcalPer100g?: number;
    proteinPer100g?: number;
    fatPer100g?: number;
    carbsPer100g?: number;
    defaultUnitName?: string;
    defaultUnitGrams?: number;
  }>;
  recipe?: {
    name?: string;
    code?: string;
    mealTypes?: string[];
    group?: string;
    prepMinutes?: number;
    ingredients?: Array<{
      productId?: string;
      grams?: number;
      unitLabel?: string;
    }>;
    steps?: string[];
    notes?: string;
  };
}

/**
 * Online AI mode powered by Google Gemini API (using the user's own free API key).
 * Understands arbitrary Polish instructions: recipe makeovers, air-fryer conversions,
 * macro tuning, step rewrites, or creating brand-new recipes using the user's product catalog.
 */
export async function runGeminiRecipeAssistant(
  prompt: string,
  targetRecipe: Recipe | null,
  products: Product[],
  recipes: Recipe[],
  apiKey: string,
  model: string
): Promise<AiRecipeProposal> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('Brak klucza Gemini API. Wpisz swój darmowy klucz w Ustawieniach.');
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Brak internetu. Zapisz prośbę w kolejce lub użyj trybu Offline.');
  }

  const resolvedRecipe = targetRecipe ?? detectRecipeInPrompt(prompt, recipes);

  const compactProducts = products.map((p) => ({
    id: p.id,
    name: p.name,
    kcal: p.kcalPer100g,
    p: p.proteinPer100g,
    f: p.fatPer100g,
    c: p.carbsPer100g
  }));

  const compactRecipesList = resolvedRecipe
    ? undefined
    : recipes.map((r) => ({ id: r.id, code: r.code, name: r.name, mealTypes: r.mealTypes }));

  const systemInstruction = `Jesteś asystentem dietetycznym w polskiej aplikacji FitPlan PWA.
Twoim zadaniem jest zmodyfikowanie wybranego przepisu lub utworzenie nowego przepisu na prośbę użytkownika.
ZASADY:
1. Zawsze odpowiadaj WYŁĄCZNIE poprawnym obiektem JSON (bez markdownu).
2. Korzystaj przede wszystkim z istniejących produktów z listy "products" (używając ich dokładnych "productId").
3. Jeśli użytkownik poprosi o składnik, którego nie ma w "products", dodaj go w polu "newProducts" z realistycznymi wartościami na 100g i nowym id zaczynającym się od "p_ai_".
4. Zaktualizuj również "steps" (kroki przygotowania), jeśli zmieniono składniki lub sposób obróbki (np. air fryer, patelnia, mikrofala).
5. Język odpowiedzi: naturalny polski. Gramatury zaokrąglaj praktycznie (np. co 5 g).

Wymagany schemat JSON:
{
  "summary": "Krótkie podsumowanie zmian po polsku",
  "changes": ["Zmiana 1", "Zmiana 2"],
  "action": "update_recipe" | "create_recipe",
  "targetRecipeId": "id edytowanego przepisu (jeśli update_recipe)",
  "newProducts": [
    {
      "id": "p_ai_przyklad",
      "name": "Nazwa produktu",
      "category": "dairy|meat|produce|grains|fats_spices|sweets_snacks|other",
      "kcalPer100g": 120,
      "proteinPer100g": 10,
      "fatPer100g": 3,
      "carbsPer100g": 12
    }
  ],
  "recipe": {
    "name": "Nazwa przepisu",
    "code": "np. O11 (tylko dla create_recipe)",
    "mealTypes": ["lunch"],
    "group": "jajeczne|miesne|makarony_ryz|kanapki_tortille|slodkie|salatki|gotowce|niespodzianki|inne",
    "prepMinutes": 15,
    "ingredients": [{ "productId": "p_...", "grams": 150, "unitLabel": "opcjonalnie np. 1 szt." }],
    "steps": ["Krok 1", "Krok 2"],
    "notes": "Opcjonalna wskazówka"
  }
}`;

  const userPayload = {
    userRequest: prompt,
    selectedRecipe: resolvedRecipe
      ? {
          id: resolvedRecipe.id,
          code: resolvedRecipe.code,
          name: resolvedRecipe.name,
          mealTypes: resolvedRecipe.mealTypes,
          group: resolvedRecipe.group,
          prepMinutes: resolvedRecipe.prepMinutes,
          ingredients: resolvedRecipe.ingredients,
          steps: resolvedRecipe.steps,
          notes: resolvedRecipe.notes
        }
      : null,
    availableRecipes: compactRecipesList,
    products: compactProducts
  };

  const res = await callGeminiGenerateContent({
    apiKey: cleanKey,
    configuredModel: model,
    preferFast: false,
    systemInstruction,
    parts: [{ text: JSON.stringify(userPayload) }],
    temperature: 0.35,
    timeoutMs: 35000
  });

  if (!res.ok) {
    await throwGeminiHttpError(res);
  }

  const data = await res.json();
  const rawText: string =
    data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text ?? '')
      .join('') ?? '';

  if (!rawText.trim()) {
    throw new Error('Gemini zwrócił pustą odpowiedź. Spróbuj doprecyzować polecenie.');
  }

  let parsed: GeminiRawResponse;
  try {
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    parsed = JSON.parse(cleaned) as GeminiRawResponse;
  } catch {
    throw new Error('Nie udało się odczytać odpowiedzi JSON z Gemini. Spróbuj ponownie.');
  }

  if (!parsed.recipe || !Array.isArray(parsed.recipe.ingredients)) {
    throw new Error('Odpowiedź AI nie zawiera poprawnej listy składników.');
  }

  // Validate / build new products
  const existingProductIds = new Set(products.map((p) => p.id));
  const idRemap = new Map<string, string>();
  const newProducts: Product[] = [];

  for (const np of parsed.newProducts ?? []) {
    if (!np || !np.name?.trim()) continue;
    const rawId = np.id?.trim() || makeId('p_ai');
    const safeId = existingProductIds.has(rawId) ? makeId('p_ai') : rawId;
    idRemap.set(rawId, safeId);
    existingProductIds.add(safeId);
    newProducts.push({
      id: safeId,
      name: np.name.trim(),
      category: VALID_SHOP_CATS.has(np.category as ShopCategory)
        ? (np.category as ShopCategory)
        : 'other',
      kcalPer100g: Math.max(0, round2(Number(np.kcalPer100g) || 0)),
      proteinPer100g: Math.max(0, round2(Number(np.proteinPer100g) || 0)),
      fatPer100g: Math.max(0, round2(Number(np.fatPer100g) || 0)),
      carbsPer100g: Math.max(0, round2(Number(np.carbsPer100g) || 0)),
      defaultUnitName: np.defaultUnitName?.trim() || undefined,
      defaultUnitGrams:
        np.defaultUnitGrams && Number(np.defaultUnitGrams) > 0
          ? Math.round(Number(np.defaultUnitGrams))
          : undefined,
      sourceKind: 'homemade',
      updatedAt: Date.now()
    });
  }

  const validIngredients: RecipeIngredient[] = [];
  for (const ing of parsed.recipe.ingredients) {
    if (!ing || !ing.productId) continue;
    const mappedId = idRemap.get(ing.productId) ?? ing.productId;
    if (!existingProductIds.has(mappedId)) continue;
    const grams = Math.max(1, Math.round(Number(ing.grams) || 0));
    if (grams <= 0) continue;
    validIngredients.push({
      productId: mappedId,
      grams,
      unitLabel: ing.unitLabel?.trim() || undefined
    });
  }

  if (validIngredients.length === 0) {
    throw new Error('AI nie dopasowało żadnych poprawnych składników z bazy.');
  }

  const baseRecipe =
    parsed.action === 'create_recipe'
      ? null
      : resolvedRecipe ??
        (parsed.targetRecipeId
          ? recipes.find((r) => r.id === parsed.targetRecipeId) ?? null
          : null);

  const action: 'update_recipe' | 'create_recipe' = baseRecipe ? 'update_recipe' : 'create_recipe';

  const nextCode =
    baseRecipe?.code ||
    parsed.recipe.code?.trim().toUpperCase() ||
    `AI${String(recipes.filter((r) => r.code.startsWith('AI')).length + 1).padStart(2, '0')}`;

  const nextGroup: RecipeGroup = VALID_GROUPS.has(parsed.recipe.group as RecipeGroup)
    ? (parsed.recipe.group as RecipeGroup)
    : baseRecipe?.group ?? 'inne';

  const afterRecipe: Recipe = {
    id: baseRecipe?.id ?? makeId('r_ai'),
    code: nextCode,
    name: parsed.recipe.name?.trim() || baseRecipe?.name || 'Nowy przepis AI',
    mealTypes:
      Array.isArray(parsed.recipe.mealTypes) && parsed.recipe.mealTypes.length > 0
        ? parsed.recipe.mealTypes
        : baseRecipe?.mealTypes ?? ['lunch'],
    group: nextGroup,
    prepMinutes: Math.max(
      1,
      Math.min(180, Math.round(Number(parsed.recipe.prepMinutes) || baseRecipe?.prepMinutes || 15))
    ),
    reheatMinutes: baseRecipe?.reheatMinutes,
    sourceKind: baseRecipe?.sourceKind ?? 'homemade',
    inPlanner: baseRecipe?.inPlanner ?? true,
    isSurprise: baseRecipe?.isSurprise,
    image: baseRecipe?.image,
    ingredients: validIngredients,
    steps:
      Array.isArray(parsed.recipe.steps) && parsed.recipe.steps.length > 0
        ? parsed.recipe.steps.map((s) => String(s).trim()).filter(Boolean)
        : baseRecipe?.steps ?? [],
    notes: parsed.recipe.notes !== undefined ? parsed.recipe.notes?.trim() || undefined : baseRecipe?.notes,
    defaultBatchDays: baseRecipe?.defaultBatchDays,
    updatedAt: Date.now()
  };

  return {
    engine: 'gemini',
    action,
    summary:
      parsed.summary?.trim() ||
      (action === 'create_recipe'
        ? `Utworzono nowy przepis „${afterRecipe.name}”.`
        : `Zaktualizowano przepis ${afterRecipe.code}.`),
    changes:
      Array.isArray(parsed.changes) && parsed.changes.length > 0
        ? parsed.changes.map((c) => String(c))
        : ['Zastosowano modyfikację zaproponowaną przez Gemini AI.'],
    beforeRecipe: baseRecipe ?? undefined,
    afterRecipe,
    newProducts
  };
}

export interface FridgeAiProposal {
  name: string;
  slotId: string;
  prepMinutes: number;
  summary: string;
  ingredients: RecipeIngredient[];
  steps: string[];
  notes?: string;
  macros: Macros;
}

/**
 * Generates a one-off meal recipe directly from current fridge leftovers using Gemini API.
 * Designed to be added directly to Today/Planer without cluttering the permanent recipe catalog
 * (while optionally allowing the user to save it permanently if they love it).
 */
export async function runGeminiFridgeRecipe(params: {
  fridgeItems: FridgeItem[];
  products: Product[];
  slotId: string;
  slotName: string;
  targetMealKcal: number;
  remainingDayKcal?: number;
  remainingDayProtein?: number;
  avoidNames?: string[];
  userNote?: string;
  apiKey: string;
  model: string;
}): Promise<FridgeAiProposal> {
  const {
    fridgeItems,
    products,
    slotId,
    slotName,
    targetMealKcal,
    remainingDayKcal,
    remainingDayProtein,
    avoidNames,
    userNote,
    apiKey,
    model
  } = params;
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('Brak klucza Gemini API. Dodaj bezpłatny klucz w Ustawieniach (Asystent AI).');
  }
  if (fridgeItems.length === 0) {
    throw new Error('Lodówka jest pusta — dodaj najpierw produkty, które masz w domu.');
  }

  const productsMap = new Map(products.map((p) => [p.id, p]));
  const fridgeCatalog = fridgeItems
    .map((f) => {
      const p = productsMap.get(f.productId);
      if (!p) return null;
      return {
        productId: p.id,
        name: p.name,
        availableGrams: Math.round(f.grams),
        kcalPer100g: p.kcalPer100g,
        proteinPer100g: p.proteinPer100g,
        fatPer100g: p.fatPer100g,
        carbsPer100g: p.carbsPer100g
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  if (fridgeCatalog.length === 0) {
    throw new Error('Nie znaleziono produktów z lodówki w bazie.');
  }

  // Also include basic pantry fats/spices so AI can add e.g. 5g oil or ketchup if helpful
  const pantryCatalog = products
    .filter((p) => p.category === 'fats_spices')
    .slice(0, 12)
    .map((p) => ({
      productId: p.id,
      name: p.name,
      kcalPer100g: p.kcalPer100g,
      p: p.proteinPer100g,
      f: p.fatPer100g,
      c: p.carbsPer100g
    }));

  const safeTargetKcal = Math.max(150, Math.min(1100, Math.round(targetMealKcal)));
  const proteinHint =
    remainingDayProtein !== undefined && remainingDayProtein > 10
      ? ` Użytkownikowi brakuje dziś jeszcze ok. ${Math.round(remainingDayProtein)} g białka — postaraj się dobrze domknąć białko.`
      : '';
  const strictCapNote =
    remainingDayKcal !== undefined && remainingDayKcal <= safeTargetKcal + 80
      ? `WAŻNE: użytkownikowi zostało dziś tylko ok. ${Math.max(150, Math.round(remainingDayKcal))} kcal — NIE przekraczaj tej kwoty (dostosuj mniejsze gramatury składników).${proteinHint}`
      : `Celuj w około ${safeTargetKcal} kcal (posiłek: ${slotName}) i solidną porcję białka.${proteinHint}`;
  const avoidList = (avoidNames ?? []).map((n) => n.trim()).filter(Boolean);
  const avoidNote =
    avoidList.length > 0
      ? `\n6. NIE powtarzaj żadnego z poprzednich pomysłów ani bardzo podobnego dania: ${avoidList.join('; ')}. Zaproponuj inną technikę, formę albo zestawienie składników.`
      : '';

  const systemInstruction = `Jesteś praktycznym kucharzem-dietetykiem w polskiej aplikacji FitPlan.
Twoim zadaniem jest ułożyć JEDNO proste, smaczne, realistyczne danie (pod air fryer, patelnię, mikrofalę lub na zimno) WYŁĄCZNIE z produktów dostępnych w lodówce użytkownika (plus ewentualnie drobne dodatki typu olej/masło/ketchup ze spiżarni).
Zasady:
1. Zwróć WYŁĄCZNIE poprawny JSON bez markdown.
2. Używaj wyłącznie productId z listy "lodówka" lub "spiżarnia".
3. Dla produktów z lodówki NIE przekraczaj availableGrams — staraj się dobrze wykorzystać dostępne resztki.
4. ${strictCapNote}
5. Kroki przygotowania (3-5 krótkich, konkretnych kroków po polsku z gramaturami i czasem/temperaturą).${avoidNote}

Schemat JSON:
{
  "name": "Krótka apetyczna nazwa dania po polsku",
  "summary": "1 zdanie dlaczego to danie dobrze wykorzystuje lodówkę",
  "prepMinutes": 15,
  "ingredients": [{ "productId": "...", "grams": 150, "unitLabel": "np. 1 porcja" }],
  "steps": ["Krok 1...", "Krok 2..."],
  "notes": "Opcjonalna krótka wskazówka"
}`;

  const userPayload = {
    posilek: slotName,
    celKcalPosilku: safeTargetKcal,
    pozostaloDzisKcal: remainingDayKcal !== undefined ? Math.round(remainingDayKcal) : undefined,
    pozostaloDzisBialkoG:
      remainingDayProtein !== undefined ? Math.round(remainingDayProtein) : undefined,
    niePowtarzaj: avoidList.length > 0 ? avoidList : undefined,
    uwagaUzytkownika: userNote?.trim() || 'Brak dodatkowych uwag — ma być szybko i smacznie.',
    lodowka: fridgeCatalog,
    spizarniaOpcjonalna: pantryCatalog
  };

  const res = await callGeminiGenerateContent({
    apiKey: cleanKey,
    configuredModel: model,
    preferFast: true,
    systemInstruction,
    parts: [{ text: JSON.stringify(userPayload) }],
    temperature: avoidList.length > 0 ? 0.72 : 0.48,
    maxOutputTokens: 700,
    thinkingBudget: 0,
    timeoutMs: 14000
  });

  if (!res.ok) {
    await throwGeminiHttpError(res);
  }

  const data = await res.json();
  const rawText: string =
    data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text ?? '')
      .join('') ?? '';

  if (!rawText.trim()) {
    throw new Error('Gemini zwrócił pustą odpowiedź. Spróbuj ponownie.');
  }

  let parsed: {
    name?: string;
    summary?: string;
    prepMinutes?: number;
    ingredients?: Array<{ productId?: string; grams?: number; unitLabel?: string }>;
    steps?: string[];
    notes?: string;
  };
  try {
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error('Nie udało się odczytać odpowiedzi JSON z Gemini.');
  }

  const fridgeLimitMap = new Map(fridgeItems.map((f) => [f.productId, f.grams]));
  const validIngredients: RecipeIngredient[] = [];
  for (const ing of parsed.ingredients ?? []) {
    if (!ing?.productId || !productsMap.has(ing.productId)) continue;
    let grams = Math.max(1, Math.round(Number(ing.grams) || 0));
    const fridgeLimit = fridgeLimitMap.get(ing.productId);
    if (fridgeLimit !== undefined && grams > fridgeLimit) {
      grams = Math.max(1, Math.round(fridgeLimit));
    }
    validIngredients.push({
      productId: ing.productId,
      grams,
      unitLabel: ing.unitLabel?.trim() || undefined
    });
  }

  if (validIngredients.length === 0) {
    throw new Error('AI nie dobrało żadnych poprawnych składników z Twojej lodówki.');
  }

  const tempRecipe: Recipe = {
    id: 'tmp_fridge_ai',
    code: 'AI',
    name: parsed.name?.trim() || 'Danie z lodówki (AI)',
    mealTypes: [slotId],
    group: 'inne',
    prepMinutes: Math.max(1, Math.min(120, Math.round(Number(parsed.prepMinutes) || 15))),
    sourceKind: 'homemade',
    inPlanner: false,
    ingredients: validIngredients,
    steps: Array.isArray(parsed.steps)
      ? parsed.steps.map((s) => String(s).trim()).filter(Boolean)
      : []
  };

  const macros = calcRecipeMacros(tempRecipe, productsMap);

  return {
    name: tempRecipe.name,
    slotId,
    prepMinutes: tempRecipe.prepMinutes,
    summary:
      parsed.summary?.trim() ||
      'Jednorazowe danie ułożone z produktów dostępnych w Twojej lodówce.',
    ingredients: validIngredients,
    steps: tempRecipe.steps,
    notes: parsed.notes?.trim() || undefined,
    macros
  };
}

export interface PantryAiProposal {
  name: string;
  slotId: string;
  prepMinutes: number;
  summary: string;
  breakdown: AiMealBreakdownItem[];
  steps: string[];
  notes?: string;
  macros: Macros;
}

/**
 * Generates a practical one-off Polish meal from the user's 🟢 in-stock pantry items
 * (without requiring gram inventory tracking), fitting their remaining daily kcal & protein.
 */
export async function runGeminiPantryRecipe(params: {
  pantryItems: PantryItem[];
  slotId: string;
  slotName: string;
  targetMealKcal: number;
  remainingDayKcal?: number;
  remainingDayProtein?: number;
  avoidNames?: string[];
  userNote?: string;
  apiKey: string;
  model: string;
}): Promise<PantryAiProposal> {
  const {
    pantryItems,
    slotId,
    slotName,
    targetMealKcal,
    remainingDayKcal,
    remainingDayProtein,
    avoidNames,
    userNote,
    apiKey,
    model
  } = params;

  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('Brak klucza Gemini API. Dodaj bezpłatny klucz w Ustawieniach (Asystent AI).');
  }

  const availableNames = pantryItems
    .filter((p) => p.inStock && p.name.trim())
    .map((p) => p.name.trim());

  if (availableNames.length === 0) {
    throw new Error('Brak dostępnych (zielonych) produktów na liście — zaznacz najpierw, co masz w domu.');
  }

  const safeTargetKcal = Math.max(150, Math.min(1100, Math.round(targetMealKcal)));
  const proteinHint =
    remainingDayProtein !== undefined && remainingDayProtein > 10
      ? ` Użytkownikowi brakuje dziś jeszcze ok. ${Math.round(remainingDayProtein)} g białka — postaraj się dobrze domknąć białko.`
      : '';
  const strictCapNote =
    remainingDayKcal !== undefined && remainingDayKcal <= safeTargetKcal + 80
      ? `WAŻNE: użytkownikowi zostało dziś tylko ok. ${Math.max(150, Math.round(remainingDayKcal))} kcal — NIE przekraczaj tej kwoty (dostosuj mniejsze gramatury składników).${proteinHint}`
      : `Celuj w około ${safeTargetKcal} kcal (posiłek: ${slotName}) i solidną porcję białka.${proteinHint}`;
  const avoidList = (avoidNames ?? []).map((n) => n.trim()).filter(Boolean);
  const avoidNote =
    avoidList.length > 0
      ? `\n6. NIE powtarzaj żadnego z poprzednich pomysłów ani bardzo podobnego dania: ${avoidList.join('; ')}. Zaproponuj inną technikę, formę albo zestawienie składników.`
      : '';

  const systemInstruction = `Jesteś praktycznym kucharzem-dietetykiem w polskiej aplikacji FitPlan.
Twoim zadaniem jest ułożyć JEDNO proste, smaczne, realistyczne danie (pod air fryer, patelnię, mikrofalę lub na zimno) WYŁĄCZNIE z produktów z listy "mamWDomu" (plus ewentualnie podstawowe przyprawy, sól, pieprz, woda lub łyżeczka oleju).
Zasady:
1. Zwróć WYŁĄCZNIE poprawny JSON bez markdown.
2. Bazuj wyłącznie na produktach z "mamWDomu" — nie wymyślaj głównych składników, których tam nie ma.
3. Sam dobierz realistyczne gramatury (w gramach) oraz policz dokładne kcal i makro (białko, tłuszcze, węgle) każdego składnika jak dla polskich produktów (Biedronka/Lidl).
4. ${strictCapNote}
5. Kroki przygotowania: 3-5 krótkich, konkretnych kroków po polsku z gramaturami i czasem/temperaturą.${avoidNote}

Schemat JSON:
{
  "name": "Krótka apetyczna nazwa dania po polsku",
  "summary": "1 zdanie dlaczego to danie dobrze pasuje do celu na dziś",
  "prepMinutes": 15,
  "breakdown": [
    { "name": "Pierś z kurczaka", "grams": 180, "kcal": 198, "protein": 41, "fat": 3, "carbs": 0 }
  ],
  "steps": ["Krok 1...", "Krok 2..."],
  "notes": "Opcjonalna krótka wskazówka"
}`;

  const userPayload = {
    posilek: slotName,
    celKcalPosilku: safeTargetKcal,
    pozostaloDzisKcal: remainingDayKcal !== undefined ? Math.round(remainingDayKcal) : undefined,
    pozostaloDzisBialkoG:
      remainingDayProtein !== undefined ? Math.round(remainingDayProtein) : undefined,
    niePowtarzaj: avoidList.length > 0 ? avoidList : undefined,
    uwagaUzytkownika: userNote?.trim() || 'Brak dodatkowych uwag — ma być szybko i smacznie.',
    mamWDomu: availableNames
  };

  const res = await callGeminiGenerateContent({
    apiKey: cleanKey,
    configuredModel: model,
    preferFast: true,
    systemInstruction,
    parts: [{ text: JSON.stringify(userPayload) }],
    temperature: avoidList.length > 0 ? 0.72 : 0.48,
    maxOutputTokens: 900,
    thinkingBudget: 0,
    timeoutMs: 14000
  });

  if (!res.ok) {
    await throwGeminiHttpError(res);
  }

  const data = await res.json();
  const rawText: string =
    data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text ?? '')
      .join('') ?? '';

  if (!rawText.trim()) {
    throw new Error('Gemini zwrócił pustą odpowiedź. Spróbuj ponownie.');
  }

  let parsed: {
    name?: string;
    summary?: string;
    prepMinutes?: number;
    breakdown?: Array<{
      name?: string;
      grams?: number;
      kcal?: number;
      protein?: number;
      fat?: number;
      carbs?: number;
    }>;
    steps?: string[];
    notes?: string;
  };
  try {
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error('Nie udało się odczytać odpowiedzi JSON z Gemini.');
  }

  const breakdown: AiMealBreakdownItem[] = [];
  for (const it of parsed.breakdown ?? []) {
    const name = String(it?.name ?? '').trim();
    if (!name) continue;
    breakdown.push({
      name,
      grams: Math.max(1, Math.round(Number(it?.grams) || 50)),
      kcal: Math.max(0, Math.round(Number(it?.kcal) || 0)),
      protein: Math.max(0, round2(Number(it?.protein) || 0)),
      fat: Math.max(0, round2(Number(it?.fat) || 0)),
      carbs: Math.max(0, round2(Number(it?.carbs) || 0))
    });
  }

  if (breakdown.length === 0) {
    throw new Error('AI nie dobrało żadnych składników z Twojej listy.');
  }

  const macros: Macros = {
    kcal: Math.round(breakdown.reduce((s, i) => s + i.kcal, 0)),
    protein: round2(breakdown.reduce((s, i) => s + i.protein, 0)),
    fat: round2(breakdown.reduce((s, i) => s + i.fat, 0)),
    carbs: round2(breakdown.reduce((s, i) => s + i.carbs, 0))
  };

  return {
    name: parsed.name?.trim() || 'Danie ze spiżarni (AI)',
    slotId,
    prepMinutes: Math.max(1, Math.min(120, Math.round(Number(parsed.prepMinutes) || 15))),
    summary:
      parsed.summary?.trim() ||
      'Szybkie danie ułożone z produktów, które masz obecnie w domu.',
    breakdown,
    steps: Array.isArray(parsed.steps)
      ? parsed.steps.map((s) => String(s).trim()).filter(Boolean)
      : [],
    notes: parsed.notes?.trim() || undefined,
    macros
  };
}

/**
 * Quickly estimates kcal/macros per 100 g and shop category for a custom grocery product
 * typed by the user in the Fridge view (e.g. "frytki mrożone", "kabanosy", "pierogi z mięsem").
 */
export async function estimateProductMacrosWithGemini(params: {
  name: string;
  apiKey: string;
  model: string;
}): Promise<Omit<Product, 'id' | 'updatedAt'>> {
  const { name, apiKey, model } = params;
  const cleanKey = apiKey.trim();
  const cleanName = name.trim();
  if (!cleanKey) {
    return {
      name: cleanName,
      category: 'other',
      kcalPer100g: 0,
      proteinPer100g: 0,
      fatPer100g: 0,
      carbsPer100g: 0,
      sourceKind: 'ready',
      incompleteMacros: true
    };
  }

  const systemInstruction = `Jesteś dietetykiem w polskiej aplikacji FitPlan.
Dla podanej nazwy produktu spożywczego zwróć typowe wartości odżywcze na 100 g (jak na etykietach w polskich sklepach typu Biedronka/Lidl) oraz kategorię.
Zwróć WYŁĄCZNIE poprawny JSON:
{
  "category": "meat" | "dairy" | "produce" | "grains" | "fats_spices" | "sweets_snacks" | "other",
  "kcalPer100g": 150,
  "proteinPer100g": 3.5,
  "fatPer100g": 5.0,
  "carbsPer100g": 23.0,
  "packGrams": 750,
  "packName": "paczka 750 g"
}
Pola packGrams i packName są opcjonalne (pomiń, jeśli produkt kupuje się na wagę).`;

  try {
    const res = await callGeminiGenerateContent({
      apiKey: cleanKey,
      configuredModel: model,
      preferFast: true,
      systemInstruction,
      parts: [{ text: `Produkt: ${cleanName}` }],
      temperature: 0.15,
      maxOutputTokens: 250,
      thinkingBudget: 0,
      timeoutMs: 9000
    });
    if (!res.ok) throw new Error('Gemini unavailable');
    const data = await res.json();
    const rawText: string =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text ?? '')
        .join('') ?? '';
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    const parsed = JSON.parse(cleaned) as {
      category?: string;
      kcalPer100g?: number;
      proteinPer100g?: number;
      fatPer100g?: number;
      carbsPer100g?: number;
      packGrams?: number;
      packName?: string;
    };

    const cat: ShopCategory = VALID_SHOP_CATS.has(parsed.category as ShopCategory)
      ? (parsed.category as ShopCategory)
      : 'other';

    return {
      name: cleanName.charAt(0).toUpperCase() + cleanName.slice(1),
      category: cat,
      kcalPer100g: Math.max(0, round2(Number(parsed.kcalPer100g) || 0)),
      proteinPer100g: Math.max(0, round2(Number(parsed.proteinPer100g) || 0)),
      fatPer100g: Math.max(0, round2(Number(parsed.fatPer100g) || 0)),
      carbsPer100g: Math.max(0, round2(Number(parsed.carbsPer100g) || 0)),
      packGrams:
        parsed.packGrams && Number(parsed.packGrams) > 0
          ? Math.round(Number(parsed.packGrams))
          : undefined,
      packName: parsed.packName?.trim() || undefined,
      sourceKind: 'ready',
      incompleteMacros: !(Number(parsed.kcalPer100g) > 0)
    };
  } catch {
    return {
      name: cleanName.charAt(0).toUpperCase() + cleanName.slice(1),
      category: 'other',
      kcalPer100g: 0,
      proteinPer100g: 0,
      fatPer100g: 0,
      carbsPer100g: 0,
      sourceKind: 'ready',
      incompleteMacros: true
    };
  }
}

export interface AiMealEstimate {
  title: string;
  source: 'photo' | 'label' | 'text';
  confidence: 'high' | 'medium' | 'estimate';
  note: string;
  items: AiMealBreakdownItem[];
  totals: Macros;
}

export function sumAiBreakdown(items: AiMealBreakdownItem[]): Macros {
  let kcal = 0;
  let protein = 0;
  let fat = 0;
  let carbs = 0;
  for (const it of items) {
    kcal += Number(it.kcal) || 0;
    protein += Number(it.protein) || 0;
    fat += Number(it.fat) || 0;
    carbs += Number(it.carbs) || 0;
  }
  return {
    kcal: Math.round(kcal),
    protein: round2(protein),
    fat: round2(fat),
    carbs: round2(carbs)
  };
}

/**
 * Analyzes a meal from a photo (plate or nutrition label) and/or Polish text description
 * using Gemini Vision / Flash. Returns an itemized breakdown so the user can quickly
 * verify, tweak, or ask AI for a targeted correction before saving to their daily log.
 */
export async function analyzeMealWithGemini(params: {
  mode: 'photo' | 'label' | 'text';
  description?: string;
  imageBase64?: string;
  imageMimeType?: string;
  conservativeMode: boolean;
  products?: Product[];
  previousEstimate?: {
    title: string;
    items: AiMealBreakdownItem[];
    note?: string;
  };
  correctionNote?: string;
  apiKey: string;
  model: string;
}): Promise<AiMealEstimate> {
  const {
    mode,
    description,
    imageBase64,
    imageMimeType,
    conservativeMode,
    products,
    previousEstimate,
    correctionNote,
    apiKey,
    model
  } = params;
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('Brak klucza Gemini API. Dodaj go w Ustawieniach -> Asystent AI.');
  }
  const hasCorrection = Boolean(previousEstimate && correctionNote?.trim());
  if (!imageBase64 && !(description && description.trim()) && !hasCorrection) {
    throw new Error('Dodaj zdjęcie albo wpisz krótki opis posiłku.');
  }

  // Pick up to 12 most relevant products from the user's local catalog as verified macro hints
  const searchBasis = [description ?? '', correctionNote ?? ''].join(' ').trim();
  const matchedCatalogProducts =
    products && products.length > 0 && searchBasis
      ? products
          .filter((p) => !p.incompleteMacros && p.kcalPer100g > 0)
          .map((p) => ({ p, score: scoreNameMatch(searchBasis, p.name) }))
          .filter((x) => x.score >= 35)
          .sort((a, b) => b.score - a.score)
          .slice(0, 12)
          .map(({ p }) => ({
            name: p.name,
            kcalPer100g: p.kcalPer100g,
            proteinPer100g: p.proteinPer100g,
            fatPer100g: p.fatPer100g,
            carbsPer100g: p.carbsPer100g
          }))
      : [];

  const conservativeRule = conservativeMode
    ? 'TRYB BEZPIECZNY NA REDUKCJĘ (WŁĄCZONY): uwzględniaj realistyczny ukryty tłuszcz (np. 8–10 g oleju/masła lub śmietany) TYLKO w daniach smażonych, domowych obiadach, zupach/sosach ze śmietaną lub daniach z restauracji (chyba że użytkownik napisał „bez tłuszczu / na parze / air fryer”). NIGDY nie zawyżaj kalorii ani tłuszczu dla konkretnych produktów paczkowanych, chudych, „z szynki”, „High Protein”, „light/fit” ani „bez dodatku cukru”!'
    : 'TRYB STANDARDOWY: podaj najbardziej typowy, realistyczny szacunek bez zawyżania.';

  const modeHint = hasCorrection
    ? 'Użytkownik prosi o POPRAWKĘ poprzedniego wyliczenia posiłku. Zachowaj niezmienione składniki z poprzedniego wyliczenia, a precyzyjnie skoryguj tylko te pozycje, na które zwrócił uwagę użytkownik.'
    : mode === 'label'
      ? 'Użytkownik przesłał ZDJĘCIE ETYKIETY / TABELI WARTOŚCI ODŻYWCZYCH. Odczytaj dokładne wartości z etykiety i przelicz na zjedzoną porcję (jeśli w opisie podano np. „pół opakowania” lub gramaturę, użyj tego; w przeciwnym razie użyj pełnego opakowania albo 100 g i wyraźnie napisz to w polu note). Ustaw confidence na "high".'
      : mode === 'photo'
        ? 'Użytkownik przesłał ZDJĘCIE POSIŁKU (np. domowy obiad, kanapki, danie z miasta) i ewentualnie doprecyzowanie. Rozbij talerz na konkretne składniki (np. mięso/białko, ziemniaki/ryż/pieczywo, surówka, sos/tłuszcz do smażenia) z realistyczną gramaturą.'
        : 'Użytkownik podał OPIS TEKSTOWY posiłku (bez zdjęcia). Rozbij opis na konkretne składniki z typowymi polskimi porcjami (np. 1 kromka chleba ~35 g, 1 mała kromka weka/bułki paryskiej ~18–20 g, 1 jajko ~55 g, 1 łyżka oliwy ~10 g) albo dokładnymi gramaturami podanymi przez użytkownika.';

  const systemInstruction = `Jesteś precyzyjnym polskim dietetykiem-kalkulatorem kalorii w aplikacji FitPlan, ze świetną znajomością etykiet produktów z polskich sklepów (Biedronka, Lidl, Dino, Żabka, Auchan).
${modeHint}
${conservativeRule}

KRYTYCZNE ZASADY DOKŁADNOŚCI DLA POLSKICH PRODUKTÓW:
1. NIGDY nie podmieniaj nazwanego chudego / wysokobiałkowego / bezcukrowego produktu na tłustszy lub słodzony odpowiednik generyczny!
   - Przykłady polskich etykiet (traktuj jako punkty odniesienia):
     • Kiełbasa / parówki „z szynki” lub Biedronka „Kraina Wędlin Select” (wysoka mięsność 85–95%): ok. 230–255 kcal, 17–19 g białka, 16–19 g tłuszczu / 100 g (NIE licz jak tłustej zwykłej kiełbasy 12 g białka / 25 g tłuszczu!).
     • Ser żółty „High Protein” (np. Lidl Pilos High Protein, Mlekovita/Hochland High Protein): ok. 200–225 kcal, 32–35 g białka, 6–8 g tłuszczu / 100 g.
     • Ser żółty „Light / Fit” (np. Pilos Gouda Light 15%): ok. 250–265 kcal, 28–31 g białka, 14–16 g tłuszczu / 100 g.
     • Ketchup „bez dodatku cukru” (Kotlin, Pudliszki, Roleski, Madero): ok. 42–60 kcal, 1–2 g białka, 0–0.5 g tłuszczu, 9–13 g węgli / 100 g (30 g to ok. 14–18 kcal, NIE 30 kcal jak zwykły ketchup z cukrem!).
     • Skyr naturalny (Piątnica, Pilos, Fruvita): ok. 62–66 kcal, 11–12 g białka, 0 g tłuszczu, 4 g węgli / 100 g.
2. Jeśli w wiadomości podano „referencyjneProduktyZBazy”, a składnik wyraźnie odpowiada któremuś z nich — użyj wartości makro z bazy użytkownika.
3. Zwróć WYŁĄCZNIE poprawny JSON (bez markdown i bez dodatkowego tekstu).
4. Nazwy składników i tytułu mają być krótkie, naturalne po polsku i wiernie oddawać produkt podany przez użytkownika.
5. Każdy składnik musi mieć realistyczne grams, kcal, protein, fat, carbs (zaokrąglone do 1 miejsca po przecinku; kcal jako liczba całkowita).
6. ORIENTACYJNE WAGI PORCJI (tylko jako punkt odniesienia, gdy brak zdjęcia, wagi i określenia wielkości — jeśli użytkownik podał gramaturę, markę/rozmiar opakowania, określenie typu „duża/mała/gruba/cienka” albo przesłał zdjęcie, ZAWSZE kieruj się opisem lub zdjęciem):
   - typowa paczkowana kiełbaska (np. z szynki / cienka śląska): ~75 g; duża kiełbasa (np. z grilla): ~100–120 g; parówka: ~50 g
   - plaster sera żółtego lub wędliny: ~20 g; mała kromka weka/bagietki: ~18–20 g; kromka chleba: ~35 g; kajzerka: ~55 g
   - jajko M/L: ~55 g; łyżka sosu/ketchupu: ~15 g; łyżeczka masła/oleju: ~5 g; łyżka oleju: ~10 g
7. Sprawdź spójność matematyczną: kcal każdego składnika musi być bliskie 4*protein + 9*fat + 4*carbs.
8. Pole "note" to 1 krótkie zdanie po polsku: jakie założenie przyjęto (np. wagi sztuk/kromek lub który konkretny wariant produktu przyjęto).

Schemat JSON:
{
  "title": "Krótka nazwa całego posiłku po polsku",
  "confidence": "high" | "medium" | "estimate",
  "note": "1 krótkie zdanie o przyjętych założeniach",
  "items": [
    { "name": "Nazwa składnika", "grams": 150, "kcal": 240, "protein": 31, "fat": 6, "carbs": 12 }
  ]
}`;

  const parts: Array<Record<string, unknown>> = [];
  if (imageBase64) {
    parts.push({
      inlineData: {
        mimeType: imageMimeType || 'image/jpeg',
        data: imageBase64
      }
    });
  }

  const textBlocks: string[] = [];
  if (hasCorrection && previousEstimate) {
    textBlocks.push(
      `Poprzednie wyliczenie (JSON): ${JSON.stringify({
        title: previousEstimate.title,
        note: previousEstimate.note,
        items: previousEstimate.items
      })}`
    );
    if (description?.trim()) {
      textBlocks.push(`Pierwotny opis użytkownika: ${description.trim()}`);
    }
    textBlocks.push(`POPRAWKA UŻYTKOWNIKA (zastosuj dokładnie): ${correctionNote!.trim()}`);
  } else {
    textBlocks.push(
      description?.trim()
        ? `Opis / doprecyzowanie użytkownika: ${description.trim()}`
        : mode === 'label'
          ? 'Odczytaj wartości z etykiety i policz makro.'
          : 'Rozpoznaj posiłek ze zdjęcia i policz możliwie dokładnie kalorie i makroskładniki.'
    );
  }

  if (matchedCatalogProducts.length > 0) {
    textBlocks.push(
      `referencyjneProduktyZBazy (użyj, jeśli pasują do składnika): ${JSON.stringify(
        matchedCatalogProducts
      )}`
    );
  }

  parts.push({ text: textBlocks.join('\n\n') });

  // Allow brief reasoning (thinkingBudget: 1024) so Gemini accurately recalls Polish retail labels & checks math,
  // preferring Gemini Pro first with automatic fallback across Flash / Flash-Lite models and retry on HTTP 503 overload spikes.
  const res = await callGeminiGenerateContent({
    apiKey: cleanKey,
    configuredModel: model,
    preferFast: false,
    systemInstruction,
    parts,
    temperature: 0,
    maxOutputTokens: 2500,
    thinkingBudget: 1024,
    timeoutMs: 35000
  });

  if (!res.ok) {
    await throwGeminiHttpError(res);
  }

  const data = await res.json();
  const rawParts: Array<{ text?: string; thought?: boolean }> =
    data?.candidates?.[0]?.content?.parts ?? [];
  const rawText: string = rawParts
    .filter((p) => !p.thought)
    .map((p) => p.text ?? '')
    .join('');

  if (!rawText.trim()) {
    throw new Error('Gemini zwrócił pustą odpowiedź. Spróbuj ponownie.');
  }

  let parsed: {
    title?: string;
    confidence?: string;
    note?: string;
    items?: Array<{
      name?: string;
      grams?: number;
      kcal?: number;
      protein?: number;
      fat?: number;
      carbs?: number;
    }>;
  };
  try {
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    const jsonSlice =
      firstBrace >= 0 && lastBrace > firstBrace ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned;
    parsed = JSON.parse(jsonSlice);
  } catch {
    throw new Error('Nie udało się odczytać odpowiedzi JSON z Gemini. Spróbuj ponownie.');
  }

  const validItems: AiMealBreakdownItem[] = (parsed.items ?? [])
    .filter((it) => it && typeof it.name === 'string' && it.name.trim().length > 0)
    .map((it) => ({
      name: String(it.name).trim(),
      grams: Math.max(1, Math.round(Number(it.grams) || 100)),
      kcal: Math.max(0, Math.round(Number(it.kcal) || 0)),
      protein: Math.max(0, round2(Number(it.protein) || 0)),
      fat: Math.max(0, round2(Number(it.fat) || 0)),
      carbs: Math.max(0, round2(Number(it.carbs) || 0))
    }));

  if (validItems.length === 0) {
    throw new Error('AI nie rozpoznało żadnych składników. Dopisz krótki opis i spróbuj ponownie.');
  }

  const confidence: 'high' | 'medium' | 'estimate' =
    parsed.confidence === 'high' || parsed.confidence === 'medium' || parsed.confidence === 'estimate'
      ? parsed.confidence
      : mode === 'label'
        ? 'high'
        : 'medium';

  return {
    title: parsed.title?.trim() || 'Posiłek (AI)',
    source: imageBase64 ? (mode === 'label' ? 'label' : 'photo') : 'text',
    confidence,
    note:
      parsed.note?.trim() ||
      (conservativeMode
        ? 'Oszacowano z bezpiecznym marginesem pod redukcję.'
        : 'Standardowe oszacowanie porcji.'),
    items: validItems,
    totals: sumAiBreakdown(validItems)
  };
}
