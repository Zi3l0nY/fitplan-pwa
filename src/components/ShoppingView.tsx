import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  Check,
  ChefHat,
  Copy,
  Edit3,
  Loader2,
  Minus,
  PackageCheck,
  Plus,
  Refrigerator,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Trash2
} from 'lucide-react';
import {
  CustomShoppingItem,
  FridgeItem,
  MealSlotConfig,
  PlannedMealEntry,
  Product,
  Recipe,
  ShopCategory,
  ShoppingTemplate
} from '../types';
import {
  addDaysISO,
  calcBatchPerDayMacros,
  calcEntryMacros,
  calcRecipeMacros,
  formatPlNumber,
  formatPolishLongDate,
  isRecipeBatchCookable,
  makeId,
  resolveRecipeBatchIngredients,
  round2,
  SHOP_CATEGORY_LABELS
} from '../utils/nutrition';
import {
  computeTemplateSummary,
  formatFridgeAmount,
  matchRecipesToFridge
} from '../utils/fridge';
import {
  estimateProductMacrosWithGemini,
  FridgeAiProposal,
  runGeminiFridgeRecipe
} from '../utils/recipeAssistant';
import { ShoppingTemplateModal } from './ShoppingTemplateModal';

type ShoppingSubTab = 'templates' | 'fridge' | 'legacy';

interface ShoppingViewProps {
  todayIso: string;
  entries: PlannedMealEntry[];
  recipes: Recipe[];
  products: Product[];
  recipesMap: Map<string, Recipe>;
  productsMap: Map<string, Product>;
  mealSlots: MealSlotConfig[];
  targetKcal: number;
  showLegacyPlannerShopping: boolean;
  checkedKeys: Record<string, boolean>;
  customItems: CustomShoppingItem[];
  shoppingTemplates: ShoppingTemplate[];
  fridgeItems: FridgeItem[];
  geminiApiKey: string;
  geminiModel: string;
  isOnline: boolean;
  onToggleCheckedKey: (key: string) => void;
  onResetChecked: () => void;
  onClearCheckedKeys: (keys: string[]) => void;
  onAddCustomItem: (item: CustomShoppingItem) => void;
  onToggleCustomItem: (id: string) => void;
  onDeleteCustomItem: (id: string) => void;
  onSaveTemplate: (template: ShoppingTemplate) => void;
  onRestoreStarterTemplates: () => void;
  onDeleteTemplate: (templateId: string) => void;
  onApplyTemplateToPlan: (template: ShoppingTemplate, startDate: string) => void;
  onAddItemsToFridge: (items: Array<{ productId: string; grams: number }>) => void;
  onCreateProductAndAddToFridge: (product: Product, grams: number) => void;
  onUpdateProduct: (product: Product) => void;
  onEditProduct: (product: Product) => void;
  onUpdateFridgeItemGrams: (productId: string, nextGrams: number) => void;
  onClearFridge: () => void;
  onPlanRecipeForToday: (recipe: Recipe, slotId?: string) => void;
  onOpenRecipeDetail: (recipe: Recipe, initialServings?: number) => void;
  onAddOneOffAiMeal: (proposal: FridgeAiProposal, alsoSaveToCatalog: boolean) => void;
  onOpenSettings: () => void;
}

interface AggregatedProductItem {
  key: string;
  product: Product;
  totalGrams: number;
  checked: boolean;
}

const CATEGORY_ORDER: ShopCategory[] = [
  'produce',
  'meat',
  'dairy',
  'grains',
  'fats_spices',
  'sweets_snacks',
  'other'
];

const NON_GROCERY_UNITS = new Set([
  'porcja',
  'garść',
  'garstka',
  'łyżka',
  'łyżeczka',
  'miarka',
  'szklanka'
]);

export const ShoppingView: React.FC<ShoppingViewProps> = ({
  todayIso,
  entries,
  recipes,
  products,
  recipesMap,
  productsMap,
  mealSlots,
  targetKcal,
  showLegacyPlannerShopping,
  checkedKeys,
  customItems,
  shoppingTemplates,
  fridgeItems,
  geminiApiKey,
  geminiModel,
  isOnline,
  onToggleCheckedKey,
  onResetChecked,
  onClearCheckedKeys,
  onAddCustomItem,
  onToggleCustomItem,
  onDeleteCustomItem,
  onSaveTemplate,
  onRestoreStarterTemplates,
  onDeleteTemplate,
  onApplyTemplateToPlan,
  onAddItemsToFridge,
  onCreateProductAndAddToFridge,
  onUpdateProduct,
  onEditProduct,
  onUpdateFridgeItemGrams,
  onClearFridge,
  onPlanRecipeForToday,
  onOpenRecipeDetail,
  onAddOneOffAiMeal,
  onOpenSettings
}) => {
  const [subTab, setSubTab] = useState<ShoppingSubTab>(() => {
    if (showLegacyPlannerShopping) {
      const end = addDaysISO(todayIso, 2);
      const hasUpcomingPlanned = entries.some(
        (e) => e.date >= todayIso && e.date <= end && !e.eaten
      );
      if (hasUpcomingPlanned) return 'legacy';
    }
    return 'templates';
  });
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    shoppingTemplates[0]?.id ?? ''
  );
  const [templateStartDate, setTemplateStartDate] = useState(todayIso);
  const [confirmClearFridge, setConfirmClearFridge] = useState(false);
  const [templateModalState, setTemplateModalState] = useState<{
    open: boolean;
    template?: ShoppingTemplate | null;
  }>({ open: false });
  const [toast, setToast] = useState<string | null>(null);

  // Fridge manual add state
  const [fridgeSearch, setFridgeSearch] = useState('');
  const [selectedFridgeProdId, setSelectedFridgeProdId] = useState<string>(
    products[0]?.id ?? ''
  );
  const [fridgeGramsInput, setFridgeGramsInput] = useState<string>('');
  const [creatingFridgeProduct, setCreatingFridgeProduct] = useState(false);
  const [fixingProductId, setFixingProductId] = useState<string | null>(null);

  // Fridge one-off AI state
  const [aiSlotId, setAiSlotId] = useState<string>('lunch');
  const [aiNote, setAiNote] = useState<string>('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiProposal, setAiProposal] = useState<FridgeAiProposal | null>(null);
  const [aiPreviousNames, setAiPreviousNames] = useState<string[]>([]);

  // Legacy planner shopping state
  const [rangePreset, setRangePreset] = useState<2 | 3 | 7>(3);
  const [startDate, setStartDate] = useState(todayIso);
  const [skipEaten, setSkipEaten] = useState(true);
  const [newItemName, setNewItemName] = useState('');
  const [newItemAmount, setNewItemAmount] = useState('');
  const [copied, setCopied] = useState(false);

  const effectiveSubTab: ShoppingSubTab =
    subTab === 'legacy' && !showLegacyPlannerShopping ? 'templates' : subTab;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2800);
  };

  const activeTemplate = useMemo(() => {
    if (shoppingTemplates.length === 0) return null;
    return (
      shoppingTemplates.find((t) => t.id === selectedTemplateId) ?? shoppingTemplates[0]
    );
  }, [shoppingTemplates, selectedTemplateId]);

  const templateSummary = useMemo(() => {
    if (!activeTemplate) return null;
    return computeTemplateSummary(activeTemplate, recipesMap, productsMap, targetKcal);
  }, [activeTemplate, recipesMap, productsMap, targetKcal]);

  const slotMap = useMemo(() => {
    const m = new Map<string, MealSlotConfig>();
    mealSlots.forEach((s) => m.set(s.id, s));
    return m;
  }, [mealSlots]);

  const pluralizeUnit = (amount: number, unit: string): string => {
    const u = unit.trim().toLowerCase();
    if (u.endsWith('.')) return unit;
    const forms: Record<string, [string, string, string, string]> = {
      plaster: ['plaster', 'plastry', 'plastrów', 'plastra'],
      kubeczek: ['kubeczek', 'kubeczki', 'kubeczków', 'kubeczka'],
      kubek: ['kubek', 'kubki', 'kubków', 'kubka'],
      garść: ['garść', 'garście', 'garści', 'garści'],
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
      tacka: ['tacka', 'tacki', 'tacek', 'tacki'],
      pęczek: ['pęczek', 'pęczki', 'pęczków', 'pęczka'],
      główka: ['główka', 'główki', 'główek', 'główki'],
      łyżka: ['łyżka', 'łyżki', 'łyżek', 'łyżki'],
      łyżeczka: ['łyżeczka', 'łyżeczki', 'łyżeczek', 'łyżeczki']
    };
    const entry = forms[u];
    if (!entry) return unit;
    if (!Number.isInteger(amount)) return entry[3];
    if (amount === 1) return entry[0];
    const mod10 = amount % 10;
    const mod100 = amount % 100;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return entry[1];
    return entry[2];
  };

  const formatWeight = (grams: number): string => {
    if (grams >= 1000) {
      const kg = Math.round((grams / 1000) * 10) / 10;
      return `${formatPlNumber(kg, 1)} kg`;
    }
    const rounded5 = grams >= 30 ? Math.round(grams / 5) * 5 : Math.round(grams);
    return `${formatPlNumber(rounded5, 0)} g`;
  };

  const formatQuantityHint = (prod: Product, grams: number): string => {
    const weightStr = formatWeight(grams);
    if (prod.packGrams && prod.packGrams > 0) {
      const rawPacks = grams / prod.packGrams;
      const floored = Math.floor(rawPacks);
      let wholePacks: number;
      if (floored === 0) {
        wholePacks = 1;
      } else if (floored === 1 && rawPacks <= 1.15) {
        wholePacks = 1;
      } else if (rawPacks <= floored * 1.12) {
        wholePacks = floored;
      } else {
        wholePacks = Math.ceil(rawPacks);
      }
      const label = prod.packName || `opak. ${prod.packGrams} g`;
      const packTotalGrams = wholePacks * prod.packGrams;
      const diff = Math.abs(packTotalGrams - grams);
      if (diff <= Math.max(15, prod.packGrams * 0.06)) {
        return `${wholePacks} × ${label}`;
      }
      return `${wholePacks} × ${label} (w przepisach ${weightStr})`;
    }

    const unitRaw = prod.defaultUnitName?.trim().toLowerCase() ?? '';
    const isCompoundFraction = unitRaw.includes('/') || unitRaw.startsWith('pół');
    if (
      unitRaw &&
      !isCompoundFraction &&
      !NON_GROCERY_UNITS.has(unitRaw) &&
      prod.defaultUnitGrams &&
      prod.defaultUnitGrams > 0
    ) {
      const rawUnits = grams / prod.defaultUnitGrams;
      if (unitRaw === 'główka' && rawUnits < 0.45) {
        return `ok. ${weightStr}`;
      }
      const wholeUnits = Math.max(1, Math.ceil(rawUnits - 0.12));
      const unitText = `${wholeUnits} ${pluralizeUnit(wholeUnits, prod.defaultUnitName!)}`;
      if (unitRaw === 'plaster') {
        return `${weightStr} (ok. ${unitText})`;
      }
      return `${unitText} (ok. ${weightStr})`;
    }

    return weightStr;
  };

  // --- Template actions ---
  const tplCheckKey = (templateId: string, productId: string) => `tpl:${templateId}:${productId}`;

  const handleCopyTemplateList = async () => {
    if (!activeTemplate || !templateSummary) return;
    const lines: string[] = [
      `🛒 Lista zakupów — ${activeTemplate.name} (${activeTemplate.days} dni):`
    ];
    for (const cat of CATEGORY_ORDER) {
      const catItems = templateSummary.items.filter(
        (i) => i.product.category === cat && !checkedKeys[tplCheckKey(activeTemplate.id, i.product.id)]
      );
      if (catItems.length === 0) continue;
      lines.push(`\n[${SHOP_CATEGORY_LABELS[cat]}]`);
      catItems.forEach((i) =>
        lines.push(`- ${i.product.name}: ${formatQuantityHint(i.product, i.neededGrams)}`)
      );
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleMoveTemplateToFridge = () => {
    if (!activeTemplate || !templateSummary) return;
    const checkedItems = templateSummary.items.filter(
      (i) => checkedKeys[tplCheckKey(activeTemplate.id, i.product.id)]
    );
    const toMove = checkedItems.length > 0 ? checkedItems : templateSummary.items;
    onAddItemsToFridge(
      toMove.map((i) => ({ productId: i.product.id, grams: i.purchaseGrams }))
    );
    // Clear checked marks for moved items
    if (checkedItems.length > 0) {
      onClearCheckedKeys(checkedItems.map((i) => tplCheckKey(activeTemplate.id, i.product.id)));
    }
    showToast(`Dodano ${toMove.length} produktów do lodówki!`);
  };

  const handleApplyTemplate = () => {
    if (!activeTemplate) return;
    onApplyTemplateToPlan(activeTemplate, templateStartDate);
    showToast(
      `Zaplanowano „${activeTemplate.name}” od ${formatPolishLongDate(templateStartDate)}!`
    );
  };

  // --- Fridge data & actions ---
  const sortedFridgeItems = useMemo(() => {
    return fridgeItems
      .map((f) => ({ item: f, product: productsMap.get(f.productId) }))
      .filter((x): x is { item: FridgeItem; product: Product } => Boolean(x.product && x.item.grams > 0))
      .sort((a, b) => a.product.name.localeCompare(b.product.name, 'pl'));
  }, [fridgeItems, productsMap]);

  const filteredProductsForFridge = useMemo(() => {
    const q = fridgeSearch.trim().toLowerCase();
    const list = products
      .filter((p) => !q || p.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'pl'));
    return list;
  }, [products, fridgeSearch]);

  const activeAddProduct = useMemo(() => {
    return (
      filteredProductsForFridge.find((p) => p.id === selectedFridgeProdId) ??
      filteredProductsForFridge[0] ??
      null
    );
  }, [filteredProductsForFridge, selectedFridgeProdId]);

  const handleManualAddToFridge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAddProduct) return;
    const defaultG =
      activeAddProduct.packGrams ?? activeAddProduct.defaultUnitGrams ?? 100;
    const parsed = Number(fridgeGramsInput.replace(',', '.'));
    const grams = parsed > 0 ? Math.round(parsed) : defaultG;
    onAddItemsToFridge([{ productId: activeAddProduct.id, grams }]);
    setFridgeGramsInput('');
    showToast(`Dodano ${activeAddProduct.name} (${grams} g) do lodówki.`);
  };

  const handleQuickCreateAndAddToFridge = async () => {
    const cleanName = fridgeSearch.trim();
    if (!cleanName || creatingFridgeProduct) return;
    const parsed = Number(fridgeGramsInput.replace(',', '.'));
    const grams = parsed > 0 ? Math.round(parsed) : 200;

    setCreatingFridgeProduct(true);
    try {
      const estimated =
        isOnline && geminiApiKey.trim()
          ? await estimateProductMacrosWithGemini({
              name: cleanName,
              apiKey: geminiApiKey,
              model: geminiModel
            })
          : {
              name: cleanName.charAt(0).toUpperCase() + cleanName.slice(1),
              category: 'other' as ShopCategory,
              kcalPer100g: 0,
              proteinPer100g: 0,
              fatPer100g: 0,
              carbsPer100g: 0,
              sourceKind: 'ready' as const,
              incompleteMacros: true
            };

      const newProduct: Product = {
        id: makeId('p_usr'),
        ...estimated,
        updatedAt: Date.now()
      };
      onCreateProductAndAddToFridge(newProduct, grams);
      setFridgeSearch('');
      setFridgeGramsInput('');
      setSelectedFridgeProdId(newProduct.id);
      showToast(
        newProduct.kcalPer100g > 0
          ? `Dodano „${newProduct.name}” (${grams} g · ${Math.round(newProduct.kcalPer100g)} kcal/100g)!`
          : `Dodano „${newProduct.name}” (${grams} g) do lodówki.`
      );
    } finally {
      setCreatingFridgeProduct(false);
    }
  };

  const fridgeRecipeMatches = useMemo(
    () => matchRecipesToFridge(recipes, fridgeItems, productsMap).slice(0, 8),
    [recipes, fridgeItems, productsMap]
  );

  const todayBudget = useMemo(() => {
    let plannedKcal = 0;
    for (const e of entries) {
      if (e.date !== todayIso) continue;
      plannedKcal += calcEntryMacros(e, recipesMap, productsMap).kcal;
    }
    const remainingKcal = Math.max(0, Math.round(targetKcal - plannedKcal));
    const enabledCount = Math.max(
      1,
      mealSlots.filter((s) => s.enabled && s.id !== 'sweets').length
    );
    const standardMealKcal = Math.round(targetKcal / enabledCount);
    // If remaining daily kcal is tighter than a standard meal, cap the AI meal to what's left today!
    const targetMealKcal =
      remainingKcal > 0 && remainingKcal < standardMealKcal
        ? Math.max(150, remainingKcal)
        : standardMealKcal;
    return {
      plannedKcal: Math.round(plannedKcal),
      remainingKcal,
      targetMealKcal,
      isCappedByRemaining: remainingKcal > 0 && remainingKcal < standardMealKcal
    };
  }, [entries, todayIso, recipesMap, productsMap, targetKcal, mealSlots]);

  const handleFixProductMacros = async (product: Product) => {
    if (fixingProductId || !isOnline || !geminiApiKey.trim()) return;
    setFixingProductId(product.id);
    try {
      const estimated = await estimateProductMacrosWithGemini({
        name: product.name,
        apiKey: geminiApiKey,
        model: geminiModel
      });
      if (estimated.kcalPer100g > 0) {
        onUpdateProduct({
          ...product,
          category: estimated.category,
          kcalPer100g: estimated.kcalPer100g,
          proteinPer100g: estimated.proteinPer100g,
          fatPer100g: estimated.fatPer100g,
          carbsPer100g: estimated.carbsPer100g,
          packGrams: product.packGrams ?? estimated.packGrams,
          packName: product.packName ?? estimated.packName,
          incompleteMacros: false,
          updatedAt: Date.now()
        });
        showToast(
          `Uzupełniono: ${product.name} (${Math.round(estimated.kcalPer100g)} kcal / 100 g)`
        );
      } else {
        showToast('Nie udało się pobrać makro — spróbuj ponownie.');
      }
    } finally {
      setFixingProductId(null);
    }
  };

  const handleGenerateFridgeAi = async (requestDifferent = false) => {
    if (fridgeItems.length === 0) return;
    setAiLoading(true);
    setAiError(null);
    const nextAvoid = requestDifferent
      ? Array.from(
          new Set([...aiPreviousNames, ...(aiProposal?.name ? [aiProposal.name] : [])])
        ).slice(-6)
      : [];
    if (!requestDifferent) {
      setAiPreviousNames([]);
    }
    setAiProposal(null);
    try {
      // Auto-heal any fridge product missing kcal/macros before asking Gemini to build a recipe
      let workingProducts = products;
      const missingMacroProducts = fridgeItems
        .map((f) => productsMap.get(f.productId))
        .filter(
          (p): p is Product =>
            Boolean(p && (p.incompleteMacros || p.kcalPer100g === 0) && p.category !== 'fats_spices')
        );

      if (missingMacroProducts.length > 0 && isOnline && geminiApiKey.trim()) {
        const updatedById = new Map<string, Product>();
        await Promise.all(
          missingMacroProducts.map(async (prod) => {
            const est = await estimateProductMacrosWithGemini({
              name: prod.name,
              apiKey: geminiApiKey,
              model: geminiModel
            });
            if (est.kcalPer100g > 0) {
              const healed: Product = {
                ...prod,
                category: est.category,
                kcalPer100g: est.kcalPer100g,
                proteinPer100g: est.proteinPer100g,
                fatPer100g: est.fatPer100g,
                carbsPer100g: est.carbsPer100g,
                packGrams: prod.packGrams ?? est.packGrams,
                packName: prod.packName ?? est.packName,
                incompleteMacros: false,
                updatedAt: Date.now()
              };
              updatedById.set(prod.id, healed);
              onUpdateProduct(healed);
            }
          })
        );
        if (updatedById.size > 0) {
          workingProducts = products.map((p) => updatedById.get(p.id) ?? p);
        }
      }

      const slotName = slotMap.get(aiSlotId)?.name ?? 'Obiad';
      const proposal = await runGeminiFridgeRecipe({
        fridgeItems,
        products: workingProducts,
        slotId: aiSlotId,
        slotName,
        targetMealKcal: todayBudget.targetMealKcal,
        remainingDayKcal: todayBudget.remainingKcal,
        avoidNames: nextAvoid,
        userNote: aiNote,
        apiKey: geminiApiKey,
        model: geminiModel
      });
      setAiProposal(proposal);
      setAiPreviousNames(nextAvoid);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Nie udało się wygenerować przepisu.');
    } finally {
      setAiLoading(false);
    }
  };

  // --- Legacy planner shopping list ---
  const endDate = useMemo(() => addDaysISO(startDate, rangePreset - 1), [startDate, rangePreset]);
  const aggregated = useMemo(() => {
    if (effectiveSubTab !== 'legacy') return [];
    const sums = new Map<string, number>();
    for (const entry of entries) {
      if (entry.date < startDate || entry.date > endDate) continue;
      if (skipEaten && entry.eaten) continue;
      const mult = entry.servings > 0 ? entry.servings : 1;
      if (entry.kind === 'recipe' && entry.recipeId) {
        const recipe = recipesMap.get(entry.recipeId);
        if (!recipe) continue;
        const batchDays =
          isRecipeBatchCookable(recipe) && entry.batchTotalDays && entry.batchTotalDays > 1
            ? entry.batchTotalDays
            : 1;
        const snap = entry.snapToPacks !== false;
        const resolved = resolveRecipeBatchIngredients(recipe, productsMap, mult, batchDays, snap);
        for (const ing of resolved) {
          sums.set(ing.productId, (sums.get(ing.productId) ?? 0) + ing.perDayGrams);
        }
      } else if (entry.kind === 'product' && entry.productId) {
        sums.set(entry.productId, (sums.get(entry.productId) ?? 0) + (entry.grams ?? 100) * mult);
      }
    }
    const list: AggregatedProductItem[] = [];
    sums.forEach((grams, productId) => {
      const prod = productsMap.get(productId);
      if (!prod || grams <= 0) return;
      list.push({
        key: `${productId}`,
        product: prod,
        totalGrams: round2(grams),
        checked: Boolean(checkedKeys[`${productId}`])
      });
    });
    return list.sort((a, b) => a.product.name.localeCompare(b.product.name, 'pl'));
  }, [effectiveSubTab, entries, startDate, endDate, skipEaten, recipesMap, productsMap, checkedKeys]);

  const legacyTotalCount = aggregated.length + customItems.length;
  const legacyCheckedCount =
    aggregated.filter((i) => i.checked).length + customItems.filter((i) => i.checked).length;

  const handleCopyLegacyList = async () => {
    const lines: string[] = [
      `🛒 Lista zakupów (${formatPolishLongDate(startDate)} – ${formatPolishLongDate(endDate)}):`
    ];
    for (const cat of CATEGORY_ORDER) {
      const catItems = aggregated.filter((i) => i.product.category === cat && !i.checked);
      const catCustom = customItems.filter((c) => c.category === cat && !c.checked);
      if (catItems.length === 0 && catCustom.length === 0) continue;
      lines.push(`\n[${SHOP_CATEGORY_LABELS[cat]}]`);
      catItems.forEach((i) =>
        lines.push(`- ${i.product.name}: ${formatQuantityHint(i.product, i.totalGrams)}`)
      );
      catCustom.forEach((c) =>
        lines.push(`- ${c.name}${c.amountText ? `: ${c.amountText}` : ''}`)
      );
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleAddExtra = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    onAddCustomItem({
      id: makeId('shop'),
      name: newItemName.trim(),
      amountText: newItemAmount.trim() || undefined,
      category: 'other',
      checked: false
    });
    setNewItemName('');
    setNewItemAmount('');
  };

  const activeTemplateCheckedCount = useMemo(() => {
    if (!activeTemplate || !templateSummary) return 0;
    return templateSummary.items.filter(
      (i) => checkedKeys[tplCheckKey(activeTemplate.id, i.product.id)]
    ).length;
  }, [activeTemplate, templateSummary, checkedKeys]);

  const handleMoveLegacyToFridge = () => {
    if (aggregated.length === 0) return;
    const checkedItems = aggregated.filter((i) => i.checked);
    const toMove = checkedItems.length > 0 ? checkedItems : aggregated;
    onAddItemsToFridge(
      toMove.map((i) => ({
        productId: i.product.id,
        grams:
          i.product.packGrams && i.product.packGrams > 0
            ? Math.max(1, Math.ceil(i.totalGrams / i.product.packGrams - 0.12)) * i.product.packGrams
            : Math.round(i.totalGrams)
      }))
    );
    if (checkedItems.length > 0) {
      onClearCheckedKeys(checkedItems.map((i) => i.key));
    }
    showToast(`Dodano ${toMove.length} produktów z planu do lodówki!`);
  };

  return (
    <div className="px-4 pb-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pt-1">
        <h1 className="text-[28px] font-extrabold tracking-tight text-[#16231B] leading-none">
          Zakupy
        </h1>
        {effectiveSubTab === 'templates' && activeTemplate && (
          <button
            type="button"
            onClick={handleCopyTemplateList}
            className="px-3.5 py-2 rounded-full bg-[#124B38] text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5 text-[#A8E870]" />
            {copied ? 'Skopiowano!' : 'Kopiuj listę'}
          </button>
        )}
        {effectiveSubTab === 'legacy' && (
          <div className="flex items-center gap-1.5">
            {legacyCheckedCount > 0 && (
              <button
                type="button"
                onClick={onResetChecked}
                className="px-3 py-2 rounded-full border border-[#CFCAC0] bg-white text-xs font-bold text-[#354039] flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Odznacz
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyLegacyList}
              className="px-3.5 py-2 rounded-full bg-[#124B38] text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5 text-[#A8E870]" />
              {copied ? 'Skopiowano!' : 'Kopiuj listę'}
            </button>
          </div>
        )}
      </div>

      {/* Toast notification */}
      {toast && (
        <div className="bg-[#124B38] text-white px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center justify-between shadow-md">
          <span>{toast}</span>
          <Check className="w-4 h-4 text-[#A8E870] shrink-0" />
        </div>
      )}

      {/* Segmented sub-tab switcher */}
      <div className="bg-white p-1 rounded-2xl border border-[#EAE6DC] flex items-center gap-1">
        {showLegacyPlannerShopping && (
          <button
            type="button"
            onClick={() => setSubTab('legacy')}
            className={`flex-1 py-2 px-2 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1 ${
              effectiveSubTab === 'legacy'
                ? 'bg-[#124B38] text-white shadow-sm'
                : 'text-[#525D56] hover:bg-[#F6F4EE]'
            }`}
          >
            Z Planu
          </button>
        )}
        <button
          type="button"
          onClick={() => setSubTab('templates')}
          className={`flex-1 py-2 px-2 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1 ${
            effectiveSubTab === 'templates'
              ? 'bg-[#124B38] text-white shadow-sm'
              : 'text-[#525D56] hover:bg-[#F6F4EE]'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          Szablony
        </button>
        <button
          type="button"
          onClick={() => setSubTab('fridge')}
          className={`flex-1 py-2 px-2 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1 ${
            effectiveSubTab === 'fridge'
              ? 'bg-[#124B38] text-white shadow-sm'
              : 'text-[#525D56] hover:bg-[#F6F4EE]'
          }`}
        >
          <Refrigerator className="w-3.5 h-3.5" />
          Lodówka
          {sortedFridgeItems.length > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                effectiveSubTab === 'fridge'
                  ? 'bg-[#A8E870] text-[#124B38]'
                  : 'bg-[#EBF4EE] text-[#124B38]'
              }`}
            >
              {sortedFridgeItems.length}
            </span>
          )}
        </button>
      </div>

      {/* ==================== TAB 1: TEMPLATES (3 DAYS) ==================== */}
      {effectiveSubTab === 'templates' && (
        <div className="space-y-4">
          {/* Template selector pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
            {shoppingTemplates.map((tpl) => {
              const isSelected = tpl.id === activeTemplate?.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedTemplateId(tpl.id)}
                  className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-bold border transition ${
                    isSelected
                      ? 'bg-[#124B38] text-white border-[#124B38]'
                      : 'bg-white text-[#2B352E] border-[#E2DDD2] hover:bg-[#FAF8F3]'
                  }`}
                >
                  {tpl.name}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setTemplateModalState({ open: true, template: null })}
              className="shrink-0 px-3 py-2 rounded-full text-xs font-extrabold border border-dashed border-[#175941] text-[#124B38] bg-[#EBF4EE] flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Nowy
            </button>
          </div>

          {!activeTemplate || !templateSummary ? (
            <div className="bg-white rounded-[22px] p-8 border border-[#EAE6DC] text-center space-y-3">
              <ShoppingBag className="w-8 h-8 text-[#9AA29C] mx-auto" />
              <div className="text-sm font-bold text-[#1A241E]">Brak szablonów zakupów</div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onRestoreStarterTemplates();
                    showToast('Wczytano 4 gotowe szablony 3-dniowe!');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#124B38] text-white text-xs font-extrabold"
                >
                  Wczytaj 4 gotowe szablony (3 dni)
                </button>
                <button
                  type="button"
                  onClick={() => setTemplateModalState({ open: true, template: null })}
                  className="px-4 py-2 rounded-xl border border-[#DFD9CC] bg-[#FAF8F3] text-[#16231B] text-xs font-bold"
                >
                  Utwórz własny szablon od zera
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Hero summary card */}
              <div className="bg-[#124B38] text-white rounded-[22px] p-4 shadow-[0_6px_20px_rgba(18,75,56,0.14)] space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[#A8E870] uppercase tracking-wider">
                      Zestaw na {activeTemplate.days} dni
                    </div>
                    <h2 className="text-lg font-extrabold leading-snug mt-0.5">
                      {activeTemplate.name}
                    </h2>
                    {activeTemplate.description && (
                      <p className="text-[11.5px] text-[#D2E6DC] mt-1 leading-snug">
                        {activeTemplate.description}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setTemplateModalState({ open: true, template: activeTemplate })
                    }
                    aria-label="Edytuj szablon"
                    className="shrink-0 p-2 rounded-xl bg-white/12 hover:bg-white/20 text-white"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/15 text-center">
                  <div>
                    <div className="text-[10px] text-[#C8DFD4]">Średnio / dzień</div>
                    <div className="text-sm font-extrabold">
                      {templateSummary.avgDailyMacros.kcal} kcal
                    </div>
                    <div className="text-[9.5px] text-[#A8E870] font-semibold">
                      cel: {Math.round(targetKcal)} kcal
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#C8DFD4]">Białko / dzień</div>
                    <div className="text-sm font-extrabold text-[#A8E870]">
                      {templateSummary.avgDailyMacros.protein} g
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#C8DFD4]">Zużycie paczek</div>
                    <div className="text-sm font-extrabold">
                      {templateSummary.overallUtilizationPct}%
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#D8EBE1]">
                    {templateSummary.isAutoScaled
                      ? `Porcje dopasowane do celu ${Math.round(targetKcal)} kcal`
                      : 'Porcje bazowe / ręczne (bez skalowania)'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onSaveTemplate({
                        ...activeTemplate,
                        autoScaleToTarget: !templateSummary.isAutoScaled,
                        updatedAt: Date.now()
                      })
                    }
                    className={`shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold transition ${
                      templateSummary.isAutoScaled
                        ? 'bg-[#A8E870] text-[#124B38]'
                        : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    {templateSummary.isAutoScaled ? 'Auto-kcal: WŁ' : 'Dopasuj kcal'}
                  </button>
                </div>
              </div>

              {/* Assigned dishes for 3 days */}
              <div className="bg-white rounded-[22px] p-4 border border-[#EAE6DC] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#175941] flex items-center gap-1.5">
                    <ChefHat className="w-4 h-4" /> Przypisane dania ({activeTemplate.days} dni)
                  </h3>
                </div>

                <div className="divide-y divide-[#F0ECE2]">
                  {activeTemplate.meals.map((meal, idx) => {
                    const recipe = recipesMap.get(meal.recipeId);
                    if (!recipe) return null;
                    const slotName = slotMap.get(meal.slotId)?.name ?? meal.slotId;
                    const mult =
                      templateSummary.resolvedServings[idx] &&
                      templateSummary.resolvedServings[idx] > 0
                        ? templateSummary.resolvedServings[idx]
                        : 1;
                    const days = Math.max(1, meal.days || 1);
                    const batchDays = isRecipeBatchCookable(recipe) && days > 1 ? days : 1;
                    const macros = calcBatchPerDayMacros(recipe, productsMap, mult, batchDays, true);
                    return (
                      <button
                        key={`${meal.slotId}_${meal.recipeId}_${idx}`}
                        type="button"
                        onClick={() => onOpenRecipeDetail(recipe, mult)}
                        className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#FAF8F3] -mx-1 px-1 rounded-xl transition"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-md bg-[#EBF4EE] text-[#124B38]">
                              {slotName}
                            </span>
                            <span className="text-[10px] font-bold text-[#6B746E]">
                              × {meal.days} {meal.days === 1 ? 'dzień' : 'dni'}
                            </span>
                            {Math.abs(mult - 1) > 0.01 && (
                              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-[#FAF3E0] text-[#8A5A14]">
                                porcja {formatPlNumber(mult, 2)}×
                              </span>
                            )}
                          </div>
                          <div className="text-[13px] font-bold text-[#1A241E] truncate mt-0.5">
                            {recipe.code} · {recipe.name}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="text-xs font-extrabold text-[#16231B]">
                            {Math.round(macros.kcal)} kcal
                          </div>
                          <div className="text-[10.5px] font-semibold text-[#5E6862]">
                            B {Math.round(macros.protein)}g
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-[#F0ECE2] flex items-center gap-2">
                  <input
                    type="date"
                    value={templateStartDate}
                    onChange={(e) => setTemplateStartDate(e.target.value)}
                    className="px-2.5 py-2 rounded-xl border border-[#DFD9CC] bg-[#FAF8F3] text-xs font-semibold text-[#232D26]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyTemplate}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-[#124B38] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 active:scale-[0.99] transition"
                  >
                    <CalendarPlus className="w-4 h-4 text-[#A8E870]" />
                    Zaplanuj te {activeTemplate.days} dni
                  </button>
                </div>
              </div>

              {/* Whole-pack shopping list */}
              <div className="bg-white rounded-[22px] p-4 border border-[#EAE6DC] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#175941]">
                      Lista zakupów (pełne paczki)
                    </h3>
                    <p className="text-[11px] text-[#6B746E]">
                      Zaznacz kupione i przenieś do lodówki — zjedzone posiłki same je odejmą.
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {CATEGORY_ORDER.map((cat) => {
                    const catItems = templateSummary.items.filter(
                      (i) => i.product.category === cat
                    );
                    if (catItems.length === 0) return null;
                    return (
                      <div key={cat} className="space-y-1">
                        <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#6E7872]">
                          {SHOP_CATEGORY_LABELS[cat]}
                        </div>
                        <div className="divide-y divide-[#F4F1E8]">
                          {catItems.map((item) => {
                            const ckKey = tplCheckKey(activeTemplate.id, item.product.id);
                            const isChecked = Boolean(checkedKeys[ckKey]);
                            return (
                              <button
                                key={item.product.id}
                                type="button"
                                onClick={() => onToggleCheckedKey(ckKey)}
                                className="w-full py-2 flex items-center gap-2.5 text-left"
                              >
                                <span
                                  className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition ${
                                    isChecked
                                      ? 'bg-[#175941] border-[#175941] text-white'
                                      : 'border-[#CBC5B9] bg-white'
                                  }`}
                                >
                                  {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div
                                    className={`text-[13px] font-bold leading-snug ${
                                      isChecked
                                        ? 'line-through text-[#9AA29C]'
                                        : 'text-[#1A241E]'
                                    }`}
                                  >
                                    {item.product.name}
                                  </div>
                                  <div className="text-[11px] text-[#6B746E] font-semibold">
                                    {formatQuantityHint(item.product, item.neededGrams)}
                                  </div>
                                </div>
                                {item.packCount && (
                                  <span
                                    className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                      item.utilizationPct >= 85
                                        ? 'bg-[#EBF4EE] text-[#124B38]'
                                        : 'bg-[#FFF5E6] text-[#9A5B13]'
                                    }`}
                                  >
                                    {item.utilizationPct}% paczki
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleMoveTemplateToFridge}
                  className="w-full py-2.5 rounded-xl bg-[#EBF4EE] border border-[#C6DFCF] text-[#124B38] text-xs font-extrabold flex items-center justify-center gap-1.5 active:scale-[0.99] transition"
                >
                  <PackageCheck className="w-4 h-4" />
                  {activeTemplateCheckedCount > 0
                    ? `Przenieś zaznaczone (${activeTemplateCheckedCount}) do lodówki`
                    : `Wrzuć całą listę (${templateSummary.items.length}) do lodówki`}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ==================== TAB 2: LIVE FRIDGE ==================== */}
      {effectiveSubTab === 'fridge' && (
        <div className="space-y-4">
          {/* Fridge hero banner */}
          <div className="bg-[#124B38] text-white rounded-[22px] p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Refrigerator className="w-5 h-5 text-[#A8E870]" />
                <span className="text-sm font-extrabold">
                  Stan lodówki ({sortedFridgeItems.length})
                </span>
              </div>
              {sortedFridgeItems.length > 0 &&
                (confirmClearFridge ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onClearFridge();
                        setConfirmClearFridge(false);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-rose-500 text-white text-[11px] font-extrabold"
                    >
                      Wyczyść wszystko?
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearFridge(false)}
                      className="px-2 py-1 rounded-lg bg-white/15 text-white text-[11px] font-bold"
                    >
                      Nie
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearFridge(true)}
                    className="text-[11px] font-bold text-[#D2E6DC] hover:text-white underline"
                  >
                    Wyczyść
                  </button>
                ))}
            </div>
            <p className="text-[11.5px] text-[#D2E6DC] leading-snug">
              Gdy odhaczysz posiłek jako zjedzony w <strong>Dziś</strong>, jego składniki same
              zejdą z lodówki. Niezjedzone posiłki zostawiają zapas na później.
            </p>
          </div>

          {/* Quick manual add ("what mom bought") */}
          <form
            onSubmit={handleManualAddToFridge}
            className="bg-white rounded-[22px] p-3.5 border border-[#EAE6DC] space-y-2.5"
          >
            <div className="text-xs font-extrabold text-[#16231B]">
              + Dodaj produkt do lodówki (np. z zakupów mamy)
            </div>
            <input
              type="text"
              value={fridgeSearch}
              onChange={(e) => {
                setFridgeSearch(e.target.value);
              }}
              placeholder="Szukaj produktu, np. kurczak, jajka, skyr..."
              className="w-full px-3 py-2 rounded-xl border border-[#DFD9CC] bg-[#FAF8F3] text-xs font-medium text-[#16231B]"
            />
            {fridgeSearch.trim().length > 0 && filteredProductsForFridge.length > 0 && (
              <div className="max-h-36 overflow-y-auto space-y-1 pr-0.5">
                {filteredProductsForFridge.slice(0, 12).map((p) => {
                  const isSel = activeAddProduct?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedFridgeProdId(p.id);
                        setFridgeSearch('');
                        setFridgeGramsInput(
                          String(p.packGrams ?? p.defaultUnitGrams ?? 100)
                        );
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-xl border text-xs flex items-center justify-between gap-2 transition ${
                        isSel
                          ? 'bg-[#EAF5EE] border-[#175941] text-[#124B38] font-extrabold'
                          : 'bg-[#FAF8F3] border-[#ECE8DF] text-[#16231B] font-semibold hover:bg-white'
                      }`}
                    >
                      <span className="truncate">{p.name}</span>
                      <span className="shrink-0 text-[10.5px] text-[#5E6862]">
                        {p.packName || `${p.packGrams ?? p.defaultUnitGrams ?? 100} g`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0 px-2.5 py-2 rounded-xl border border-[#DFD9CC] bg-[#FAF8F3] text-xs font-bold text-[#16231B] truncate">
                {activeAddProduct ? activeAddProduct.name : 'Wpisz nazwę produktu powyżej'}
              </div>
              <input
                type="number"
                min={1}
                step={1}
                value={fridgeGramsInput}
                onChange={(e) => setFridgeGramsInput(e.target.value)}
                placeholder={
                  activeAddProduct
                    ? `${activeAddProduct.packGrams ?? activeAddProduct.defaultUnitGrams ?? 100} g`
                    : 'g'
                }
                className="w-20 px-2.5 py-2 rounded-xl border border-[#DFD9CC] bg-[#FAF8F3] text-xs font-bold text-center"
              />
              <button
                type="submit"
                disabled={!activeAddProduct}
                className="px-3.5 py-2 rounded-xl bg-[#124B38] text-white text-xs font-extrabold shrink-0 disabled:opacity-40"
              >
                Dodaj
              </button>
            </div>
            {fridgeSearch.trim().length >= 2 && filteredProductsForFridge.length === 0 && (
              <button
                type="button"
                disabled={creatingFridgeProduct}
                onClick={handleQuickCreateAndAddToFridge}
                className="w-full py-2 px-3 rounded-xl bg-[#EBF4EE] border border-[#C6DFCF] text-[#124B38] text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                {creatingFridgeProduct ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Dobieram makro z AI i dodaję...
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    Utwórz i dodaj „{fridgeSearch.trim()}” (
                    {Number(fridgeGramsInput.replace(',', '.')) > 0
                      ? Math.round(Number(fridgeGramsInput.replace(',', '.')))
                      : 200}{' '}
                    g){isOnline && geminiApiKey.trim() ? ' · AI makro' : ''}
                  </>
                )}
              </button>
            )}
          </form>

          {/* Current fridge contents */}
          {sortedFridgeItems.length === 0 ? (
            <div className="bg-white rounded-[22px] p-6 border border-[#EAE6DC] text-center space-y-1.5">
              <Refrigerator className="w-8 h-8 text-[#9AA29C] mx-auto" />
              <div className="text-sm font-bold text-[#1A241E]">Lodówka jest pusta</div>
              <p className="text-xs text-[#6B746E]">
                Wrzuć produkty z zakładki <strong>Szablony</strong> albo dodaj ręcznie powyżej to,
                co masz w domu.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-[22px] border border-[#EAE6DC] overflow-hidden divide-y divide-[#F0ECE2]">
              {sortedFridgeItems.map(({ item, product }) => {
                const step =
                  product.defaultUnitGrams && product.defaultUnitGrams >= 20
                    ? product.defaultUnitGrams
                    : 50;
                return (
                  <div
                    key={product.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-bold text-[#1A241E] truncate">
                        {product.name}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-semibold text-[#175941]">
                          {formatFridgeAmount(product, item.grams)}
                        </span>
                        {product.kcalPer100g > 0 && (
                          <span className="text-[10px] font-semibold text-[#6B746E]">
                            · {Math.round(product.kcalPer100g)} kcal/100g
                          </span>
                        )}
                        {(product.incompleteMacros || product.kcalPer100g === 0) &&
                          product.category !== 'fats_spices' && (
                            <button
                              type="button"
                              disabled={fixingProductId === product.id || !isOnline || !geminiApiKey.trim()}
                              onClick={() => handleFixProductMacros(product)}
                              className="px-1.5 py-0.5 rounded-md bg-[#FFF5E6] border border-[#F2D3A0] text-[#9A5B13] text-[10px] font-extrabold inline-flex items-center gap-1"
                            >
                              {fixingProductId === product.id ? (
                                <Loader2 className="w-2.5 h-2.5 animate-spin" />
                              ) : (
                                <Sparkles className="w-2.5 h-2.5" />
                              )}
                              Brak kcal · Uzupełnij AI
                            </button>
                          )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditProduct(product)}
                        title="Edytuj kcal i makro produktu"
                        aria-label="Edytuj produkt"
                        className="w-7 h-7 rounded-lg bg-[#FAF8F3] border border-[#EAE6DC] text-[#525D56] flex items-center justify-center hover:text-[#124B38]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateFridgeItemGrams(product.id, Math.max(0, item.grams - step))
                        }
                        aria-label="Zmniejsz ilość"
                        className="w-7 h-7 rounded-lg bg-[#F4F1E8] text-[#2B352E] flex items-center justify-center"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateFridgeItemGrams(product.id, item.grams + step)}
                        aria-label="Zwiększ ilość"
                        className="w-7 h-7 rounded-lg bg-[#EBF4EE] text-[#124B38] flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateFridgeItemGrams(product.id, 0)}
                        aria-label="Usuń z lodówki"
                        className="p-1.5 text-[#9AA29C] hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* One-off AI fridge recipe generator */}
          <div className="bg-white rounded-[22px] p-4 border border-[#D4E7DA] space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-xs font-extrabold text-[#124B38] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#175941]" />
                  Uszyj jednorazowe danie AI z lodówki
                </h3>
                <p className="text-[11px] text-[#5E6862] mt-0.5">
                  Gemini ułoży przepis z resztek w lodówce — wrzucisz go tylko na dziś bez
                  zaśmiecania stałej bazy.
                </p>
              </div>
            </div>

            {!geminiApiKey.trim() ? (
              <div className="p-3 rounded-xl bg-[#FAF8F3] border border-[#EAE6DC] flex items-center justify-between gap-2">
                <span className="text-[11.5px] text-[#525D56]">
                  Dodaj darmowy klucz Gemini API w Ustawieniach, aby generować dania z lodówki.
                </span>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="shrink-0 px-3 py-1.5 rounded-lg bg-[#124B38] text-white text-[11px] font-bold"
                >
                  Ustawienia
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <select
                    value={aiSlotId}
                    onChange={(e) => setAiSlotId(e.target.value)}
                    className="px-2.5 py-2 rounded-xl border border-[#DFD9CC] bg-[#FAF8F3] text-xs font-bold text-[#16231B]"
                  >
                    {mealSlots.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={aiNote}
                    onChange={(e) => setAiNote(e.target.value)}
                    placeholder="Opcjonalnie: np. na ciepło, z air fryera..."
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#DFD9CC] bg-[#FAF8F3] text-xs text-[#16231B]"
                  />
                </div>

                <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#F6F4EE] border border-[#EAE6DC] text-[11px]">
                  <span className="text-[#5E6862] font-semibold">
                    Pozostało na dziś:{' '}
                    <strong className="text-[#16231B]">{todayBudget.remainingKcal} kcal</strong>
                  </span>
                  <span
                    className={`font-extrabold ${
                      todayBudget.isCappedByRemaining ? 'text-[#9A5B13]' : 'text-[#124B38]'
                    }`}
                  >
                    Cel posiłku: ~{todayBudget.targetMealKcal} kcal
                  </span>
                </div>

                <button
                  type="button"
                  disabled={aiLoading || sortedFridgeItems.length === 0 || !isOnline}
                  onClick={() => handleGenerateFridgeAi(false)}
                  className="w-full py-2.5 rounded-xl bg-[#124B38] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {aiLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#A8E870]" />
                      AI układa przepis z Twojej lodówki...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-[#A8E870]" />
                      {!isOnline ? 'Wymagany internet' : 'Wymyśl danie z tego co mam'}
                    </>
                  )}
                </button>

                {aiError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                    {aiError}
                  </div>
                )}

                {aiProposal && (
                  <div className="p-3.5 rounded-2xl bg-[#F6FAF7] border border-[#CBE2D2] space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-extrabold uppercase text-[#175941]">
                          Propozycja jednorazowa · {aiProposal.prepMinutes} min
                        </div>
                        <div className="text-sm font-extrabold text-[#16231B]">
                          {aiProposal.name}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-extrabold text-[#124B38]">
                          {Math.round(aiProposal.macros.kcal)} kcal
                        </div>
                        <div className="text-[10px] font-bold text-[#5E6862]">
                          B {Math.round(aiProposal.macros.protein)} · T{' '}
                          {Math.round(aiProposal.macros.fat)} · W{' '}
                          {Math.round(aiProposal.macros.carbs)}
                        </div>
                      </div>
                    </div>

                    <p className="text-[11.5px] text-[#4A554F]">{aiProposal.summary}</p>

                    <div className="space-y-1">
                      <div className="text-[10.5px] font-extrabold uppercase text-[#5E6862]">
                        Składniki z lodówki:
                      </div>
                      <ul className="text-xs text-[#1A241E] space-y-0.5">
                        {aiProposal.ingredients.map((ing, idx) => {
                          const p = productsMap.get(ing.productId);
                          return (
                            <li key={idx} className="flex justify-between">
                              <span>{p?.name ?? ing.productId}</span>
                              <span className="font-bold">{ing.grams} g</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>

                    {aiProposal.steps.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-[10.5px] font-extrabold uppercase text-[#5E6862]">
                          Przygotowanie:
                        </div>
                        <ol className="list-decimal list-inside text-[11.5px] text-[#2B352E] space-y-1">
                          {aiProposal.steps.map((st, idx) => (
                            <li key={idx}>{st}</li>
                          ))}
                        </ol>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onAddOneOffAiMeal(aiProposal, false);
                          setAiProposal(null);
                          setAiPreviousNames([]);
                          showToast('Dodano jednorazowo na dziś (bez zapisu do bazy)!');
                        }}
                        className="flex-1 py-2 px-3 rounded-xl bg-[#124B38] text-white text-xs font-extrabold"
                      >
                        Wrzuć tylko na dziś
                      </button>
                      <button
                        type="button"
                        disabled={aiLoading}
                        onClick={() => handleGenerateFridgeAi(true)}
                        className="py-2 px-3 rounded-xl border border-[#DFD9CC] bg-[#FAF8F3] text-[#16231B] text-xs font-bold flex items-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Inna propozycja
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onAddOneOffAiMeal(aiProposal, true);
                          setAiProposal(null);
                          setAiPreviousNames([]);
                          showToast('Dodano na dziś i zapisano w bazie przepisów!');
                        }}
                        className="w-full py-1.5 px-3 rounded-xl border border-[#175941] bg-white text-[#124B38] text-[11px] font-bold"
                      >
                        + Wrzuć na dziś i zapisz w stałej bazie
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Offline recipe matches from catalog */}
          {sortedFridgeItems.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#175941] px-1">
                Co ugotujesz z bazy? (offline)
              </h3>
              {fridgeRecipeMatches.length === 0 ? (
                <div className="bg-white rounded-[20px] p-4 border border-[#EAE6DC] text-xs text-[#6B746E] text-center">
                  Brak pasujących przepisów z bazy — spróbuj wygenerować danie przez AI powyżej.
                </div>
              ) : (
                <div className="space-y-2">
                  {fridgeRecipeMatches.map((m) => {
                    const macros = calcRecipeMacros(m.recipe, productsMap);
                    return (
                      <div
                        key={m.recipe.id}
                        className="bg-white rounded-[20px] p-3.5 border border-[#EAE6DC] flex items-center justify-between gap-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenRecipeDetail(m.recipe)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                m.canCookNow
                                  ? 'bg-[#EBF4EE] text-[#124B38]'
                                  : 'bg-[#FFF5E6] text-[#9A5B13]'
                              }`}
                            >
                              {m.canCookNow
                                ? '100% z lodówki'
                                : `Masz ${m.matchedCore}/${m.totalCore}`}
                            </span>
                            <span className="text-[11px] font-bold text-[#6B746E]">
                              {Math.round(macros.kcal)} kcal · B {Math.round(macros.protein)}g
                            </span>
                          </div>
                          <div className="text-[13px] font-bold text-[#1A241E] truncate mt-0.5">
                            {m.recipe.code} · {m.recipe.name}
                          </div>
                          {m.missingProducts.length > 0 && (
                            <div className="text-[10.5px] text-[#8E5B1E] truncate mt-0.5">
                              Brakuje:{' '}
                              {m.missingProducts
                                .slice(0, 2)
                                .map((mp) => mp.product.name)
                                .join(', ')}
                              {m.missingProducts.length > 2
                                ? ` (+${m.missingProducts.length - 2})`
                                : ''}
                            </div>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onPlanRecipeForToday(m.recipe, m.recipe.mealTypes[0]);
                            showToast(`Dodano „${m.recipe.name}” na dziś!`);
                          }}
                          className="shrink-0 px-3 py-2 rounded-xl bg-[#EBF4EE] text-[#124B38] text-[11px] font-extrabold"
                        >
                          + Dziś
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: LEGACY PLANNER SHOPPING (OPTIONAL) ==================== */}
      {effectiveSubTab === 'legacy' && showLegacyPlannerShopping && (
        <div className="space-y-4">
          <div className="bg-white rounded-[22px] p-3.5 border border-[#EAE6DC] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {([2, 3, 7] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setRangePreset(d)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition ${
                      rangePreset === d
                        ? 'bg-[#124B38] text-white'
                        : 'bg-[#F4F1E8] text-[#4E5952]'
                    }`}
                  >
                    {d} dni
                  </button>
                ))}
              </div>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-[#DFD9CC] bg-[#FAF8F3] text-xs font-semibold text-[#232D26]"
              />
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-[#5C6660] font-semibold">
                {formatPolishLongDate(startDate)} – {formatPolishLongDate(endDate)}
              </span>
              <label className="inline-flex items-center gap-1.5 font-semibold text-[#2A342E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipEaten}
                  onChange={(e) => setSkipEaten(e.target.checked)}
                  className="accent-[#175941] w-3.5 h-3.5"
                />
                Pomiń zjedzone
              </label>
            </div>

            {legacyTotalCount > 0 && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-bold text-[#4A554F]">
                  <span>Postęp zakupów</span>
                  <span>
                    {legacyCheckedCount} / {legacyTotalCount}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#EFECE3] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#175941] transition-all"
                    style={{
                      width: `${Math.round((legacyCheckedCount / legacyTotalCount) * 100)}%`
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {legacyTotalCount === 0 ? (
            <div className="bg-white rounded-[22px] p-8 border border-[#EAE6DC] text-center space-y-2">
              <ShoppingBag className="w-8 h-8 text-[#9AA29C] mx-auto" />
              <div className="text-sm font-bold text-[#1A241E]">
                Brak produktów w tym przedziale
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {CATEGORY_ORDER.map((cat) => {
                const catItems = aggregated.filter((i) => i.product.category === cat);
                const catCustom = customItems.filter((c) => c.category === cat);
                if (catItems.length === 0 && catCustom.length === 0) return null;
                return (
                  <div
                    key={cat}
                    className="bg-white rounded-[22px] border border-[#EAE6DC] overflow-hidden"
                  >
                    <div className="px-4 py-2.5 bg-[#FAF8F3] border-b border-[#EFECE3] flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[#175941]">
                        {SHOP_CATEGORY_LABELS[cat]}
                      </span>
                      <span className="text-[11px] font-bold text-[#6E7872]">
                        {catItems.length + catCustom.length} poz.
                      </span>
                    </div>
                    <div className="divide-y divide-[#F0ECE2]">
                      {catItems.map((item) => (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => onToggleCheckedKey(item.key)}
                          className="w-full px-4 py-3 flex items-center gap-3 text-left"
                        >
                          <span
                            className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 ${
                              item.checked
                                ? 'bg-[#175941] border-[#175941] text-white'
                                : 'border-[#CBC5B9] bg-white'
                            }`}
                          >
                            {item.checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div
                              className={`text-[13.5px] font-bold ${
                                item.checked ? 'line-through text-[#9AA29C]' : 'text-[#1A241E]'
                              }`}
                            >
                              {item.product.name}
                            </div>
                            <div className="text-[11.5px] text-[#6B746E] font-semibold">
                              {formatQuantityHint(item.product, item.totalGrams)}
                            </div>
                          </div>
                        </button>
                      ))}
                      {catCustom.map((c) => (
                        <div key={c.id} className="px-4 py-3 flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onToggleCustomItem(c.id)}
                            className="flex items-center gap-3 flex-1 min-w-0 text-left"
                          >
                            <span
                              className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 ${
                                c.checked
                                  ? 'bg-[#175941] border-[#175941] text-white'
                                  : 'border-[#CBC5B9] bg-white'
                              }`}
                            >
                              {c.checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div
                                className={`text-[13.5px] font-bold ${
                                  c.checked ? 'line-through text-[#9AA29C]' : 'text-[#1A241E]'
                                }`}
                              >
                                {c.name}
                              </div>
                              {c.amountText && (
                                <div className="text-[11.5px] text-[#6B746E]">{c.amountText}</div>
                              )}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteCustomItem(c.id)}
                            aria-label="Usuń pozycję"
                            className="p-1.5 text-[#9AA29C] hover:text-rose-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {aggregated.length > 0 && (
            <button
              type="button"
              onClick={handleMoveLegacyToFridge}
              className="w-full py-2.5 rounded-xl bg-[#EBF4EE] border border-[#C6DFCF] text-[#124B38] text-xs font-extrabold flex items-center justify-center gap-1.5 active:scale-[0.99] transition"
            >
              <PackageCheck className="w-4 h-4" />
              {aggregated.some((i) => i.checked)
                ? `Przenieś zaznaczone (${aggregated.filter((i) => i.checked).length}) do lodówki`
                : `Wrzuć całą listę z planu (${aggregated.length}) do lodówki`}
            </button>
          )}

          <form
            onSubmit={handleAddExtra}
            className="bg-white rounded-[22px] p-3.5 border border-[#EAE6DC] space-y-2.5"
          >
            <div className="text-xs font-extrabold text-[#1A241E]">
              Dodaj własną pozycję (poza jadłospisem)
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                placeholder="np. Ręcznik papierowy, woda..."
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#DFD9CC] bg-[#FAF8F3] text-xs font-medium"
              />
              <input
                type="text"
                value={newItemAmount}
                onChange={(e) => setNewItemAmount(e.target.value)}
                placeholder="ilość"
                className="w-20 px-2.5 py-2 rounded-xl border border-[#DFD9CC] bg-[#FAF8F3] text-xs font-medium"
              />
              <button
                type="submit"
                aria-label="Dodaj do listy"
                className="w-9 h-9 rounded-xl bg-[#124B38] text-white flex items-center justify-center shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Template Editor Modal */}
      {templateModalState.open && (
        <ShoppingTemplateModal
          initialTemplate={templateModalState.template}
          recipes={recipes}
          recipesMap={recipesMap}
          productsMap={productsMap}
          mealSlots={mealSlots}
          targetKcal={targetKcal}
          onClose={() => setTemplateModalState({ open: false })}
          onSave={(saved) => {
            onSaveTemplate(saved);
            setSelectedTemplateId(saved.id);
            showToast(`Zapisano szablon „${saved.name}”.`);
          }}
          onDelete={(id) => {
            onDeleteTemplate(id);
            showToast('Usunięto szablon.');
          }}
        />
      )}
    </div>
  );
};
