import { Product, Recipe, RecipeGroup, RecipeIngredient, ShopCategory } from '../types';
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

  const callModel = async (modelId: string) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelId
    )}:generateContent`;
    return await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cleanKey
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: JSON.stringify(userPayload) }] }],
        generationConfig: {
          temperature: 0.35,
          responseMimeType: 'application/json'
        }
      })
    });
  };

  const primaryModel = model.trim() || 'gemini-flash-latest';
  let res = await callModel(primaryModel);
  if (res.status === 404 && primaryModel !== 'gemini-flash-latest') {
    res = await callModel('gemini-flash-latest');
  }

  if (!res.ok) {
    if (res.status === 400 || res.status === 403) {
      throw new Error('Nieprawidłowy klucz Gemini API lub brak dostępu do modelu. Sprawdź Ustawienia.');
    }
    if (res.status === 429) {
      throw new Error('Przekroczono chwilowy limit zapytań Gemini (429). Spróbuj za chwilę.');
    }
    throw new Error(`Błąd Gemini API (HTTP ${res.status}).`);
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
