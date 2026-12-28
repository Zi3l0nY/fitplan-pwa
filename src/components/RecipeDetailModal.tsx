import React, { useMemo, useState } from 'react';
import {
  ChefHat,
  Clock,
  Edit3,
  Flame,
  PackageCheck,
  Plus,
  Sparkles,
  Trash2,
  Utensils,
  X
} from 'lucide-react';
import { MealSlotConfig, PlannedMealEntry, Product, Recipe } from '../types';
import {
  calcBatchPerDayMacros,
  calcProductMacros,
  formatPlNumber,
  formatPrepLabel,
  formatScaledUnitHint,
  isRecipeBatchCookable,
  RECIPE_GROUP_LABELS,
  resolveRecipeBatchIngredients
} from '../utils/nutrition';
import { FoodAvatar } from './FoodAvatar';

interface RecipeDetailModalProps {
  recipe: Recipe;
  entry?: PlannedMealEntry;
  initialServings?: number;
  productsMap: Map<string, Product>;
  mealSlots: MealSlotConfig[];
  onClose: () => void;
  onUpdateServings?: (
    entryId: string,
    servings: number,
    snapToPacks?: boolean,
    applyToBatch?: boolean
  ) => void;
  onDeleteEntry?: (entryId: string) => void;
  onSwapEntry?: (entry: PlannedMealEntry) => void;
  onEditRecipe?: (recipe: Recipe) => void;
  onAiEditRecipe?: (recipe: Recipe) => void;
  onPlanRecipe?: (recipe: Recipe) => void;
}

export const RecipeDetailModal: React.FC<RecipeDetailModalProps> = ({
  recipe,
  entry,
  initialServings,
  productsMap,
  mealSlots,
  onClose,
  onUpdateServings,
  onDeleteEntry,
  onSwapEntry,
  onEditRecipe,
  onAiEditRecipe,
  onPlanRecipe
}) => {
  const [servings, setServings] = useState<number>(
    entry ? entry.servings : initialServings && initialServings > 0 ? initialServings : 1
  );
  const [snapToPacks, setSnapToPacks] = useState<boolean>(entry?.snapToPacks !== false);

  const batchCookable = isRecipeBatchCookable(recipe);

  // Batch cooking mode ONLY applies to batch-cookable dishes (e.g. lunches cooked for 2-3 days),
  // never to fresh daily meals like toast, eggs, or sandwiches.
  const initialBatchDays = batchCookable
    ? entry?.batchTotalDays && entry.batchTotalDays > 1
      ? entry.batchTotalDays
      : !entry && recipe.defaultBatchDays && recipe.defaultBatchDays > 1
        ? recipe.defaultBatchDays
        : 1
    : 1;
  const [previewBatchDays, setPreviewBatchDays] = useState<number>(initialBatchDays);
  const effectiveBatchDays = batchCookable
    ? entry
      ? entry.batchTotalDays && entry.batchTotalDays > 1
        ? entry.batchTotalDays
        : 1
      : previewBatchDays
    : 1;

  // On Day 1 of a multi-day batch (or when previewing multi-day), default to showing full cooking batch
  // On Day 2+, default to showing single-day serving (reheating/serving)
  const [viewMode, setViewMode] = useState<'batch' | 'single'>(() => {
    if (effectiveBatchDays > 1 && (!entry || (entry.batchDayIndex ?? 1) === 1)) {
      return 'batch';
    }
    return 'single';
  });

  const isBatchView = effectiveBatchDays > 1 && viewMode === 'batch';

  const resolvedIngredients = useMemo(
    () =>
      resolveRecipeBatchIngredients(
        recipe,
        productsMap,
        servings,
        effectiveBatchDays,
        snapToPacks
      ),
    [recipe, productsMap, servings, effectiveBatchDays, snapToPacks]
  );

  const hasPackableIngredients = useMemo(
    () => resolvedIngredients.some((item) => Boolean(item.product?.packGrams)),
    [resolvedIngredients]
  );

  const snappedCount = useMemo(
    () => resolvedIngredients.filter((item) => item.snappedToPack).length,
    [resolvedIngredients]
  );

  const scaledPerDay = useMemo(
    () =>
      calcBatchPerDayMacros(
        recipe,
        productsMap,
        servings,
        effectiveBatchDays,
        snapToPacks
      ),
    [recipe, productsMap, servings, effectiveBatchDays, snapToPacks]
  );

  const slotNames = recipe.mealTypes
    .map((id) => mealSlots.find((s) => s.id === id)?.name)
    .filter(Boolean)
    .join(', ');

  const handleSaveEntryChanges = () => {
    if (entry && onUpdateServings) {
      onUpdateServings(
        entry.id,
        servings,
        snapToPacks,
        Boolean(batchCookable && entry.batchGroupId)
      );
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-[#F6F4EE] w-full max-w-md max-h-[90vh] rounded-t-[28px] sm:rounded-[28px] overflow-hidden flex flex-col shadow-2xl border border-[#E5E0D4]">
        {/* Top bar */}
        <div className="flex items-center justify-between px-5 pt-4 pb-3 bg-white border-b border-[#EAE6DC]">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-[#124B38] text-white text-xs font-bold">
              {recipe.code}
            </span>
            <span className="text-xs font-medium text-[#6B746E]">
              {slotNames || RECIPE_GROUP_LABELS[recipe.group]}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F2EFE8] flex items-center justify-center text-[#354039]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto px-5 py-4 space-y-4">
          <div className="flex items-start gap-3.5">
            <FoodAvatar src={recipe.image} alt={recipe.name} group={recipe.group} sizeClass="w-20 h-20" />
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-extrabold text-[#16231B] leading-snug break-words">
                {recipe.name}
              </h2>
              <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-[#5E6862]">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#175941]" />
                  {formatPrepLabel(recipe, entry?.batchDayIndex, entry?.batchTotalDays)}
                </span>
                <span>·</span>
                <span>{recipe.sourceKind === 'homemade' ? 'Domowe' : 'Gotowiec'}</span>
              </div>
              {batchCookable && entry?.batchTotalDays && entry.batchTotalDays > 1 && (
                <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full bg-[#DCF4C6] text-[#1A5632] text-[11px] font-bold">
                  Gotowanie na {entry.batchTotalDays} dni · Dzień {entry.batchDayIndex} z {entry.batchTotalDays}
                </span>
              )}
            </div>
          </div>

          {/* Macro summary (always clearly per 1 day / 1 portion) */}
          <div className="bg-[#124B38] text-white rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-white/75 px-0.5">
              <span>Wartości na 1 dzień (1 porcja)</span>
              {effectiveBatchDays > 1 && snapToPacks && snappedCount > 0 && (
                <span className="text-[#A8E870] font-semibold">po dopasowaniu paczek</span>
              )}
            </div>
            <div className="grid grid-cols-4 gap-2 text-center">
              <div>
                <div className="text-[11px] text-white/75 flex items-center justify-center gap-0.5">
                  <Flame className="w-3 h-3 text-[#A8E870]" /> Kcal
                </div>
                <div className="text-base font-extrabold">{formatPlNumber(scaledPerDay.kcal, 0)}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#A8E870]">Białko</div>
                <div className="text-base font-bold">{formatPlNumber(scaledPerDay.protein, 1)} g</div>
              </div>
              <div>
                <div className="text-[11px] text-[#F2A663]">Tłuszcze</div>
                <div className="text-base font-bold">{formatPlNumber(scaledPerDay.fat, 1)} g</div>
              </div>
              <div>
                <div className="text-[11px] text-[#B395F6]">Węgle</div>
                <div className="text-base font-bold">{formatPlNumber(scaledPerDay.carbs, 1)} g</div>
              </div>
            </div>
          </div>

          {/* Portion & batch days preview */}
          <div className="bg-white rounded-2xl p-3.5 border border-[#EAE6DC] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#2D3831]">Porcja dzienna (mnożnik)</span>
              <div className="flex items-center gap-1 flex-wrap justify-end">
                {Array.from(new Set([0.5, 0.75, 1, 1.25, 1.5, 2, servings]))
                  .sort((a, b) => a - b)
                  .map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setServings(val)}
                    className={`px-2 py-1 rounded-lg text-xs font-bold transition ${
                      servings === val
                        ? 'bg-[#124B38] text-white'
                        : 'bg-[#F2EFE8] text-[#354039] hover:bg-[#E6E2D7]'
                    }`}
                  >
                    {formatPlNumber(val)}x
                  </button>
                ))}
              </div>
            </div>

            {/* Preview batch days when opened from Recipes library (only for batch-cookable dishes) */}
            {!entry && batchCookable && (
              <div className="flex items-center justify-between pt-2 border-t border-[#F0ECE2]">
                <span className="text-xs font-bold text-[#2D3831]">Podgląd gotowania na</span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => {
                        setPreviewBatchDays(days);
                        setViewMode(days > 1 ? 'batch' : 'single');
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                        previewBatchDays === days
                          ? 'bg-[#124B38] text-white'
                          : 'bg-[#F2EFE8] text-[#354039] hover:bg-[#E6E2D7]'
                      }`}
                    >
                      {days === 1 ? '1 dzień' : `${days} dni`}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Ingredients */}
          <div className="bg-white rounded-2xl p-4 border border-[#EAE6DC] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#16231B] flex items-center gap-1.5">
                <Utensils className="w-4 h-4 text-[#175941]" />
                Składniki ({recipe.ingredients.length})
              </h3>
              {effectiveBatchDays > 1 && (
                <span className="text-[11px] font-bold text-[#175941] bg-[#E8F4EC] px-2 py-0.5 rounded-full">
                  {isBatchView ? `Całość na ${effectiveBatchDays} dni` : 'Na 1 dzień'}
                </span>
              )}
            </div>

            {/* Batch vs Single Day Switcher */}
            {effectiveBatchDays > 1 && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-1.5 bg-[#F2EFE8] p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setViewMode('batch')}
                    className={`py-1.5 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
                      isBatchView
                        ? 'bg-[#124B38] text-white shadow-sm'
                        : 'text-[#445049] hover:text-[#16231B]'
                    }`}
                  >
                    <ChefHat className="w-3.5 h-3.5" />
                    Gotowanie ({effectiveBatchDays} dni)
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('single')}
                    className={`py-1.5 px-2 rounded-lg text-xs font-bold transition ${
                      !isBatchView
                        ? 'bg-[#124B38] text-white shadow-sm'
                        : 'text-[#445049] hover:text-[#16231B]'
                    }`}
                  >
                    Podanie (1 porcja)
                  </button>
                </div>

                {/* Smart full-pack rounding toggle */}
                {hasPackableIngredients && (
                  <button
                    type="button"
                    onClick={() => setSnapToPacks((prev) => !prev)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition ${
                      snapToPacks
                        ? 'bg-[#EDF7E8] border-[#C6E4B8] text-[#164A2C]'
                        : 'bg-[#F8F6F1] border-[#E6E1D6] text-[#56615A]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <PackageCheck className="w-4 h-4 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold leading-tight">
                          Pełne paczki (bez otwartych resztek)
                        </div>
                        <div className="text-[11px] opacity-80 leading-snug">
                          {snapToPacks
                            ? 'Zaokrągla paczkowane produkty (np. mrożonki 750 g) do pełnych opakowań'
                            : 'Wyłączone — pokazuje dokładne gramatury matematyczne'}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-full text-[10.5px] font-extrabold ${
                        snapToPacks ? 'bg-[#124B38] text-[#A8E870]' : 'bg-[#DDD8CC] text-[#4A554E]'
                      }`}
                    >
                      {snapToPacks ? 'WŁ.' : 'WYŁ.'}
                    </span>
                  </button>
                )}
              </div>
            )}

            {recipe.ingredients.length === 0 ? (
              <p className="text-xs text-[#6B746E]">
                Przepis z ręcznie wpisanym makro (bez rozbicia na składniki).
              </p>
            ) : (
              <ul className="divide-y divide-[#F2EFE7]">
                {resolvedIngredients.map((ing, idx) => {
                  const prod = ing.product;
                  const displayGrams = isBatchView ? ing.batchGrams : ing.perDayGrams;
                  const m = prod ? calcProductMacros(prod, displayGrams) : null;
                  const unitHint = !isBatchView && !ing.snappedToPack
                    ? formatScaledUnitHint(prod, displayGrams, ing.unitLabel, servings)
                    : undefined;
                  return (
                    <li
                      key={`${ing.productId}_${idx}`}
                      className="py-2.5 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-semibold text-[#1E2822] leading-snug break-words">
                          {prod ? prod.name : 'Nieznany produkt'}
                        </div>
                        {m && (
                          <div className="text-[11px] text-[#78827C] mt-0.5">
                            {formatPlNumber(m.kcal, 0)} kcal · B {formatPlNumber(m.protein, 1)}g
                            {isBatchView && (
                              <span className="text-[#175941] font-semibold">
                                {' '}· ({formatPlNumber(ing.perDayGrams, 0)} g / dzień)
                              </span>
                            )}
                          </div>
                        )}
                        {isBatchView && ing.packCount && ing.packName && (
                          <div className="mt-1 inline-flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-md bg-[#E6F4DF] text-[#17522E] text-[10.5px] font-bold">
                              {ing.packCount} × {ing.packName}
                            </span>
                            {ing.snappedToPack && (
                              <span className="text-[10.5px] text-[#78827C]">
                                (dopasowano z {formatPlNumber(ing.rawBatchGrams, 0)} g)
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[13.5px] font-extrabold text-[#14533C]">
                          {formatPlNumber(displayGrams, 0)} g
                        </div>
                        {unitHint && (
                          <div className="text-[11.5px] font-medium text-[#5E6862]">{unitHint}</div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Portioning guide box for multi-day meals */}
            {effectiveBatchDays > 1 && (
              <div className="rounded-xl bg-[#F5F9F2] border border-[#D8EBD0] p-3 text-xs text-[#22432D] leading-relaxed">
                {isBatchView ? (
                  <>
                    <div className="font-extrabold text-[#124B38] mb-0.5">
                      Jak podzielić po ugotowaniu?
                    </div>
                    Ugotuj powyższą całość na raz. Po ugotowaniu podziel gotowe danie równo na{' '}
                    <strong>{effectiveBatchDays} porcje</strong> (po 1/{effectiveBatchDays} garnka
                    lub patelni do pudełek). Sosy i dodatki na zimno (np. jogurt, ketchup, świeże
                    warzywa) dokładaj codziennie na świeżo — ich porcję dzienną sprawdzisz w
                    zakładce <strong>„Podanie (1 porcja)”</strong>.
                  </>
                ) : (
                  <>
                    <div className="font-extrabold text-[#124B38] mb-0.5">
                      Porcja do podania na 1 dzień (1/{effectiveBatchDays} całości)
                    </div>
                    {entry?.batchDayIndex && entry.batchDayIndex > 1
                      ? `To Dzień ${entry.batchDayIndex} z ${effectiveBatchDays} — wyjmij 1 z ${effectiveBatchDays} przygotowanych wcześniej porcji, podgrzej i dołóż świeże dodatki w powyższej ilości.`
                      : `Powyżej widzisz ilość na 1 talerz. Żeby zobaczyć ile wrzucić łącznie do garnka na ${effectiveBatchDays} dni, przełącz na „Gotowanie (${effectiveBatchDays} dni)”.`}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Steps */}
          {recipe.steps.length > 0 && (
            <div className="bg-white rounded-2xl p-4 border border-[#EAE6DC]">
              <h3 className="text-sm font-extrabold text-[#16231B] mb-2.5">
                Przygotowanie krok po kroku
              </h3>
              <ol className="space-y-3">
                {recipe.steps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-[13.5px] text-[#2C3630] leading-relaxed">
                    <span className="w-5 h-5 rounded-full bg-[#E6F2EC] text-[#14533C] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span className="break-words">{step}</span>
                  </li>
                ))}
              </ol>
              {recipe.notes && (
                <div className="mt-3 pt-3 border-t border-[#F0ECE2] text-xs text-[#546159] leading-relaxed">
                  <strong className="text-[#175941]">Wskazówka:</strong> {recipe.notes}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="p-4 bg-white border-t border-[#EAE6DC] flex flex-wrap items-center gap-2">
          {entry ? (
            <>
              {onDeleteEntry && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteEntry(entry.id);
                    onClose();
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" /> Usuń
                </button>
              )}
              {onSwapEntry && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSwapEntry(entry);
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-[#EFECE4] text-[#26302A] text-xs font-bold"
                >
                  Zamień danie
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveEntryChanges}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#124B38] text-white text-xs font-bold text-center"
              >
                {batchCookable && entry.batchGroupId ? 'Zapisz (dla całej serii)' : 'Zapisz porcję'}
              </button>
            </>
          ) : (
            <>
              {onEditRecipe && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditRecipe(recipe);
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-[#EFECE4] text-[#26302A] text-xs font-bold flex items-center gap-1.5"
                >
                  <Edit3 className="w-4 h-4" /> Edytuj
                </button>
              )}
              {onAiEditRecipe && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAiEditRecipe(recipe);
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-[#E4F4E9] text-[#14533C] text-xs font-bold flex items-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4" /> AI
                </button>
              )}
              {onPlanRecipe && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPlanRecipe(recipe);
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#124B38] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Dodaj do jadłospisu
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
