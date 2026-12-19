import React, { useState } from 'react';
import { Clock, Edit3, Flame, Plus, Sparkles, Trash2, Utensils, X } from 'lucide-react';
import { MealSlotConfig, PlannedMealEntry, Product, Recipe } from '../types';
import {
  calcProductMacros,
  calcRecipeMacros,
  formatPlNumber,
  formatPrepLabel,
  RECIPE_GROUP_LABELS,
  round2
} from '../utils/nutrition';
import { FoodAvatar } from './FoodAvatar';

interface RecipeDetailModalProps {
  recipe: Recipe;
  entry?: PlannedMealEntry;
  productsMap: Map<string, Product>;
  mealSlots: MealSlotConfig[];
  onClose: () => void;
  onUpdateServings?: (entryId: string, servings: number, time: string) => void;
  onDeleteEntry?: (entryId: string) => void;
  onSwapEntry?: (entry: PlannedMealEntry) => void;
  onEditRecipe?: (recipe: Recipe) => void;
  onAiEditRecipe?: (recipe: Recipe) => void;
  onPlanRecipe?: (recipe: Recipe) => void;
}

export const RecipeDetailModal: React.FC<RecipeDetailModalProps> = ({
  recipe,
  entry,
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
  const [servings, setServings] = useState<number>(entry ? entry.servings : 1);
  const [time, setTime] = useState<string>(entry ? entry.time : '13:30');

  const baseMacros = calcRecipeMacros(recipe, productsMap);
  const scaled = {
    kcal: round2(baseMacros.kcal * servings),
    protein: round2(baseMacros.protein * servings),
    fat: round2(baseMacros.fat * servings),
    carbs: round2(baseMacros.carbs * servings)
  };

  const slotNames = recipe.mealTypes
    .map((id) => mealSlots.find((s) => s.id === id)?.name)
    .filter(Boolean)
    .join(', ');

  const handleSaveEntryChanges = () => {
    if (entry && onUpdateServings) {
      onUpdateServings(entry.id, servings, time);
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
              <h2 className="text-lg font-extrabold text-[#16231B] leading-snug">{recipe.name}</h2>
              <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-[#5E6862]">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#175941]" />
                  {formatPrepLabel(recipe, entry?.batchDayIndex, entry?.batchTotalDays)}
                </span>
                <span>·</span>
                <span>{recipe.sourceKind === 'homemade' ? 'Domowe' : 'Gotowiec'}</span>
              </div>
              {entry?.batchTotalDays && entry.batchTotalDays > 1 && (
                <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full bg-[#DCF4C6] text-[#1A5632] text-[11px] font-bold">
                  Gotowanie na kilka dni: Dzień {entry.batchDayIndex} z {entry.batchTotalDays}
                </span>
              )}
            </div>
          </div>

          {/* Macro summary */}
          <div className="bg-[#124B38] text-white rounded-2xl p-3.5 grid grid-cols-4 gap-2 text-center">
            <div>
              <div className="text-[11px] text-white/75 flex items-center justify-center gap-0.5">
                <Flame className="w-3 h-3 text-[#A8E870]" /> Kcal
              </div>
              <div className="text-base font-extrabold">{formatPlNumber(scaled.kcal, 0)}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#A8E870]">Białko</div>
              <div className="text-base font-bold">{formatPlNumber(scaled.protein, 1)} g</div>
            </div>
            <div>
              <div className="text-[11px] text-[#F2A663]">Tłuszcze</div>
              <div className="text-base font-bold">{formatPlNumber(scaled.fat, 1)} g</div>
            </div>
            <div>
              <div className="text-[11px] text-[#B395F6]">Węgle</div>
              <div className="text-base font-bold">{formatPlNumber(scaled.carbs, 1)} g</div>
            </div>
          </div>

          {/* Portion & time control */}
          <div className="bg-white rounded-2xl p-3.5 border border-[#EAE6DC] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#2D3831]">Wielkość porcji (mnożnik)</span>
              <div className="flex items-center gap-1.5">
                {[0.5, 0.75, 1, 1.25, 1.5, 2].map((val) => (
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
            {entry && (
              <div className="flex items-center justify-between pt-2 border-t border-[#F0ECE2]">
                <label className="text-xs font-bold text-[#2D3831]" htmlFor="meal-time-edit">
                  Godzina posiłku
                </label>
                <input
                  id="meal-time-edit"
                  type="time"
                  value={time.length === 4 ? `0${time}` : time}
                  onChange={(e) => setTime(e.target.value.replace(/^0/, ''))}
                  className="bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-1 text-xs font-bold text-[#1A241E]"
                />
              </div>
            )}
          </div>

          {/* Ingredients */}
          <div className="bg-white rounded-2xl p-4 border border-[#EAE6DC]">
            <h3 className="text-sm font-extrabold text-[#16231B] mb-2.5 flex items-center gap-1.5">
              <Utensils className="w-4 h-4 text-[#175941]" />
              Składniki ({recipe.ingredients.length})
            </h3>
            {recipe.ingredients.length === 0 ? (
              <p className="text-xs text-[#6B746E]">
                Przepis z ręcznie wpisanym makro (bez rozbicia na składniki).
              </p>
            ) : (
              <ul className="divide-y divide-[#F2EFE7]">
                {recipe.ingredients.map((ing, idx) => {
                  const prod = productsMap.get(ing.productId);
                  const grams = round2(ing.grams * servings);
                  const m = prod ? calcProductMacros(prod, grams) : null;
                  return (
                    <li key={`${ing.productId}_${idx}`} className="py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-semibold text-[#1E2822] truncate">
                          {prod ? prod.name : 'Nieznany produkt'}
                        </div>
                        {m && (
                          <div className="text-[11px] text-[#78827C]">
                            {formatPlNumber(m.kcal, 0)} kcal · B {formatPlNumber(m.protein, 1)}g
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[13px] font-bold text-[#14533C]">
                          {formatPlNumber(grams, 0)} g
                        </div>
                        {ing.unitLabel && servings === 1 && (
                          <div className="text-[11px] text-[#78827C]">{ing.unitLabel}</div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Steps */}
          {recipe.steps.length > 0 && (
            <div className="bg-white rounded-2xl p-4 border border-[#EAE6DC]">
              <h3 className="text-sm font-extrabold text-[#16231B] mb-2.5">Przygotowanie</h3>
              <ol className="space-y-2.5">
                {recipe.steps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-[13.5px] text-[#2C3630] leading-relaxed">
                    <span className="w-5 h-5 rounded-full bg-[#E6F2EC] text-[#14533C] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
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
                Zapisz porcję / godzinę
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
