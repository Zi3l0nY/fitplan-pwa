import React, { useMemo, useState } from 'react';
import { Clock, Search, X } from 'lucide-react';
import { MealSlotConfig, PlannedMealEntry, Product, Recipe } from '../types';
import {
  calcProductMacros,
  calcRecipeMacros,
  formatPlNumber,
  formatPrepLabel,
  makeId
} from '../utils/nutrition';
import { FoodAvatar } from './FoodAvatar';
import { NumericInput } from './NumericInput';

interface AddMealModalProps {
  initialDate: string;
  initialSlotId?: string;
  replacingEntry?: PlannedMealEntry | null;
  preselectedRecipe?: Recipe | null;
  mealSlots: MealSlotConfig[];
  recipes: Recipe[];
  products: Product[];
  productsMap: Map<string, Product>;
  entries: PlannedMealEntry[];
  onClose: () => void;
  onAddEntries: (entries: PlannedMealEntry[], replacedEntryId?: string) => void;
}

export const AddMealModal: React.FC<AddMealModalProps> = ({
  initialDate,
  initialSlotId,
  replacingEntry,
  preselectedRecipe,
  mealSlots,
  recipes,
  products,
  productsMap,
  entries,
  onClose,
  onAddEntries
}) => {
  const enabledSlots = useMemo(() => {
    const active = mealSlots.filter((s) => s.enabled);
    return active.length > 0 ? active : mealSlots;
  }, [mealSlots]);

  const defaultSlot =
    replacingEntry?.slotId || initialSlotId || preselectedRecipe?.mealTypes[0] || enabledSlots[0]?.id || 'breakfast';

  const [date, setDate] = useState(replacingEntry?.date || initialDate);
  const [slotId, setSlotId] = useState(defaultSlot);
  const resolvedTime =
    replacingEntry?.time ||
    mealSlots.find((s) => s.id === slotId)?.defaultTime ||
    '12:00';
  const [mode, setMode] = useState<'recipe' | 'product' | 'quick'>(() => {
    if (replacingEntry?.kind === 'product') return 'product';
    if (replacingEntry?.kind === 'quick') return 'quick';
    if (!preselectedRecipe && !replacingEntry && initialSlotId === 'sweets') return 'product';
    return 'recipe';
  });
  const [query, setQuery] = useState('');
  const [filterBySlot, setFilterBySlot] = useState(!preselectedRecipe);
  const [servings, setServings] = useState<number>(replacingEntry?.servings || 1);

  // Single product state
  const [selectedProductId, setSelectedProductId] = useState<string>(
    replacingEntry?.kind === 'product' && replacingEntry.productId
      ? replacingEntry.productId
      : products[0]?.id || ''
  );
  const [productGrams, setProductGrams] = useState<number>(
    replacingEntry?.kind === 'product' && replacingEntry.grams
      ? replacingEntry.grams
      : 100
  );

  // Quick macro state
  const [quickTitle, setQuickTitle] = useState(
    replacingEntry?.kind === 'quick' ? replacingEntry.customTitle ?? '' : ''
  );
  const [quickKcal, setQuickKcal] = useState(
    replacingEntry?.kind === 'quick' && replacingEntry.quickMacros
      ? String(Math.round(replacingEntry.quickMacros.kcal))
      : ''
  );
  const [quickProtein, setQuickProtein] = useState(
    replacingEntry?.kind === 'quick' && replacingEntry.quickMacros
      ? String(replacingEntry.quickMacros.protein)
      : ''
  );
  const [quickFat, setQuickFat] = useState(
    replacingEntry?.kind === 'quick' && replacingEntry.quickMacros
      ? String(replacingEntry.quickMacros.fat)
      : ''
  );
  const [quickCarbs, setQuickCarbs] = useState(
    replacingEntry?.kind === 'quick' && replacingEntry.quickMacros
      ? String(replacingEntry.quickMacros.carbs)
      : ''
  );

  const handleSlotChange = (nextSlot: string) => {
    setSlotId(nextSlot);
  };

  const recentRecipes = useMemo(() => {
    const recipesById = new Map(recipes.map((r) => [r.id, r]));
    const stats = new Map<string, { recipe: Recipe; lastDate: string; count: number }>();
    for (const e of entries) {
      if (e.kind !== 'recipe' || !e.recipeId) continue;
      const r = recipesById.get(e.recipeId);
      if (!r) continue;
      const prev = stats.get(r.id);
      if (!prev) {
        stats.set(r.id, { recipe: r, lastDate: e.date, count: 1 });
      } else {
        stats.set(r.id, {
          recipe: r,
          lastDate: e.date > prev.lastDate ? e.date : prev.lastDate,
          count: prev.count + 1
        });
      }
    }
    return Array.from(stats.values())
      .sort((a, b) => b.lastDate.localeCompare(a.lastDate) || b.count - a.count)
      .slice(0, 5)
      .map((s) => s.recipe);
  }, [entries, recipes]);

  const recentProducts = useMemo(() => {
    const stats = new Map<
      string,
      { product: Product; lastGrams: number; lastDate: string; count: number }
    >();
    for (const e of entries) {
      if (e.kind !== 'product' || !e.productId) continue;
      const p = productsMap.get(e.productId);
      if (!p) continue;
      const g = e.grams ?? p.defaultUnitGrams ?? p.packGrams ?? 100;
      const prev = stats.get(p.id);
      if (!prev) {
        stats.set(p.id, { product: p, lastGrams: g, lastDate: e.date, count: 1 });
      } else {
        const isNewer = e.date >= prev.lastDate;
        stats.set(p.id, {
          product: p,
          lastGrams: isNewer ? g : prev.lastGrams,
          lastDate: isNewer ? e.date : prev.lastDate,
          count: prev.count + 1
        });
      }
    }
    return Array.from(stats.values())
      .sort((a, b) => b.lastDate.localeCompare(a.lastDate) || b.count - a.count)
      .slice(0, 6);
  }, [entries, productsMap]);

  const filteredRecipes = useMemo(() => {
    if (preselectedRecipe) return [preselectedRecipe];
    const q = query.trim().toLowerCase();
    return recipes.filter((r) => {
      if (filterBySlot) {
        if (slotId === 'sweets') {
          if (
            !r.mealTypes.includes('sweets') &&
            r.group !== 'niespodzianki' &&
            r.group !== 'slodkie'
          ) {
            return false;
          }
        } else if (!r.mealTypes.includes(slotId)) {
          return false;
        }
      }
      if (!q) return true;
      if (r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)) return true;
      return r.ingredients.some((ing) =>
        productsMap.get(ing.productId)?.name.toLowerCase().includes(q)
      );
    });
  }, [recipes, query, filterBySlot, slotId, productsMap, preselectedRecipe]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = !q
      ? products
      : products.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            (p.brand && p.brand.toLowerCase().includes(q))
        );
    return [...list].sort((a, b) => {
      if (slotId === 'sweets') {
        const aSweet = a.category === 'sweets_snacks' ? 0 : 1;
        const bSweet = b.category === 'sweets_snacks' ? 0 : 1;
        if (aSweet !== bSweet) return aSweet - bSweet;
      }
      return a.name.localeCompare(b.name, 'pl');
    });
  }, [products, query, slotId]);

  const effectiveSelectedProduct = useMemo(() => {
    return (
      filteredProducts.find((p) => p.id === selectedProductId) ??
      filteredProducts[0] ??
      productsMap.get(selectedProductId) ??
      null
    );
  }, [filteredProducts, selectedProductId, productsMap]);

  const handlePickRecipe = (recipe: Recipe) => {
    onAddEntries(
      [
        {
          id: makeId('entry'),
          date,
          slotId,
          time: resolvedTime,
          kind: 'recipe',
          recipeId: recipe.id,
          servings,
          eaten: replacingEntry ? replacingEntry.eaten : true
        }
      ],
      replacingEntry?.id
    );
    onClose();
  };

  const handleAddProduct = () => {
    const prod = effectiveSelectedProduct;
    if (!prod || productGrams <= 0) return;
    onAddEntries(
      [
        {
          id: makeId('entry'),
          date,
          slotId,
          time: resolvedTime,
          kind: 'product',
          productId: prod.id,
          grams: productGrams,
          servings: 1,
          eaten: replacingEntry ? replacingEntry.eaten : true
        }
      ],
      replacingEntry?.id
    );
    onClose();
  };

  const handleAddQuick = (e: React.FormEvent) => {
    e.preventDefault();
    const kcal = Number(quickKcal) || 0;
    if (!quickTitle.trim() || kcal <= 0) return;
    onAddEntries(
      [
        {
          id: makeId('entry'),
          date,
          slotId,
          time: resolvedTime,
          kind: 'quick',
          customTitle: quickTitle.trim(),
          servings: 1,
          quickMacros: {
            kcal,
            protein: Number(quickProtein) || 0,
            fat: Number(quickFat) || 0,
            carbs: Number(quickCarbs) || 0
          },
          eaten: replacingEntry ? replacingEntry.eaten : true
        }
      ],
      replacingEntry?.id
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-[#F6F4EE] w-full max-w-md max-h-[92vh] rounded-t-[28px] sm:rounded-[28px] overflow-hidden flex flex-col shadow-2xl border border-[#E5E0D4]">
        <div className="flex items-center justify-between px-5 pt-4 pb-3 bg-white border-b border-[#EAE6DC]">
          <h2 className="text-base font-extrabold text-[#16231B]">
            {replacingEntry ? 'Zamień posiłek' : 'Zaplanuj / dodaj posiłek'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F2EFE8] flex items-center justify-center text-[#354039]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto">
          {/* Date & Slot */}
          <div className="bg-white rounded-2xl p-3 border border-[#EAE6DC] grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Dzień</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-2.5 py-1.5 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Posiłek</label>
              <select
                value={slotId}
                onChange={(e) => handleSlotChange(e.target.value)}
                className="fit-select w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-2.5 py-1.5 text-xs font-semibold"
              >
                {mealSlots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Mode tabs */}
          {!preselectedRecipe && (
            <div className="grid grid-cols-3 gap-1.5 bg-[#EAE7DF] p-1 rounded-2xl">
              {(
                [
                  ['recipe', 'Przepis'],
                  ['product', 'Produkt'],
                  ['quick', 'Szybkie kcal']
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMode(id)}
                  className={`py-2 rounded-xl text-xs font-bold transition ${
                    mode === id ? 'bg-[#124B38] text-white shadow-xs' : 'text-[#39443D]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {mode === 'recipe' && (
            <>
              {/* Servings selector */}
              <div className="bg-white rounded-2xl p-3 border border-[#EAE6DC] flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#2D3831]">Porcja:</span>
                <div className="flex items-center gap-1.5">
                  {[0.75, 1, 1.25, 1.5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setServings(s)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                        servings === s
                          ? 'bg-[#175941] text-white'
                          : 'bg-[#F2EFE8] text-[#354039]'
                      }`}
                    >
                      {formatPlNumber(s)}x
                    </button>
                  ))}
                </div>
              </div>

              {!preselectedRecipe && (
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#7A847E] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Szukaj przepisu, kodu lub składnika..."
                      className="w-full bg-white border border-[#DFDBD0] rounded-xl pl-9 pr-3 py-2 text-xs font-medium"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setFilterBySlot((v) => !v)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border ${
                      filterBySlot
                        ? 'bg-[#E3F3E8] border-[#B6DFC4] text-[#14533C]'
                        : 'bg-white border-[#DFDBD0] text-[#5C6660]'
                    }`}
                  >
                    {filterBySlot ? 'Pasujące' : 'Wszystkie'}
                  </button>
                </div>
              )}

              {!preselectedRecipe && !query.trim() && recentRecipes.length > 0 && (
                <div className="bg-white rounded-2xl p-2.5 border border-[#EAE6DC] space-y-1.5">
                  <div className="text-[11px] font-extrabold text-[#5C6660] flex items-center gap-1 px-0.5">
                    <Clock className="w-3 h-3 text-[#175941]" /> Ostatnio jedzone (1 klik)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recentRecipes.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => handlePickRecipe(r)}
                        className="px-2.5 py-1 rounded-xl bg-[#EEF5EE] hover:bg-[#E1EFE2] text-[#124B38] text-[11px] font-bold truncate max-w-full active:scale-95 transition"
                      >
                        + {r.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2 max-h-[44vh] overflow-y-auto pr-0.5">
                {filteredRecipes.length === 0 ? (
                  <div className="text-center py-6 text-xs text-[#6B746E]">
                    Brak przepisów dla wybranego filtra. Kliknij „Wszystkie”, aby zobaczyć pełną bazę.
                  </div>
                ) : (
                  filteredRecipes.map((r) => {
                    const m = calcRecipeMacros(r, productsMap);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => handlePickRecipe(r)}
                        className="w-full text-left bg-white hover:bg-[#FAF9F5] border border-[#EAE6DC] rounded-2xl p-2.5 flex items-center gap-3 transition active:scale-[0.99]"
                      >
                        <FoodAvatar src={r.image} alt={r.name} group={r.group} sizeClass="w-14 h-14" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#6E7771]">
                            <span>
                              {r.code} · {formatPrepLabel(r)}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-[#18221C] leading-snug">{r.name}</div>
                          <div className="text-xs text-[#3C4640] font-medium">
                            {formatPlNumber(m.kcal * servings)} kcal ·{' '}
                            {formatPlNumber(m.protein * servings, 1)} g białka
                          </div>
                        </div>
                        <span className="px-3 py-1.5 rounded-xl bg-[#124B38] text-white text-xs font-bold shrink-0">
                          Dodaj
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </>
          )}

          {mode === 'product' && (
            <div className="bg-white rounded-2xl p-4 border border-[#EAE6DC] space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#7A847E] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Szukaj produktu (np. skyr, banan, jajka)..."
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl pl-9 pr-3 py-2 text-xs font-medium"
                />
              </div>

              {!query.trim() && recentProducts.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-extrabold text-[#5C6660] flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#175941]" /> Ostatnio jedzone
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recentProducts.map(({ product, lastGrams }) => {
                      const isSelected = effectiveSelectedProduct?.id === product.id;
                      return (
                        <button
                          key={product.id}
                          type="button"
                          onClick={() => {
                            setSelectedProductId(product.id);
                            setProductGrams(lastGrams);
                          }}
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition active:scale-95 ${
                            isSelected
                              ? 'bg-[#124B38] text-white'
                              : 'bg-[#EEF5EE] text-[#124B38] hover:bg-[#E1EFE2]'
                          }`}
                        >
                          {product.name} ({lastGrams} g)
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="max-h-40 overflow-y-auto space-y-1 pr-0.5">
                {filteredProducts.length === 0 ? (
                  <div className="text-center py-4 text-xs text-[#6B746E]">
                    Brak produktu o tej nazwie.
                  </div>
                ) : (
                  filteredProducts.slice(0, 30).map((p) => {
                    const isSelected = effectiveSelectedProduct?.id === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedProductId(p.id);
                          const defG = p.defaultUnitGrams ?? p.packGrams ?? 100;
                          setProductGrams(defG);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition ${
                          isSelected
                            ? 'bg-[#EAF5EE] border-[#175941] text-[#124B38]'
                            : 'bg-[#FAF9F5] border-[#ECE8DF] text-[#1A241E] hover:bg-white'
                        }`}
                      >
                        <span className="font-bold truncate">{p.name}</span>
                        <span className="shrink-0 text-[11px] font-semibold text-[#5E6862]">
                          {Math.round(p.kcalPer100g)} kcal/100g
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-1.5 mb-1 flex-wrap">
                  <label className="text-xs font-bold text-[#2D3831]">Ilość (gramy)</label>
                  {(() => {
                    const p = effectiveSelectedProduct;
                    const unitGrams = p?.defaultUnitGrams;
                    const unitName = p?.defaultUnitName;
                    const packGrams = p?.packGrams;
                    return (
                      <div className="flex gap-1 flex-wrap justify-end">
                        {unitGrams && unitName
                          ? [1, 2, 3].map((cnt) => (
                              <button
                                key={cnt}
                                type="button"
                                onClick={() => setProductGrams(cnt * unitGrams)}
                                className="px-2 py-0.5 rounded-md bg-[#EFECE3] text-[11px] font-bold text-[#2C3630]"
                              >
                                {cnt} {unitName} ({cnt * unitGrams}g)
                              </button>
                            ))
                          : null}
                        {packGrams && packGrams !== unitGrams && (
                          <button
                            type="button"
                            onClick={() => setProductGrams(packGrams)}
                            className="px-2 py-0.5 rounded-md bg-[#EBF4EE] text-[11px] font-bold text-[#124B38]"
                          >
                            1 opak. ({packGrams}g)
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>
                <NumericInput
                  min={1}
                  value={productGrams}
                  onChange={(next) => setProductGrams(next)}
                  aria-label="Gramatura produktu"
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-sm font-bold"
                />
              </div>
              {(() => {
                const p = effectiveSelectedProduct;
                if (!p) return null;
                const m = calcProductMacros(p, productGrams);
                return (
                  <div className="text-xs text-[#3C4640] bg-[#F6F4EE] rounded-xl p-2.5 font-semibold">
                    {p.name}: {formatPlNumber(m.kcal)} kcal · B {formatPlNumber(m.protein, 1)}g · T{' '}
                    {formatPlNumber(m.fat, 1)}g · W {formatPlNumber(m.carbs, 1)}g
                  </div>
                );
              })()}
              <button
                type="button"
                disabled={!effectiveSelectedProduct}
                onClick={handleAddProduct}
                className="w-full py-2.5 rounded-xl bg-[#124B38] disabled:opacity-45 text-white text-xs font-bold"
              >
                {replacingEntry?.kind === 'product' ? 'Zapisz zmiany' : 'Dodaj produkt do dnia'}
              </button>
            </div>
          )}

          {mode === 'quick' && (
            <form
              onSubmit={handleAddQuick}
              className="bg-white rounded-2xl p-4 border border-[#EAE6DC] space-y-3"
            >
              <div>
                <label className="block text-xs font-bold text-[#2D3831] mb-1">
                  Nazwa (np. Kawa z mlekiem, Obiad na mieście)
                </label>
                <input
                  type="text"
                  required
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder="Wpisz nazwę posiłku..."
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-semibold"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Kalorie (kcal) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={quickKcal}
                    onChange={(e) => setQuickKcal(e.target.value)}
                    placeholder="np. 450"
                    className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Białko (g)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={quickProtein}
                    onChange={(e) => setQuickProtein(e.target.value)}
                    placeholder="np. 30"
                    className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Tłuszcze (g)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={quickFat}
                    onChange={(e) => setQuickFat(e.target.value)}
                    placeholder="np. 15"
                    className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Węglowodany (g)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={quickCarbs}
                    onChange={(e) => setQuickCarbs(e.target.value)}
                    placeholder="np. 45"
                    className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-bold"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#124B38] text-white text-xs font-bold"
              >
                {replacingEntry?.kind === 'quick' ? 'Zapisz zmiany' : 'Dodaj szybki wpis'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
