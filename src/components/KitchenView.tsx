import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChefHat,
  Edit3,
  Loader2,
  Minus,
  Plus,
  Refrigerator,
  ShoppingBasket,
  Sparkles,
  Trash2
} from 'lucide-react';
import {
  CustomShoppingItem,
  FridgeItem,
  MealSlotConfig,
  Product,
  Recipe,
  ShopCategory
} from '../types';
import {
  calcRecipeMacros,
  formatPlNumber,
  makeId,
  SHOP_CATEGORY_LABELS
} from '../utils/nutrition';
import { formatFridgeAmount, matchRecipesToFridge } from '../utils/fridge';
import {
  estimateProductMacrosWithGemini,
  FridgeAiProposal,
  runGeminiFridgeRecipe
} from '../utils/recipeAssistant';
import { RecipesView } from './RecipesView';

type KitchenSubTab = 'fridge' | 'shopping' | 'recipes';

interface KitchenViewProps {
  remainingKcalToday: number;
  remainingProteinToday: number;
  targetKcal: number;
  recipes: Recipe[];
  products: Product[];
  productsMap: Map<string, Product>;
  mealSlots: MealSlotConfig[];
  fridgeItems: FridgeItem[];
  customShoppingItems: CustomShoppingItem[];
  geminiApiKey: string;
  geminiModel: string;
  isOnline: boolean;
  pendingAiCount: number;
  // Fridge handlers
  onAddItemsToFridge: (items: Array<{ productId: string; grams: number }>) => void;
  onCreateProductAndAddToFridge: (product: Product, grams: number) => void;
  onUpdateFridgeItemGrams: (productId: string, nextGrams: number) => void;
  onClearFridge: () => void;
  onAddRecipeToday: (recipe: Recipe, slotId?: string) => void;
  onOpenRecipeDetail: (recipe: Recipe, initialServings?: number) => void;
  onAddOneOffAiMeal: (proposal: FridgeAiProposal, alsoSaveToCatalog: boolean) => void;
  // Simple shopping handlers
  onAddCustomShoppingItem: (item: CustomShoppingItem) => void;
  onToggleCustomShoppingItem: (id: string) => void;
  onDeleteCustomShoppingItem: (id: string) => void;
  onClearCheckedShoppingItems: () => void;
  // Recipes/Products handlers
  onCreateRecipe: () => void;
  onCreateProduct: () => void;
  onEditProduct: (product: Product) => void;
  onOpenBulkSwap: () => void;
  onOpenAiAssistant: () => void;
  onOpenSettings: () => void;
}

export const KitchenView: React.FC<KitchenViewProps> = ({
  remainingKcalToday,
  remainingProteinToday,
  targetKcal,
  recipes,
  products,
  productsMap,
  mealSlots,
  fridgeItems,
  customShoppingItems,
  geminiApiKey,
  geminiModel,
  isOnline,
  pendingAiCount,
  onAddItemsToFridge,
  onCreateProductAndAddToFridge,
  onUpdateFridgeItemGrams,
  onClearFridge,
  onAddRecipeToday,
  onOpenRecipeDetail,
  onAddOneOffAiMeal,
  onAddCustomShoppingItem,
  onToggleCustomShoppingItem,
  onDeleteCustomShoppingItem,
  onClearCheckedShoppingItems,
  onCreateRecipe,
  onCreateProduct,
  onEditProduct,
  onOpenBulkSwap,
  onOpenAiAssistant,
  onOpenSettings
}) => {
  const [subTab, setSubTab] = useState<KitchenSubTab>('fridge');

  // Fridge add state
  const [fridgeQuery, setFridgeQuery] = useState('');
  const [selectedProdId, setSelectedProdId] = useState('');
  const [addGrams, setAddGrams] = useState('200');
  const [creatingCustomProd, setCreatingCustomProd] = useState(false);

  // Fridge AI state
  const [aiSlotId, setAiSlotId] = useState(() => {
    const h = new Date().getHours();
    if (h < 11) return 'breakfast';
    if (h < 17) return 'lunch';
    return 'dinner';
  });
  const [aiNote, setAiNote] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiProposal, setAiProposal] = useState<FridgeAiProposal | null>(null);
  const [avoidNames, setAvoidNames] = useState<string[]>([]);

  // Simple shopping state
  const [shopName, setShopName] = useState('');
  const [shopAmount, setShopAmount] = useState('');
  const [shopCategory, setShopCategory] = useState<ShopCategory>('other');

  const enabledSlots = useMemo(() => {
    const active = mealSlots.filter((s) => s.enabled);
    return active.length > 0 ? active : mealSlots;
  }, [mealSlots]);

  const sortedFridge = useMemo(() => {
    return fridgeItems
      .map((f) => ({ item: f, product: productsMap.get(f.productId) }))
      .filter((x): x is { item: FridgeItem; product: Product } => Boolean(x.product))
      .sort((a, b) => a.product.name.localeCompare(b.product.name, 'pl'));
  }, [fridgeItems, productsMap]);

  const filteredProductsForFridge = useMemo(() => {
    const q = fridgeQuery.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => p.name.toLowerCase().includes(q))
      .slice(0, 6);
  }, [products, fridgeQuery]);

  const matchedRecipes = useMemo(() => {
    if (fridgeItems.length === 0) return [];
    return matchRecipesToFridge(recipes, fridgeItems, productsMap).slice(0, 8);
  }, [recipes, fridgeItems, productsMap]);

  const handleAddToFridge = async (e: React.FormEvent) => {
    e.preventDefault();
    const grams = Math.max(10, Math.round(Number(addGrams) || 200));
    if (selectedProdId && productsMap.has(selectedProdId)) {
      onAddItemsToFridge([{ productId: selectedProdId, grams }]);
      setFridgeQuery('');
      setSelectedProdId('');
      return;
    }
    const rawName = fridgeQuery.trim();
    if (!rawName) return;

    const exact = products.find((p) => p.name.toLowerCase() === rawName.toLowerCase());
    if (exact) {
      onAddItemsToFridge([{ productId: exact.id, grams }]);
      setFridgeQuery('');
      return;
    }

    setCreatingCustomProd(true);
    try {
      const est = await estimateProductMacrosWithGemini({
        name: rawName,
        apiKey: geminiApiKey,
        model: geminiModel
      });
      const newProduct: Product = {
        ...est,
        id: makeId('p_custom'),
        updatedAt: Date.now()
      };
      onCreateProductAndAddToFridge(newProduct, grams);
      setFridgeQuery('');
    } finally {
      setCreatingCustomProd(false);
    }
  };

  const handleGenerateFridgeAi = async (isRetryDifferent = false) => {
    if (!geminiApiKey.trim()) {
      setAiError('Dodaj klucz Gemini API w Ustawieniach -> Asystent AI.');
      return;
    }
    if (!isOnline) {
      setAiError('Brak internetu — generator AI wymaga sieci.');
      return;
    }
    if (fridgeItems.length === 0) {
      setAiError('Dodaj najpierw przynajmniej 1–2 produkty do lodówki.');
      return;
    }

    setAiError(null);
    setAiLoading(true);
    const nextAvoid = isRetryDifferent && aiProposal ? [...avoidNames, aiProposal.name] : [];
    const slotCfg = mealSlots.find((s) => s.id === aiSlotId);
    const mealBudget =
      remainingKcalToday > 150
        ? Math.min(Math.round(targetKcal * 0.45), Math.round(remainingKcalToday))
        : Math.round(targetKcal * 0.3);

    try {
      const res = await runGeminiFridgeRecipe({
        fridgeItems,
        products,
        slotId: aiSlotId,
        slotName: slotCfg?.name || 'Posiłek',
        targetMealKcal: mealBudget,
        remainingDayKcal: remainingKcalToday > 0 ? remainingKcalToday : undefined,
        remainingDayProtein: remainingProteinToday > 0 ? remainingProteinToday : undefined,
        avoidNames: nextAvoid,
        userNote: aiNote.trim() || undefined,
        apiKey: geminiApiKey,
        model: geminiModel
      });
      setAiProposal(res);
      setAvoidNames(nextAvoid);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Nie udało się wygenerować posiłku.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleAddShopping = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) return;
    onAddCustomShoppingItem({
      id: makeId('shop'),
      name: shopName.trim(),
      amountText: shopAmount.trim() || undefined,
      category: shopCategory,
      checked: false,
      updatedAt: Date.now()
    });
    setShopName('');
    setShopAmount('');
  };

  const uncheckedShopCount = customShoppingItems.filter((c) => !c.checked).length;
  const checkedShopCount = customShoppingItems.filter((c) => c.checked).length;

  return (
    <div className="pb-6 space-y-4">
      {/* Sub-tabs header */}
      <div className="px-4 pt-1 space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-[26px] font-extrabold tracking-tight text-[#16231B] leading-none">
            Kuchnia
          </h1>
        </div>

        <div className="grid grid-cols-3 gap-1.5 bg-[#EAE6DC] p-1 rounded-2xl">
          {(
            [
              { id: 'fridge', label: `Lodówka (${sortedFridge.length})`, Icon: Refrigerator },
              {
                id: 'shopping',
                label: uncheckedShopCount > 0 ? `Zakupy (${uncheckedShopCount})` : 'Zakupy',
                Icon: ShoppingBasket
              },
              { id: 'recipes', label: 'Przepisy', Icon: BookOpen }
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`py-2 rounded-xl text-[11.5px] font-extrabold flex items-center justify-center gap-1 transition ${
                subTab === id ? 'bg-white text-[#124B38] shadow-xs' : 'text-[#515C55]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* SUBTAB 1: FRIDGE + AI UNDER REMAINING BUDGET */}
      {subTab === 'fridge' && (
        <div className="px-4 space-y-4">
          {/* Today's remaining budget banner */}
          <div className="bg-[#124B38] text-white rounded-[22px] p-3.5 shadow-[0_6px_20px_rgba(18,75,56,0.14)] flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold text-white/75">
                Twój pozostały budżet na dziś
              </div>
              <div className="text-[18px] font-extrabold text-[#A8E870] leading-tight mt-0.5">
                {remainingKcalToday >= 0
                  ? `${formatPlNumber(remainingKcalToday, 0)} kcal`
                  : `Ponad cel (+${formatPlNumber(Math.abs(remainingKcalToday), 0)} kcal)`}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-semibold text-white/75">Do domknięcia</div>
              <div className="text-[15px] font-extrabold text-white mt-0.5">
                {remainingProteinToday > 0
                  ? `${formatPlNumber(remainingProteinToday, 0)} g białka`
                  : 'Białko ✓'}
              </div>
            </div>
          </div>

          {/* AI "Cook from what you have" card */}
          <div className="bg-white rounded-[22px] p-4 border border-[#EAE6DC] shadow-[0_2px_10px_rgba(20,45,32,0.03)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-[#EEF7EA] text-[#124B38] flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-[#16231B]">
                    Co zjeść z tego, co mam? (AI)
                  </h2>
                  <p className="text-[11px] text-[#6E7771]">
                    Dopasowane do Twojej lodówki i pozostałych kcal/białka
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {enabledSlots.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setAiSlotId(slot.id)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition ${
                    aiSlotId === slot.id
                      ? 'bg-[#124B38] text-white'
                      : 'bg-[#F6F4EE] text-[#445049]'
                  }`}
                >
                  {slot.name}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={aiNote}
              onChange={(e) => setAiNote(e.target.value)}
              placeholder="Opcjonalnie: np. na słodko, na zimno w 5 min, bez smażenia..."
              className="w-full bg-[#FAF9F5] border border-[#E2DDD1] rounded-xl px-3 py-2 text-xs font-medium text-[#16231B] focus:outline-none focus:border-[#175941]"
            />

            {aiError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-between gap-2">
                <span>{aiError}</span>
                {!geminiApiKey.trim() && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-[#124B38] text-white text-[11px] font-bold"
                  >
                    Ustaw
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={aiLoading || fridgeItems.length === 0}
              onClick={() => void handleGenerateFridgeAi(false)}
              className="w-full py-2.5 rounded-xl bg-[#124B38] text-white text-xs font-extrabold flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-50"
            >
              {aiLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Układam posiłek z lodówki...
                </>
              ) : (
                <>
                  <ChefHat className="w-4 h-4 text-[#A8E870]" />
                  Zaproponuj posiłek z lodówki
                </>
              )}
            </button>

            {aiProposal && (
              <div className="bg-[#F6F9F4] border border-[#CFE3C8] rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold text-[#124B38]">{aiProposal.name}</div>
                    <div className="text-[11.5px] font-bold text-[#2D3B32] mt-0.5">
                      {Math.round(aiProposal.macros.kcal)} kcal · B{' '}
                      {formatPlNumber(aiProposal.macros.protein, 0)}g · T{' '}
                      {formatPlNumber(aiProposal.macros.fat, 0)}g · W{' '}
                      {formatPlNumber(aiProposal.macros.carbs, 0)}g · ~{aiProposal.prepMinutes} min
                    </div>
                  </div>
                </div>

                <p className="text-[11.5px] text-[#4C5A51] leading-snug">{aiProposal.summary}</p>

                <div className="space-y-1">
                  {aiProposal.ingredients.map((ing) => {
                    const p = productsMap.get(ing.productId);
                    return (
                      <div key={ing.productId} className="text-[11.5px] text-[#223028] flex justify-between">
                        <span>• {p?.name || ing.productId}</span>
                        <span className="font-bold">{ing.grams} g</span>
                      </div>
                    );
                  })}
                </div>

                {aiProposal.steps.length > 0 && (
                  <ol className="list-decimal list-inside space-y-1 text-[11.5px] text-[#35433A] pt-1 border-t border-[#DCEAD7]">
                    {aiProposal.steps.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ol>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onAddOneOffAiMeal(aiProposal, false);
                      setAiProposal(null);
                    }}
                    className="py-2 rounded-xl bg-[#A8E870] text-[#103829] text-xs font-extrabold active:scale-95 transition"
                  >
                    + Zjedz dziś
                  </button>
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => void handleGenerateFridgeAi(true)}
                    className="py-2 rounded-xl bg-white border border-[#D4E2CF] text-[#124B38] text-xs font-extrabold active:scale-95 transition"
                  >
                    Inny pomysł
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Fridge inventory card */}
          <div className="bg-white rounded-[22px] p-4 border border-[#EAE6DC] shadow-[0_2px_10px_rgba(20,45,32,0.03)] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[#16231B]">
                W mojej lodówce ({sortedFridge.length})
              </h2>
              {sortedFridge.length > 0 && (
                <button
                  type="button"
                  onClick={onClearFridge}
                  className="text-[11px] font-bold text-rose-700 hover:underline"
                >
                  Wyczyść
                </button>
              )}
            </div>

            <form onSubmit={handleAddToFridge} className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={fridgeQuery}
                  onChange={(e) => {
                    setFridgeQuery(e.target.value);
                    setSelectedProdId('');
                  }}
                  placeholder="Dodaj produkt (np. skyr, kurczak, jaja)..."
                  className="flex-1 min-w-0 bg-[#FAF9F5] border border-[#E2DDD1] rounded-xl px-3 py-2 text-xs font-medium"
                />
                <input
                  type="number"
                  min={10}
                  step={10}
                  value={addGrams}
                  onChange={(e) => setAddGrams(e.target.value)}
                  className="w-20 bg-[#FAF9F5] border border-[#E2DDD1] rounded-xl px-2 py-2 text-xs font-bold text-right"
                  aria-label="Gramatura"
                />
                <button
                  type="submit"
                  disabled={creatingCustomProd || !fridgeQuery.trim()}
                  className="px-3 py-2 rounded-xl bg-[#124B38] text-white text-xs font-extrabold disabled:opacity-50"
                >
                  {creatingCustomProd ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                </button>
              </div>

              {filteredProductsForFridge.length > 0 && !selectedProdId && (
                <div className="flex flex-wrap gap-1.5">
                  {filteredProductsForFridge.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setFridgeQuery(p.name);
                        setSelectedProdId(p.id);
                        if (p.packGrams) setAddGrams(String(p.packGrams));
                      }}
                      className="px-2.5 py-1 rounded-xl bg-[#EEF5EE] text-[#124B38] text-[11px] font-bold"
                    >
                      + {p.name}
                    </button>
                  ))}
                </div>
              )}
            </form>

            {sortedFridge.length === 0 ? (
              <p className="text-xs text-[#6E7771] py-2">
                Wpisz kilka produktów, które masz pod ręką — AI i dopasowanie przepisów od razu
                złożą z nich szybkie posiłki pod Twój limit kalorii.
              </p>
            ) : (
              <div className="space-y-1.5">
                {sortedFridge.map(({ item, product }) => (
                  <div
                    key={item.productId}
                    className="flex items-center justify-between gap-2 bg-[#FAF9F5] border border-[#EAE6DC] rounded-xl px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#16231B] truncate">{product.name}</div>
                      <div className="text-[11px] text-[#6E7771]">
                        {formatFridgeAmount(product, item.grams)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditProduct(product)}
                        aria-label="Edytuj produkt"
                        className="w-7 h-7 rounded-lg text-[#5C6660] hover:bg-[#EAE6DC] flex items-center justify-center"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateFridgeItemGrams(item.productId, Math.max(0, item.grams - 50))
                        }
                        aria-label="Zmniejsz o 50g"
                        className="w-7 h-7 rounded-lg bg-white border border-[#DCD6C8] flex items-center justify-center"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateFridgeItemGrams(item.productId, item.grams + 50)}
                        aria-label="Zwiększ o 50g"
                        className="w-7 h-7 rounded-lg bg-white border border-[#DCD6C8] flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Offline matched recipes */}
          {matchedRecipes.length > 0 && (
            <div className="bg-white rounded-[22px] p-4 border border-[#EAE6DC] shadow-[0_2px_10px_rgba(20,45,32,0.03)] space-y-2.5">
              <h2 className="text-sm font-extrabold text-[#16231B]">
                Dopasowane przepisy z bazy (offline)
              </h2>
              <div className="space-y-2">
                {matchedRecipes.map((match) => {
                  const macros = calcRecipeMacros(match.recipe, productsMap);
                  const fitsRemaining =
                    remainingKcalToday > 0 && macros.kcal <= remainingKcalToday + 50;
                  return (
                    <div
                      key={match.recipe.id}
                      className="bg-[#FAF9F5] border border-[#EAE6DC] rounded-2xl p-3 flex items-center justify-between gap-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenRecipeDetail(match.recipe, 1)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-[#E5F4D8] text-[#1A5632] text-[10px] font-extrabold">
                            {match.coveragePct}% składników
                          </span>
                          {fitsRemaining && (
                            <span className="px-1.5 py-0.5 rounded bg-[#124B38] text-[#A8E870] text-[10px] font-extrabold">
                              Mieści się dziś
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-extrabold text-[#16231B] mt-1 truncate">
                          {match.recipe.name}
                        </div>
                        <div className="text-[11px] text-[#6E7771]">
                          {Math.round(macros.kcal)} kcal · B{' '}
                          {formatPlNumber(macros.protein, 0)}g
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onAddRecipeToday(match.recipe)}
                        className="shrink-0 px-2.5 py-1.5 rounded-xl bg-[#124B38] text-white text-[11px] font-extrabold active:scale-95 transition"
                      >
                        + Dziś
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: SIMPLE SHOPPING LIST */}
      {subTab === 'shopping' && (
        <div className="px-4 space-y-4">
          <form
            onSubmit={handleAddShopping}
            className="bg-white rounded-[22px] p-4 border border-[#EAE6DC] shadow-[0_2px_10px_rgba(20,45,32,0.03)] space-y-2.5"
          >
            <div className="text-sm font-extrabold text-[#16231B]">
              Szybka lista zakupów
            </div>
            <p className="text-[11.5px] text-[#6E7771]">
              Dopisz swoje stałe produkty (np. skyr, twaróg, kurczak, jaja), żeby nic nie umknęło w
              sklepie.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="Co kupić? (np. Skyr naturalny)"
                className="flex-1 min-w-0 bg-[#FAF9F5] border border-[#E2DDD1] rounded-xl px-3 py-2 text-xs font-medium"
              />
              <input
                type="text"
                value={shopAmount}
                onChange={(e) => setShopAmount(e.target.value)}
                placeholder="Ilość"
                className="w-20 bg-[#FAF9F5] border border-[#E2DDD1] rounded-xl px-2.5 py-2 text-xs font-medium"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <select
                value={shopCategory}
                onChange={(e) => setShopCategory(e.target.value as ShopCategory)}
                className="bg-[#FAF9F5] border border-[#E2DDD1] rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#2E3A33]"
              >
                {(Object.keys(SHOP_CATEGORY_LABELS) as ShopCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {SHOP_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={!shopName.trim()}
                className="px-4 py-2 rounded-xl bg-[#124B38] text-white text-xs font-extrabold disabled:opacity-50"
              >
                + Dodaj
              </button>
            </div>
          </form>

          <div className="bg-white rounded-[22px] p-4 border border-[#EAE6DC] shadow-[0_2px_10px_rgba(20,45,32,0.03)] space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[#16231B]">
                Do kupienia ({uncheckedShopCount})
              </h2>
              {checkedShopCount > 0 && (
                <button
                  type="button"
                  onClick={onClearCheckedShoppingItems}
                  className="text-[11px] font-bold text-[#175941] hover:underline"
                >
                  Usuń kupione ({checkedShopCount})
                </button>
              )}
            </div>

            {customShoppingItems.length === 0 ? (
              <p className="text-xs text-[#6E7771] py-2">
                Lista zakupów jest pusta. Dopisz produkty powyżej.
              </p>
            ) : (
              <div className="space-y-1.5">
                {customShoppingItems.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 border transition ${
                      item.checked
                        ? 'bg-[#F6F4EE]/60 border-[#EAE6DC] opacity-65'
                        : 'bg-[#FAF9F5] border-[#EAE6DC]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleCustomShoppingItem(item.id)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                          item.checked
                            ? 'bg-[#196A48] border-[#196A48] text-white'
                            : 'bg-white border-[#9AA49E] text-transparent'
                        }`}
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                      <span
                        className={`text-xs font-bold truncate ${
                          item.checked ? 'line-through text-[#6E7771]' : 'text-[#16231B]'
                        }`}
                      >
                        {item.name}
                        {item.amountText ? ` (${item.amountText})` : ''}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteCustomShoppingItem(item.id)}
                      aria-label="Usuń z listy"
                      className="w-7 h-7 rounded-lg text-rose-600 hover:bg-rose-50 flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 3: RECIPES & PRODUCTS CATALOG */}
      {subTab === 'recipes' && (
        <RecipesView
          recipes={recipes}
          products={products}
          productsMap={productsMap}
          mealSlots={mealSlots}
          onSelectRecipe={(recipe) => onOpenRecipeDetail(recipe)}
          onCreateRecipe={onCreateRecipe}
          onCreateProduct={onCreateProduct}
          onEditProduct={onEditProduct}
          onOpenBulkSwap={onOpenBulkSwap}
          onOpenAiAssistant={onOpenAiAssistant}
          pendingAiCount={pendingAiCount}
        />
      )}
    </div>
  );
};
