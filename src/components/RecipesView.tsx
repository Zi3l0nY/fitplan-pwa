import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, Plus, Sparkles } from 'lucide-react';
import {
  MealSlotConfig,
  PrepFilter,
  Product,
  Recipe,
  RecipeGroup,
  ShopCategory
} from '../types';
import {
  calcRecipeMacros,
  formatPlNumber,
  formatPrepLabel,
  getPrepSpeedBucket,
  isRecipeMacroIncomplete,
  RECIPE_GROUP_LABELS,
  SHOP_CATEGORY_LABELS
} from '../utils/nutrition';
import { FoodAvatar } from './FoodAvatar';

interface RecipesViewProps {
  recipes: Recipe[];
  products: Product[];
  productsMap: Map<string, Product>;
  mealSlots: MealSlotConfig[];
  onSelectRecipe: (recipe: Recipe) => void;
  onCreateRecipe: () => void;
  onCreateProduct: () => void;
  onEditProduct: (product: Product) => void;
  onOpenBulkSwap: () => void;
  onOpenAiAssistant: () => void;
  pendingAiCount?: number;
}

export const RecipesView: React.FC<RecipesViewProps> = ({
  recipes,
  products,
  productsMap,
  mealSlots,
  onSelectRecipe,
  onCreateRecipe,
  onCreateProduct,
  onEditProduct,
  onOpenBulkSwap,
  onOpenAiAssistant,
  pendingAiCount = 0
}) => {
  const [subTab, setSubTab] = useState<'recipes' | 'products'>('recipes');
  const [search, setSearch] = useState('');
  const [mealFilter, setMealFilter] = useState<string>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [prepFilter, setPrepFilter] = useState<PrepFilter>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'homemade' | 'ready'>('all');
  const [missingMacrosOnly, setMissingMacrosOnly] = useState(false);
  const [shopCatFilter, setShopCatFilter] = useState<string>('all');

  const slotMap = useMemo(() => {
    const m = new Map<string, string>();
    mealSlots.forEach((s) => m.set(s.id, s.name));
    return m;
  }, [mealSlots]);

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recipes.filter((r) => {
      if (mealFilter !== 'all' && !r.mealTypes.includes(mealFilter)) return false;
      if (groupFilter !== 'all' && r.group !== groupFilter) return false;
      if (prepFilter !== 'all' && getPrepSpeedBucket(r.prepMinutes) !== prepFilter) return false;
      if (sourceFilter !== 'all' && r.sourceKind !== sourceFilter) return false;
      if (missingMacrosOnly && !isRecipeMacroIncomplete(r, productsMap)) return false;

      if (!q) return true;
      if (r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)) return true;
      return r.ingredients.some((ing) =>
        productsMap.get(ing.productId)?.name.toLowerCase().includes(q)
      );
    });
  }, [
    recipes,
    search,
    mealFilter,
    groupFilter,
    prepFilter,
    sourceFilter,
    missingMacrosOnly,
    productsMap
  ]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (shopCatFilter !== 'all' && p.category !== shopCatFilter) return false;
      if (sourceFilter !== 'all' && p.sourceKind !== sourceFilter) return false;
      if (missingMacrosOnly && !p.incompleteMacros && p.kcalPer100g > 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.brand && p.brand.toLowerCase().includes(q))
      );
    });
  }, [products, search, shopCatFilter, sourceFilter, missingMacrosOnly]);

  const inPlannerCount = useMemo(
    () => filteredRecipes.filter((r) => r.inPlanner).length,
    [filteredRecipes]
  );

  return (
    <div className="px-4 pb-6 space-y-3.5">
      {/* Header row matching screenshot + Bulk Ingredient Swap */}
      <div className="flex items-center justify-between pt-1 gap-2">
        <h1 className="text-[28px] font-extrabold tracking-tight text-[#16231B] leading-none">
          {subTab === 'recipes' ? 'Przepisy' : 'Produkty'}
        </h1>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenAiAssistant}
            title="Asystent AI — modyfikuj przepisy poleceniami tekstowymi (Offline + Gemini)"
            className="relative px-3 py-2 rounded-full bg-[#124B38] hover:bg-[#175941] text-[12px] font-bold text-white flex items-center gap-1 active:scale-95 transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#A8E870]" /> AI
            {pendingAiCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-[#A8E870] text-[#124B38] text-[10px] font-extrabold">
                {pendingAiCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenBulkSwap}
            title="Masowa podmiana jednego produktu we wszystkich przepisach"
            className="px-2.5 py-2 rounded-full border border-[#C8C3B7] bg-[#FAF9F5] hover:bg-white text-[12px] font-bold text-[#14533C] flex items-center gap-1 active:scale-95 transition"
          >
            <ArrowRightLeft className="w-3.5 h-3.5 stroke-[2.2]" /> Podmień
          </button>
          <button
            type="button"
            onClick={() => (subTab === 'recipes' ? onCreateRecipe() : onCreateProduct())}
            className="px-3.5 py-2 rounded-full border border-[#C8C3B7] bg-[#FAF9F5] hover:bg-white text-[13px] font-bold text-[#1D2721] flex items-center gap-1 active:scale-95 transition"
          >
            <Plus className="w-4 h-4 stroke-[2.3]" /> Dodaj
          </button>
        </div>
      </div>

      {/* Search bar */}
      <div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={
            subTab === 'recipes' ? 'Nazwa, numer lub składnik' : 'Nazwa produktu lub marka'
          }
          className="w-full bg-white border border-[#E2DDD1] rounded-2xl px-4 py-3 text-[13.5px] font-medium text-[#1A241E] placeholder:text-[#8E9690] focus:outline-none focus:border-[#175941]"
        />
      </div>

      {/* Segmented pill toggle: Przepisy | Produkty */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSubTab('recipes')}
          className={`py-2.5 rounded-full text-[13.5px] font-bold transition ${
            subTab === 'recipes'
              ? 'bg-[#124B38] text-white shadow-xs'
              : 'bg-[#EAE7DF] text-[#28322C]'
          }`}
        >
          Przepisy
        </button>
        <button
          type="button"
          onClick={() => setSubTab('products')}
          className={`py-2.5 rounded-full text-[13.5px] font-bold transition ${
            subTab === 'products'
              ? 'bg-[#124B38] text-white shadow-xs'
              : 'bg-[#EAE7DF] text-[#28322C]'
          }`}
        >
          Produkty
        </button>
      </div>

      {/* 2x2 Filter grid matching FitRadek */}
      {subTab === 'recipes' ? (
        <div className="grid grid-cols-2 gap-2">
          <select
            value={mealFilter}
            onChange={(e) => setMealFilter(e.target.value)}
            className="fit-select appearance-none bg-white border border-[#E2DDD1] rounded-xl px-3 py-2.5 text-[12.5px] font-semibold text-[#232D27]"
          >
            <option value="all">Wszystkie posiłki</option>
            {mealSlots.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="fit-select appearance-none bg-white border border-[#E2DDD1] rounded-xl px-3 py-2.5 text-[12.5px] font-semibold text-[#232D27]"
          >
            <option value="all">Wszystkie grupy</option>
            {(Object.entries(RECIPE_GROUP_LABELS) as [RecipeGroup, string][]).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={prepFilter}
            onChange={(e) => setPrepFilter(e.target.value as PrepFilter)}
            className="fit-select appearance-none bg-white border border-[#E2DDD1] rounded-xl px-3 py-2.5 text-[12.5px] font-semibold text-[#232D27]"
          >
            <option value="all">Dowolne przygotowanie</option>
            <option value="express">Ekspresowy (do 5 min)</option>
            <option value="fast">Szybki (do 15 min)</option>
            <option value="medium">Standardowy (do 30 min)</option>
            <option value="long">Dłuższy (pow. 30 min)</option>
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'all' | 'homemade' | 'ready')}
            className="fit-select appearance-none bg-white border border-[#E2DDD1] rounded-xl px-3 py-2.5 text-[12.5px] font-semibold text-[#232D27]"
          >
            <option value="all">Domowe i gotowce</option>
            <option value="homemade">Tylko domowe</option>
            <option value="ready">Gotowce i szybkie</option>
          </select>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <select
            value={shopCatFilter}
            onChange={(e) => setShopCatFilter(e.target.value)}
            className="fit-select appearance-none bg-white border border-[#E2DDD1] rounded-xl px-3 py-2.5 text-[12.5px] font-semibold text-[#232D27]"
          >
            <option value="all">Wszystkie działy</option>
            {(Object.entries(SHOP_CATEGORY_LABELS) as [ShopCategory, string][]).map(
              ([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              )
            )}
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'all' | 'homemade' | 'ready')}
            className="fit-select appearance-none bg-white border border-[#E2DDD1] rounded-xl px-3 py-2.5 text-[12.5px] font-semibold text-[#232D27]"
          >
            <option value="all">Domowe i gotowce</option>
            <option value="homemade">Składniki bazowe</option>
            <option value="ready">Gotowce sklepowe</option>
          </select>
        </div>
      )}

      {/* Missing macros checkbox */}
      <label className="inline-flex items-center gap-2.5 text-[13px] font-medium text-[#2A342E] cursor-pointer select-none">
        <input
          type="checkbox"
          checked={missingMacrosOnly}
          onChange={(e) => setMissingMacrosOnly(e.target.checked)}
          className="w-4 h-4 rounded border-[#C5C0B3] accent-[#124B38]"
        />
        Braki w makro
      </label>

      {/* Count summary */}
      <div className="text-[12.5px] font-medium text-[#6C756F]">
        {subTab === 'recipes'
          ? `${filteredRecipes.length} przepisów · ${inPlannerCount} dostępnych w planerze`
          : `${filteredProducts.length} produktów w Twojej bazie`}
      </div>

      {/* Cards list */}
      {subTab === 'recipes' ? (
        <div className="space-y-2.5">
          {filteredRecipes.map((recipe) => {
            const macros = calcRecipeMacros(recipe, productsMap);
            const firstSlotName = slotMap.get(recipe.mealTypes[0]) || 'Posiłek';
            return (
              <button
                key={recipe.id}
                type="button"
                onClick={() => onSelectRecipe(recipe)}
                className="w-full text-left bg-white rounded-[22px] p-3 border border-[#EAE6DC] shadow-[0_2px_10px_rgba(20,45,32,0.03)] flex items-center gap-3.5 hover:border-[#CFCAC0] active:scale-[0.99] transition"
              >
                <FoodAvatar
                  src={recipe.image}
                  alt={recipe.name}
                  group={recipe.group}
                  sizeClass="w-[74px] h-[74px]"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-medium text-[#6E7771]">
                    {recipe.code} · {firstSlotName}
                  </div>
                  <div className="text-[15px] font-extrabold text-[#16231B] leading-[1.24] mt-0.5 line-clamp-2">
                    {recipe.name}
                  </div>
                  <div className="text-[12px] text-[#6E7771] mt-0.5">
                    {formatPrepLabel(recipe)}
                  </div>
                  <div className="text-[12.5px] font-medium text-[#353F39] mt-0.5">
                    {formatPlNumber(macros.kcal)} kcal · {formatPlNumber(macros.protein)} g białka
                  </div>
                </div>
              </button>
            );
          })}
          {filteredRecipes.length === 0 && (
            <div className="bg-white rounded-2xl p-6 text-center border border-[#EAE6DC] text-xs text-[#6B746E]">
              Brak przepisów spełniających wybrane kryteria.
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {filteredProducts.map((prod) => (
            <button
              key={prod.id}
              type="button"
              onClick={() => onEditProduct(prod)}
              className="w-full text-left bg-white rounded-2xl p-3.5 border border-[#EAE6DC] flex items-center justify-between gap-3 hover:border-[#CFCAC0] active:scale-[0.99] transition"
            >
              <div className="min-w-0">
                <div className="text-[11.5px] font-medium text-[#6E7771]">
                  {SHOP_CATEGORY_LABELS[prod.category]}
                  {prod.brand ? ` · ${prod.brand}` : ''}
                </div>
                <div className="text-[14.5px] font-extrabold text-[#16231B] truncate">
                  {prod.name}
                </div>
                <div className="text-[12px] text-[#4C5650] mt-0.5">
                  {formatPlNumber(prod.kcalPer100g)} kcal/100g · B {formatPlNumber(prod.proteinPer100g, 1)}g
                  · T {formatPlNumber(prod.fatPer100g, 1)}g · W {formatPlNumber(prod.carbsPer100g, 1)}g
                </div>
              </div>
              {prod.defaultUnitName && prod.defaultUnitGrams && (
                <span className="shrink-0 px-2.5 py-1 rounded-xl bg-[#F2EFE8] text-[11px] font-bold text-[#354039]">
                  1 {prod.defaultUnitName} = {prod.defaultUnitGrams}g
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
