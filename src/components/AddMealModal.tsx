import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { MealSlotConfig, PlannedMealEntry, Product, Recipe } from '../types';
import {
  addDaysISO,
  calcProductMacros,
  calcRecipeMacros,
  formatPlNumber,
  formatPrepLabel,
  makeId
} from '../utils/nutrition';
import { FoodAvatar } from './FoodAvatar';

interface AddMealModalProps {
  initialDate: string;
  initialSlotId?: string;
  replacingEntry?: PlannedMealEntry | null;
  preselectedRecipe?: Recipe | null;
  mealSlots: MealSlotConfig[];
  recipes: Recipe[];
  products: Product[];
  productsMap: Map<string, Product>;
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
  const [time, setTime] = useState(
    replacingEntry?.time ||
      enabledSlots.find((s) => s.id === defaultSlot)?.defaultTime ||
      '13:30'
  );
  const [mode, setMode] = useState<'recipe' | 'product' | 'quick'>('recipe');
  const [query, setQuery] = useState('');
  const [filterBySlot, setFilterBySlot] = useState(!preselectedRecipe);
  const [batchDays, setBatchDays] = useState<number | 'auto'>(
    preselectedRecipe?.defaultBatchDays && !replacingEntry
      ? preselectedRecipe.defaultBatchDays
      : 'auto'
  );
  const [servings, setServings] = useState<number>(replacingEntry?.servings || 1);

  // Single product state
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id || '');
  const [productGrams, setProductGrams] = useState<number>(100);

  // Quick macro state
  const [quickTitle, setQuickTitle] = useState('');
  const [quickKcal, setQuickKcal] = useState('');
  const [quickProtein, setQuickProtein] = useState('');
  const [quickFat, setQuickFat] = useState('');
  const [quickCarbs, setQuickCarbs] = useState('');

  const handleSlotChange = (nextSlot: string) => {
    setSlotId(nextSlot);
    const slotObj = mealSlots.find((s) => s.id === nextSlot);
    if (slotObj) setTime(slotObj.defaultTime);
  };

  const filteredRecipes = useMemo(() => {
    if (preselectedRecipe) return [preselectedRecipe];
    const q = query.trim().toLowerCase();
    return recipes.filter((r) => {
      if (filterBySlot && !r.mealTypes.includes(slotId)) return false;
      if (!q) return true;
      if (r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)) return true;
      return r.ingredients.some((ing) =>
        productsMap.get(ing.productId)?.name.toLowerCase().includes(q)
      );
    });
  }, [recipes, query, filterBySlot, slotId, productsMap, preselectedRecipe]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.brand && p.brand.toLowerCase().includes(q))
    );
  }, [products, query]);

  const resolveRecipeDays = (recipe: Recipe): number => {
    if (replacingEntry) return 1;
    const raw = batchDays === 'auto' ? (recipe.defaultBatchDays ?? 1) : batchDays;
    return Math.max(1, Math.min(5, raw));
  };

  const handlePickRecipe = (recipe: Recipe) => {
    const days = resolveRecipeDays(recipe);
    const batchGroupId = days > 1 ? makeId('batch') : undefined;
    const created: PlannedMealEntry[] = [];

    for (let i = 0; i < days; i++) {
      created.push({
        id: makeId('entry'),
        date: addDaysISO(date, i),
        slotId,
        time,
        kind: 'recipe',
        recipeId: recipe.id,
        servings,
        eaten: replacingEntry && i === 0 ? replacingEntry.eaten : false,
        batchGroupId,
        batchDayIndex: days > 1 ? i + 1 : undefined,
        batchTotalDays: days > 1 ? days : undefined
      });
    }
    onAddEntries(created, replacingEntry?.id);
    onClose();
  };

  const handleAddProduct = () => {
    const prod = productsMap.get(selectedProductId);
    if (!prod || productGrams <= 0) return;
    onAddEntries(
      [
        {
          id: makeId('entry'),
          date,
          slotId,
          time,
          kind: 'product',
          productId: prod.id,
          grams: productGrams,
          servings: 1,
          eaten: false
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
          time,
          kind: 'quick',
          customTitle: quickTitle.trim(),
          servings: 1,
          quickMacros: {
            kcal,
            protein: Number(quickProtein) || 0,
            fat: Number(quickFat) || 0,
            carbs: Number(quickCarbs) || 0
          },
          eaten: true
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
          {/* Date, Slot & Time */}
          <div className="bg-white rounded-2xl p-3 border border-[#EAE6DC] grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Dzień</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-2 py-1.5 text-xs font-semibold"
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
            <div>
              <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Godzina</label>
              <input
                type="time"
                value={time.length === 4 ? `0${time}` : time}
                onChange={(e) => setTime(e.target.value.replace(/^0/, ''))}
                className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-2 py-1.5 text-xs font-semibold"
              />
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
              {/* Batch cooking & servings */}
              <div className="bg-white rounded-2xl p-3 border border-[#EAE6DC] flex flex-wrap items-center justify-between gap-2">
                {!replacingEntry && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-[#2D3831]">Na ile dni:</span>
                    <button
                      type="button"
                      onClick={() => setBatchDays('auto')}
                      title="Automatycznie użyj liczby dni z przepisu (np. obiady na 2–3 dni)"
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                        batchDays === 'auto'
                          ? 'bg-[#124B38] text-white'
                          : 'bg-[#F2EFE8] text-[#354039]'
                      }`}
                    >
                      Auto
                    </button>
                    {[1, 2, 3, 4].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setBatchDays(d)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                          batchDays === d
                            ? 'bg-[#124B38] text-white'
                            : 'bg-[#F2EFE8] text-[#354039]'
                        }`}
                      >
                        {d}d
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-[#2D3831]">Porcja:</span>
                  {[0.75, 1, 1.25, 1.5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setServings(s)}
                      className={`px-2 py-1 rounded-lg text-xs font-bold ${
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

              <div className="space-y-2 max-h-[44vh] overflow-y-auto pr-0.5">
                {filteredRecipes.length === 0 ? (
                  <div className="text-center py-6 text-xs text-[#6B746E]">
                    Brak przepisów dla wybranego filtra. Kliknij „Wszystkie”, aby zobaczyć pełną bazę.
                  </div>
                ) : (
                  filteredRecipes.map((r) => {
                    const m = calcRecipeMacros(r, productsMap);
                    const effectiveDays = resolveRecipeDays(r);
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
                            {r.defaultBatchDays && r.defaultBatchDays > 1 && (
                              <span className="px-1.5 py-0.5 rounded-md bg-[#DCF4C6] text-[#1A5632] text-[10px] font-extrabold">
                                Na {r.defaultBatchDays} dni
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-bold text-[#18221C] leading-snug">{r.name}</div>
                          <div className="text-xs text-[#3C4640] font-medium">
                            {formatPlNumber(m.kcal * servings)} kcal ·{' '}
                            {formatPlNumber(m.protein * servings, 1)} g białka
                          </div>
                        </div>
                        <span className="px-3 py-1.5 rounded-xl bg-[#124B38] text-white text-xs font-bold shrink-0">
                          {!replacingEntry && effectiveDays > 1
                            ? `Dodaj (${effectiveDays}d)`
                            : 'Wybierz'}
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
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Szukaj produktu..."
                className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-medium"
              />
              <div>
                <label className="block text-xs font-bold text-[#2D3831] mb-1">Produkt</label>
                <select
                  value={selectedProductId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedProductId(nextId);
                    const p = productsMap.get(nextId);
                    if (p?.defaultUnitGrams) setProductGrams(p.defaultUnitGrams);
                  }}
                  className="fit-select w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2.5 text-xs font-semibold"
                >
                  {filteredProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.kcalPer100g} kcal / 100g)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-[#2D3831]">Ilość (gramy)</label>
                  {(() => {
                    const p = productsMap.get(selectedProductId);
                    const unitGrams = p?.defaultUnitGrams;
                    const unitName = p?.defaultUnitName;
                    if (!unitGrams || !unitName) return null;
                    return (
                      <div className="flex gap-1">
                        {[1, 2, 3].map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => setProductGrams(cnt * unitGrams)}
                            className="px-2 py-0.5 rounded-md bg-[#EFECE3] text-[11px] font-bold text-[#2C3630]"
                          >
                            {cnt} {unitName} ({cnt * unitGrams}g)
                          </button>
                        ))}
                      </div>
                    );
                  })()}
                </div>
                <input
                  type="number"
                  min={1}
                  value={productGrams}
                  onChange={(e) => setProductGrams(Number(e.target.value))}
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-sm font-bold"
                />
              </div>
              {(() => {
                const p = productsMap.get(selectedProductId);
                if (!p) return null;
                const m = calcProductMacros(p, productGrams);
                return (
                  <div className="text-xs text-[#3C4640] bg-[#F6F4EE] rounded-xl p-2.5 font-semibold">
                    Wyliczono: {formatPlNumber(m.kcal)} kcal · B {formatPlNumber(m.protein, 1)}g · T{' '}
                    {formatPlNumber(m.fat, 1)}g · W {formatPlNumber(m.carbs, 1)}g
                  </div>
                );
              })()}
              <button
                type="button"
                onClick={handleAddProduct}
                className="w-full py-2.5 rounded-xl bg-[#124B38] text-white text-xs font-bold"
              >
                Dodaj produkt do dnia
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
                Dodaj szybki wpis
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
