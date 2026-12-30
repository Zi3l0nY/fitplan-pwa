import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ChefHat,
  Loader2,
  Plus,
  ScanBarcode,
  ShoppingBasket,
  Sparkles,
  Tag,
  Trash2
} from 'lucide-react';
import {
  MealSlotConfig,
  PantryItem,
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
import {
  classifyPantryItemCategory,
  matchRecipesToPantry,
  PANTRY_CATEGORY_ORDER
} from '../utils/fridge';
import {
  PantryAiProposal,
  runGeminiPantryRecipe
} from '../utils/recipeAssistant';
import { RecipesView } from './RecipesView';

type KitchenSubTab = 'pantry' | 'recipes';
type PantryFilter = 'all' | 'to_buy' | 'in_stock';

interface KitchenViewProps {
  remainingKcalToday: number;
  remainingProteinToday: number;
  targetKcal: number;
  recipes: Recipe[];
  products: Product[];
  productsMap: Map<string, Product>;
  mealSlots: MealSlotConfig[];
  pantryItems: PantryItem[];
  geminiApiKey: string;
  geminiModel: string;
  isOnline: boolean;
  pendingAiCount: number;
  // Unified pantry/shopping handlers
  onAddPantryItem: (item: PantryItem) => void;
  onTogglePantryItem: (id: string) => void;
  onUpdatePantryItemCategory: (id: string, category: ShopCategory) => void;
  onDeletePantryItem: (id: string) => void;
  onAddRecipeToday: (recipe: Recipe, slotId?: string) => void;
  onOpenRecipeDetail: (recipe: Recipe, initialServings?: number) => void;
  onAddOneOffPantryAiMeal: (proposal: PantryAiProposal) => void;
  // Recipes/Products handlers
  onCreateRecipe: () => void;
  onCreateProduct: () => void;
  onEditProduct: (product: Product) => void;
  onOpenBulkSwap: () => void;
  onOpenAiAssistant: () => void;
  onOpenSettings: () => void;
  onOpenBarcodeToPantry: () => void;
}

export const KitchenView: React.FC<KitchenViewProps> = ({
  remainingKcalToday,
  remainingProteinToday,
  targetKcal,
  recipes,
  products,
  productsMap,
  mealSlots,
  pantryItems,
  geminiApiKey,
  geminiModel,
  isOnline,
  pendingAiCount,
  onAddPantryItem,
  onTogglePantryItem,
  onUpdatePantryItemCategory,
  onDeletePantryItem,
  onAddRecipeToday,
  onOpenRecipeDetail,
  onAddOneOffPantryAiMeal,
  onCreateRecipe,
  onCreateProduct,
  onEditProduct,
  onOpenBulkSwap,
  onOpenAiAssistant,
  onOpenSettings,
  onOpenBarcodeToPantry
}) => {
  const [subTab, setSubTab] = useState<KitchenSubTab>('pantry');
  const [filter, setFilter] = useState<PantryFilter>('all');

  // Quick-add pantry item state
  const [itemInput, setItemInput] = useState('');
  const [addInStockOverride, setAddInStockOverride] = useState<boolean | null>(null);
  const [manualCategoryOverride, setManualCategoryOverride] = useState<ShopCategory | null>(null);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);

  // Pantry AI state
  const [aiSlotId, setAiSlotId] = useState(() => {
    const h = new Date().getHours();
    if (h < 11) return 'breakfast';
    if (h < 17) return 'lunch';
    return 'dinner';
  });
  const [aiNote, setAiNote] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiProposal, setAiProposal] = useState<PantryAiProposal | null>(null);
  const [avoidNames, setAvoidNames] = useState<string[]>([]);

  const enabledSlots = useMemo(() => {
    const active = mealSlots.filter((s) => s.enabled);
    return active.length > 0 ? active : mealSlots;
  }, [mealSlots]);

  const inStockCount = useMemo(
    () => pantryItems.filter((p) => p.inStock).length,
    [pantryItems]
  );
  const toBuyCount = useMemo(
    () => pantryItems.filter((p) => !p.inStock).length,
    [pantryItems]
  );

  // Effective initial status for newly added item:
  // defaults to 🔴 when user is on the "Do kupienia" filter, 🟢 otherwise (unless tapped to flip)
  const effectiveNewInStock =
    addInStockOverride !== null ? addInStockOverride : filter !== 'to_buy';

  // Live instant offline classification for typed input
  const detectedMeta = useMemo(
    () => classifyPantryItemCategory(itemInput, products),
    [itemInput, products]
  );
  const effectiveCategory: ShopCategory = manualCategoryOverride ?? detectedMeta.category;

  const filteredCatalogSuggestions = useMemo(() => {
    const q = itemInput.trim().toLowerCase();
    if (q.length < 2) return [];
    const existingNames = new Set(pantryItems.map((p) => p.name.trim().toLowerCase()));
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) && !existingNames.has(p.name.trim().toLowerCase())
      )
      .slice(0, 5);
  }, [itemInput, products, pantryItems]);

  const groupedPantry = useMemo(() => {
    const visible = pantryItems.filter((item) => {
      if (filter === 'in_stock') return item.inStock;
      if (filter === 'to_buy') return !item.inStock;
      return true;
    });

    const byCat = new Map<ShopCategory, PantryItem[]>();
    for (const item of visible) {
      const cat = item.category || 'other';
      const list = byCat.get(cat) ?? [];
      list.push(item);
      byCat.set(cat, list);
    }

    return PANTRY_CATEGORY_ORDER.map((cat) => {
      const items = (byCat.get(cat) ?? []).sort((a, b) => {
        // In "all" view, keep 🔴 to-buy items slightly grouped or alphabetical? Alphabetical keeps items from jumping when toggled!
        return a.name.localeCompare(b.name, 'pl');
      });
      return { category: cat, label: SHOP_CATEGORY_LABELS[cat], items };
    }).filter((g) => g.items.length > 0);
  }, [pantryItems, filter]);

  const matchedRecipes = useMemo(() => {
    if (inStockCount === 0) return [];
    return matchRecipesToPantry(recipes, pantryItems, productsMap).slice(0, 8);
  }, [recipes, pantryItems, productsMap, inStockCount]);

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = itemInput.trim();
    if (!clean) return;

    // If an item with the same name already exists, just flip its status if needed
    const existing = pantryItems.find(
      (p) => p.name.trim().toLowerCase() === clean.toLowerCase()
    );
    if (existing) {
      if (existing.inStock !== effectiveNewInStock) {
        onTogglePantryItem(existing.id);
      }
      setItemInput('');
      setManualCategoryOverride(null);
      return;
    }

    onAddPantryItem({
      id: makeId('pantry'),
      name: clean,
      category: effectiveCategory,
      inStock: effectiveNewInStock,
      productId: detectedMeta.matchedProductId,
      updatedAt: Date.now()
    });
    setItemInput('');
    setManualCategoryOverride(null);
  };

  const handleQuickAddSuggestion = (product: Product) => {
    onAddPantryItem({
      id: makeId('pantry'),
      name: product.name,
      category: product.category,
      inStock: effectiveNewInStock,
      productId: product.id,
      updatedAt: Date.now()
    });
    setItemInput('');
    setManualCategoryOverride(null);
  };

  const handleGeneratePantryAi = async (isRetryDifferent = false) => {
    if (!geminiApiKey.trim()) {
      setAiError('Dodaj klucz Gemini API w Ustawieniach -> Asystent AI.');
      return;
    }
    if (!isOnline) {
      setAiError('Brak internetu — generator AI wymaga sieci.');
      return;
    }
    if (inStockCount === 0) {
      setAiError('Zaznacz najpierw na zielono przynajmniej 1–2 produkty, które masz w domu.');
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
      const res = await runGeminiPantryRecipe({
        pantryItems,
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

  return (
    <div className="pb-6 space-y-4">
      {/* Sub-tabs header (2 clean tabs: Spiżarnia & Zakupy + Przepisy) */}
      <div className="px-4 pt-1 space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-[26px] font-extrabold tracking-tight text-[#16231B] leading-none">
            Kuchnia
          </h1>
        </div>

        <div className="grid grid-cols-2 gap-1.5 bg-[#EAE6DC] p-1 rounded-2xl">
          <button
            type="button"
            onClick={() => setSubTab('pantry')}
            className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
              subTab === 'pantry' ? 'bg-white text-[#124B38] shadow-xs' : 'text-[#515C55]'
            }`}
          >
            <ShoppingBasket className="w-3.5 h-3.5 shrink-0" />
            <span>Spiżarnia i zakupy</span>
            {toBuyCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-extrabold leading-none">
                {toBuyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubTab('recipes')}
            className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
              subTab === 'recipes' ? 'bg-white text-[#124B38] shadow-xs' : 'text-[#515C55]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>Przepisy</span>
          </button>
        </div>
      </div>

      {/* SUBTAB 1: UNIFIED PANTRY / SHOPPING LIST + AI MEAL BUILDER */}
      {subTab === 'pantry' && (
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

          {/* Unified Pantry & Shopping List card */}
          <div className="bg-white rounded-[22px] p-4 border border-[#EAE6DC] shadow-[0_2px_10px_rgba(20,45,32,0.03)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-[#16231B]">
                  Lista produktów
                </h2>
                <p className="text-[11px] text-[#6E7771]">
                  Kliknij produkt, żeby przełączyć: 🟢 mam w domu ↔ 🔴 do kupienia
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenBarcodeToPantry}
                className="shrink-0 px-2.5 py-1.5 rounded-xl bg-[#EEF5EE] text-[#124B38] text-[11px] font-extrabold inline-flex items-center gap-1 active:scale-95 transition"
              >
                <ScanBarcode className="w-3.5 h-3.5" /> Skanuj
              </button>
            </div>

            {/* Quick-add form with instant auto-categorization */}
            <form onSubmit={handleAddItem} className="space-y-2">
              <div className="flex gap-1.5 items-center">
                <button
                  type="button"
                  onClick={() => setAddInStockOverride(!effectiveNewInStock)}
                  title={
                    effectiveNewInStock
                      ? 'Dodasz jako: Mam w domu (kliknij, aby zmienić na Do kupienia)'
                      : 'Dodasz jako: Do kupienia (kliknij, aby zmienić na Mam w domu)'
                  }
                  className={`shrink-0 h-9 px-2.5 rounded-xl border text-[11px] font-extrabold flex items-center gap-1.5 transition active:scale-95 ${
                    effectiveNewInStock
                      ? 'bg-[#EEF7EA] border-[#CBE4C0] text-[#124B38]'
                      : 'bg-rose-50 border-rose-200 text-rose-700'
                  }`}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      effectiveNewInStock ? 'bg-[#196A48]' : 'bg-rose-500'
                    }`}
                  />
                  <span>{effectiveNewInStock ? 'Mam' : 'Kup'}</span>
                </button>

                <input
                  type="text"
                  value={itemInput}
                  onChange={(e) => {
                    setItemInput(e.target.value);
                    setManualCategoryOverride(null);
                  }}
                  placeholder="Dodaj produkt (np. skyr, kurczak, pomidory)..."
                  className="flex-1 min-w-0 h-9 bg-[#FAF9F5] border border-[#E2DDD1] rounded-xl px-3 text-xs font-medium text-[#16231B] focus:outline-none focus:border-[#175941]"
                />

                <button
                  type="submit"
                  disabled={!itemInput.trim()}
                  aria-label="Dodaj produkt"
                  className="shrink-0 h-9 w-9 rounded-xl bg-[#124B38] text-white flex items-center justify-center disabled:opacity-40 active:scale-95 transition"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {/* Live auto-category preview + optional override while typing */}
              {itemInput.trim().length > 0 && (
                <div className="flex items-center justify-between gap-2 text-[11px] px-0.5">
                  <span className="text-[#6E7771]">Kategoria automatyczna:</span>
                  <select
                    value={effectiveCategory}
                    onChange={(e) => setManualCategoryOverride(e.target.value as ShopCategory)}
                    className="bg-[#F6F4EE] border border-[#E2DDD1] rounded-lg px-2 py-0.5 text-[11px] font-bold text-[#124B38] focus:outline-none"
                  >
                    {PANTRY_CATEGORY_ORDER.map((cat) => (
                      <option key={cat} value={cat}>
                        {SHOP_CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Quick suggestions from catalog */}
              {filteredCatalogSuggestions.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {filteredCatalogSuggestions.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleQuickAddSuggestion(p)}
                      className="px-2.5 py-1 rounded-xl bg-[#EEF5EE] text-[#124B38] text-[11px] font-bold active:scale-95 transition"
                    >
                      + {p.name}
                    </button>
                  ))}
                </div>
              )}
            </form>

            {/* Filter pills: All / To Buy (🔴) / In Stock (🟢) */}
            <div className="grid grid-cols-3 gap-1 bg-[#F4F1EA] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setAddInStockOverride(null);
                }}
                className={`py-1.5 rounded-lg text-[11px] font-extrabold transition ${
                  filter === 'all' ? 'bg-white text-[#124B38] shadow-xs' : 'text-[#5A655E]'
                }`}
              >
                Wszystkie ({pantryItems.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setFilter('to_buy');
                  setAddInStockOverride(null);
                }}
                className={`py-1.5 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 transition ${
                  filter === 'to_buy' ? 'bg-white text-rose-700 shadow-xs' : 'text-[#5A655E]'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                <span>Kupić ({toBuyCount})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFilter('in_stock');
                  setAddInStockOverride(null);
                }}
                className={`py-1.5 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 transition ${
                  filter === 'in_stock' ? 'bg-white text-[#124B38] shadow-xs' : 'text-[#5A655E]'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-[#196A48] shrink-0" />
                <span>Mam ({inStockCount})</span>
              </button>
            </div>

            {/* Grouped items list */}
            {groupedPantry.length === 0 ? (
              <p className="text-xs text-[#6E7771] py-3 text-center leading-relaxed">
                {pantryItems.length === 0
                  ? 'Dopisz swoje stałe produkty (np. skyr, jaja, kurczak, chleb, pomidory). Kategoria dobierze się sama, a jednym kliknięciem przełączysz 🟢 Mam ↔ 🔴 Kupić.'
                  : filter === 'to_buy'
                    ? 'Wszystko kupione! Brak czerwonych pozycji.'
                    : 'Brak produktów zaznaczonych na zielono.'}
              </p>
            ) : (
              <div className="space-y-3 pt-1">
                {groupedPantry.map((group) => (
                  <div key={group.category} className="space-y-1.5">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#6E7771]">
                        {group.label}
                      </span>
                      <span className="text-[10.5px] font-bold text-[#959E98]">
                        {group.items.length}
                      </span>
                    </div>

                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const isEditingCat = editingCategoryId === item.id;
                        return (
                          <div
                            key={item.id}
                            className={`rounded-xl border transition ${
                              item.inStock
                                ? 'bg-[#FAF9F5] border-[#EAE6DC]'
                                : 'bg-rose-50/45 border-rose-200/70'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 px-3 py-2">
                              <button
                                type="button"
                                onClick={() => onTogglePantryItem(item.id)}
                                className="flex items-center gap-2.5 min-w-0 flex-1 text-left active:scale-[0.99] transition"
                              >
                                <span
                                  className={`w-3 h-3 rounded-full shrink-0 transition ${
                                    item.inStock
                                      ? 'bg-[#196A48] ring-4 ring-[#E5F4D8]'
                                      : 'bg-rose-500 ring-4 ring-rose-100'
                                  }`}
                                />
                                <span
                                  className={`text-[13px] font-bold truncate ${
                                    item.inStock ? 'text-[#16231B]' : 'text-[#3A2226]'
                                  }`}
                                >
                                  {item.name}
                                </span>
                              </button>

                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingCategoryId(isEditingCat ? null : item.id)
                                  }
                                  aria-label="Zmień kategorię"
                                  title="Zmień kategorię"
                                  className={`w-7 h-7 rounded-lg flex items-center justify-center transition ${
                                    isEditingCat
                                      ? 'bg-[#EAE6DC] text-[#124B38]'
                                      : 'text-[#87918B] hover:bg-[#EAE6DC]/70'
                                  }`}
                                >
                                  <Tag className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeletePantryItem(item.id)}
                                  aria-label="Usuń z listy"
                                  title="Usuń z listy"
                                  className="w-7 h-7 rounded-lg text-[#87918B] hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {isEditingCat && (
                              <div className="px-3 pb-2.5 pt-1 border-t border-[#EAE6DC]/80 flex flex-wrap gap-1">
                                {PANTRY_CATEGORY_ORDER.map((cat) => (
                                  <button
                                    key={cat}
                                    type="button"
                                    onClick={() => {
                                      onUpdatePantryItemCategory(item.id, cat);
                                      setEditingCategoryId(null);
                                    }}
                                    className={`px-2 py-1 rounded-lg text-[10.5px] font-bold transition ${
                                      item.category === cat
                                        ? 'bg-[#124B38] text-white'
                                        : 'bg-white border border-[#E2DDD1] text-[#45514A]'
                                    }`}
                                  >
                                    {SHOP_CATEGORY_LABELS[cat]}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* AI "Cook from what you have (🟢)" card */}
          <div className="bg-white rounded-[22px] p-4 border border-[#EAE6DC] shadow-[0_2px_10px_rgba(20,45,32,0.03)] space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-[#EEF7EA] text-[#124B38] flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-[#16231B]">
                  Co zjeść z tego, co mam? (AI)
                </h2>
                <p className="text-[11px] text-[#6E7771]">
                  Ułoży danie z zielonych produktów ({inStockCount}) pod pozostałe kcal i białko
                </p>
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
              placeholder="Opcjonalnie: np. na słodko, na zimno w 5 min, air fryer..."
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
              disabled={aiLoading || inStockCount === 0}
              onClick={() => void handleGeneratePantryAi(false)}
              className="w-full py-2.5 rounded-xl bg-[#124B38] text-white text-xs font-extrabold flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-50"
            >
              {aiLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Rzeźbię posiłek z tego, co masz...
                </>
              ) : (
                <>
                  <ChefHat className="w-4 h-4 text-[#A8E870]" />
                  Zaproponuj posiłek z dostępnych ({inStockCount})
                </>
              )}
            </button>

            {aiProposal && (
              <div className="bg-[#F6F9F4] border border-[#CFE3C8] rounded-2xl p-3.5 space-y-2.5">
                <div>
                  <div className="text-sm font-extrabold text-[#124B38]">{aiProposal.name}</div>
                  <div className="text-[11.5px] font-bold text-[#2D3B32] mt-0.5">
                    {Math.round(aiProposal.macros.kcal)} kcal · B{' '}
                    {formatPlNumber(aiProposal.macros.protein, 0)}g · T{' '}
                    {formatPlNumber(aiProposal.macros.fat, 0)}g · W{' '}
                    {formatPlNumber(aiProposal.macros.carbs, 0)}g · ~{aiProposal.prepMinutes} min
                  </div>
                </div>

                <p className="text-[11.5px] text-[#4C5A51] leading-snug">{aiProposal.summary}</p>

                <div className="space-y-1">
                  {aiProposal.breakdown.map((it, idx) => (
                    <div
                      key={`${it.name}_${idx}`}
                      className="text-[11.5px] text-[#223028] flex justify-between gap-2"
                    >
                      <span className="truncate">
                        • {it.name} ({it.grams} g)
                      </span>
                      <span className="font-bold shrink-0">{Math.round(it.kcal)} kcal</span>
                    </div>
                  ))}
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
                      onAddOneOffPantryAiMeal(aiProposal);
                      setAiProposal(null);
                    }}
                    className="py-2 rounded-xl bg-[#A8E870] text-[#103829] text-xs font-extrabold active:scale-95 transition"
                  >
                    + Zjedz dziś
                  </button>
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => void handleGeneratePantryAi(true)}
                    className="py-2 rounded-xl bg-white border border-[#D4E2CF] text-[#124B38] text-xs font-extrabold active:scale-95 transition"
                  >
                    Inny pomysł
                  </button>
                </div>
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

      {/* SUBTAB 2: RECIPES & PRODUCTS CATALOG */}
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
