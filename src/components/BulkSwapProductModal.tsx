import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, Check, X } from 'lucide-react';
import { Product, Recipe } from '../types';
import { formatPlNumber } from '../utils/nutrition';

interface BulkSwapProductModalProps {
  recipes: Recipe[];
  products: Product[];
  productsMap: Map<string, Product>;
  onClose: () => void;
  onApplyBulkSwap: (updatedRecipes: Recipe[]) => void;
}

export const BulkSwapProductModal: React.FC<BulkSwapProductModalProps> = ({
  recipes,
  products,
  productsMap,
  onClose,
  onApplyBulkSwap
}) => {
  // Count how many recipes use each product
  const usageCountMap = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of recipes) {
      const seen = new Set<string>();
      for (const ing of r.ingredients) {
        if (!seen.has(ing.productId)) {
          seen.add(ing.productId);
          counts.set(ing.productId, (counts.get(ing.productId) ?? 0) + 1);
        }
      }
    }
    return counts;
  }, [recipes]);

  const usedProducts = useMemo(
    () =>
      products
        .filter((p) => (usageCountMap.get(p.id) ?? 0) > 0)
        .sort((a, b) => (usageCountMap.get(b.id) ?? 0) - (usageCountMap.get(a.id) ?? 0)),
    [products, usageCountMap]
  );

  const [fromProductId, setFromProductId] = useState<string>(usedProducts[0]?.id ?? '');
  const [toProductId, setToProductId] = useState<string>(
    products.find((p) => p.id !== usedProducts[0]?.id)?.id ?? products[0]?.id ?? ''
  );
  const [scaleMode, setScaleMode] = useState<'same_grams' | 'same_kcal' | 'same_protein'>(
    'same_grams'
  );
  const [excludedRecipeIds, setExcludedRecipeIds] = useState<Record<string, boolean>>({});

  const affectedRecipes = useMemo(
    () => recipes.filter((r) => r.ingredients.some((i) => i.productId === fromProductId)),
    [recipes, fromProductId]
  );

  const fromProd = productsMap.get(fromProductId);
  const toProd = productsMap.get(toProductId);

  const calcNewGrams = (oldGrams: number): number => {
    if (!fromProd || !toProd || scaleMode === 'same_grams') return oldGrams;
    if (scaleMode === 'same_kcal' && toProd.kcalPer100g > 0 && fromProd.kcalPer100g > 0) {
      return Math.max(5, Math.round((oldGrams * fromProd.kcalPer100g) / toProd.kcalPer100g));
    }
    if (scaleMode === 'same_protein' && toProd.proteinPer100g > 0 && fromProd.proteinPer100g > 0) {
      return Math.max(5, Math.round((oldGrams * fromProd.proteinPer100g) / toProd.proteinPer100g));
    }
    return oldGrams;
  };

  const selectedCount = affectedRecipes.filter((r) => !excludedRecipeIds[r.id]).length;

  const handleApply = () => {
    if (!fromProductId || !toProductId || fromProductId === toProductId) return;

    const affectedSet = new Set(
      affectedRecipes.filter((r) => !excludedRecipeIds[r.id]).map((r) => r.id)
    );

    const updated = recipes.map((recipe) => {
      if (!affectedSet.has(recipe.id)) return recipe;

      // Replace product & merge if target product already exists in the same recipe
      const mergedIngredients: typeof recipe.ingredients = [];
      for (const ing of recipe.ingredients) {
        if (ing.productId !== fromProductId) {
          mergedIngredients.push({ ...ing });
        } else {
          const nextGrams = calcNewGrams(ing.grams);
          mergedIngredients.push({
            productId: toProductId,
            grams: nextGrams,
            unitLabel: scaleMode === 'same_grams' ? ing.unitLabel : undefined
          });
        }
      }

      // Combine duplicate product entries in same recipe
      const deduped: typeof recipe.ingredients = [];
      for (const item of mergedIngredients) {
        const existing = deduped.find((d) => d.productId === item.productId);
        if (existing) {
          existing.grams += item.grams;
          existing.unitLabel = undefined;
        } else {
          deduped.push(item);
        }
      }

      return {
        ...recipe,
        ingredients: deduped
      };
    });

    onApplyBulkSwap(updated);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-[#F6F4EE] w-full max-w-md max-h-[90vh] rounded-t-[28px] sm:rounded-[28px] overflow-hidden flex flex-col shadow-2xl border border-[#E5E0D4]">
        <div className="flex items-center justify-between px-5 pt-4 pb-3 bg-white border-b border-[#EAE6DC]">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[#124B38] text-[#A8E870] flex items-center justify-center">
              <ArrowRightLeft className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-[#16231B]">
                Masowa podmiana produktu
              </h2>
              <p className="text-[11px] text-[#6B746E]">
                Zmień składnik w wielu przepisach jednym kliknięciem
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F2EFE8] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 overflow-y-auto">
          <div className="bg-white rounded-2xl p-3.5 border border-[#EAE6DC] space-y-3">
            <div>
              <label className="block text-[11px] font-bold text-[#6B746E] mb-1">
                1. Produkt do zastąpienia
              </label>
              <select
                value={fromProductId}
                onChange={(e) => {
                  setFromProductId(e.target.value);
                  setExcludedRecipeIds({});
                }}
                className="fit-select w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2.5 text-xs font-extrabold text-[#16231B]"
              >
                {usedProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (w {usageCountMap.get(p.id)} przepisach)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#6B746E] mb-1">
                2. Zamień na produkt
              </label>
              <select
                value={toProductId}
                onChange={(e) => setToProductId(e.target.value)}
                className="fit-select w-full bg-[#EAF5EE] border border-[#B6DFC4] rounded-xl px-3 py-2.5 text-xs font-extrabold text-[#14533C]"
              >
                {products
                  .filter((p) => p.id !== fromProductId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatPlNumber(p.kcalPer100g, 0)} kcal / B{' '}
                      {formatPlNumber(p.proteinPer100g, 1)}g)
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#6B746E] mb-1.5">
                3. Jak przeliczyć gramaturę?
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['same_grams', '1:1 (te same gramy)'],
                    ['same_kcal', 'Te same kcal'],
                    ['same_protein', 'To samo białko']
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setScaleMode(mode)}
                    className={`py-2 px-2 rounded-xl text-[11px] font-bold transition ${
                      scaleMode === mode
                        ? 'bg-[#124B38] text-white'
                        : 'bg-[#F2EFE8] text-[#354039]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Affected recipes preview */}
          <div className="bg-white rounded-2xl p-3.5 border border-[#EAE6DC] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#16231B]">
                Przepisy do aktualizacji ({selectedCount} z {affectedRecipes.length})
              </span>
            </div>

            {affectedRecipes.length === 0 ? (
              <p className="text-xs text-[#6B746E]">
                Żaden przepis nie używa wybranego składnika.
              </p>
            ) : (
              <ul className="divide-y divide-[#F2EFE8] max-h-56 overflow-y-auto">
                {affectedRecipes.map((rec) => {
                  const checked = !excludedRecipeIds[rec.id];
                  const ing = rec.ingredients.find((i) => i.productId === fromProductId);
                  const oldG = ing?.grams ?? 0;
                  const newG = calcNewGrams(oldG);
                  return (
                    <li key={rec.id} className="py-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExcludedRecipeIds((prev) => ({
                            ...prev,
                            [rec.id]: !prev[rec.id]
                          }))
                        }
                        className="w-full flex items-center justify-between gap-2 text-left"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                              checked
                                ? 'bg-[#175941] text-white'
                                : 'border border-[#B8B3A6] bg-white'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5 stroke-[2.8]" />}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#16231B] truncate">
                              {rec.code} · {rec.name}
                            </div>
                            <div className="text-[11px] text-[#6E7771]">
                              {oldG} g → <strong className="text-[#14533C]">{newG} g</strong>
                            </div>
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <div className="p-4 bg-white border-t border-[#EAE6DC]">
          <button
            type="button"
            disabled={selectedCount === 0 || !toProductId || fromProductId === toProductId}
            onClick={handleApply}
            className="w-full py-3 rounded-2xl bg-[#124B38] disabled:opacity-40 text-white text-xs font-extrabold"
          >
            Podmień produkt w {selectedCount} przepisach
          </button>
        </div>
      </div>
    </div>
  );
};
