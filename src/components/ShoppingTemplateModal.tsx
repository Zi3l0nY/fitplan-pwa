import React, { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  MealSlotConfig,
  Product,
  Recipe,
  ShoppingTemplate,
  ShoppingTemplateMeal
} from '../types';
import { computeTemplateSummary } from '../utils/fridge';
import { formatPlNumber, makeId } from '../utils/nutrition';

interface ShoppingTemplateModalProps {
  initialTemplate?: ShoppingTemplate | null;
  recipes: Recipe[];
  recipesMap: Map<string, Recipe>;
  productsMap: Map<string, Product>;
  mealSlots: MealSlotConfig[];
  targetKcal: number;
  onClose: () => void;
  onSave: (template: ShoppingTemplate) => void;
  onDelete?: (templateId: string) => void;
}

export const ShoppingTemplateModal: React.FC<ShoppingTemplateModalProps> = ({
  initialTemplate,
  recipes,
  recipesMap,
  productsMap,
  mealSlots,
  targetKcal,
  onClose,
  onSave,
  onDelete
}) => {
  const [name, setName] = useState(initialTemplate?.name ?? '');
  const [description, setDescription] = useState(initialTemplate?.description ?? '');
  const [days] = useState(initialTemplate?.days ?? 3);
  const [autoScaleToTarget, setAutoScaleToTarget] = useState<boolean>(
    initialTemplate?.autoScaleToTarget !== false
  );

  const availableSlots = useMemo(() => {
    const enabled = mealSlots.filter((s) => s.enabled && s.id !== 'sweets');
    return enabled.length > 0 ? enabled : mealSlots.filter((s) => s.id !== 'sweets');
  }, [mealSlots]);

  const nonSurpriseRecipes = useMemo(
    () =>
      recipes
        .filter((r) => !r.isSurprise)
        .sort((a, b) => a.code.localeCompare(b.code, 'pl')),
    [recipes]
  );

  const [meals, setMeals] = useState<ShoppingTemplateMeal[]>(() => {
    if (initialTemplate && initialTemplate.meals.length > 0) {
      return initialTemplate.meals.map((m) => ({ ...m }));
    }
    // Sensible default: 1 recipe row per enabled main slot for 3 days
    return availableSlots.slice(0, 3).map((slot) => {
      const match =
        nonSurpriseRecipes.find((r) => r.mealTypes.includes(slot.id)) ?? nonSurpriseRecipes[0];
      return {
        slotId: slot.id,
        recipeId: match?.id ?? '',
        days: 3,
        servings: 1
      };
    });
  });

  const draftTemplate: ShoppingTemplate = useMemo(
    () => ({
      id: initialTemplate?.id ?? makeId('tpl'),
      name: name.trim() || 'Nowy zestaw 3-dniowy',
      description: description.trim() || undefined,
      days,
      meals: meals.filter((m) => Boolean(m.recipeId)),
      autoScaleToTarget
    }),
    [initialTemplate?.id, name, description, days, meals, autoScaleToTarget]
  );

  const summary = useMemo(
    () => computeTemplateSummary(draftTemplate, recipesMap, productsMap, targetKcal),
    [draftTemplate, recipesMap, productsMap, targetKcal]
  );

  const handleAddMealRow = () => {
    const fallbackSlot = availableSlots[0]?.id ?? 'lunch';
    const fallbackRecipe = nonSurpriseRecipes[0]?.id ?? '';
    setMeals((prev) => [
      ...prev,
      { slotId: fallbackSlot, recipeId: fallbackRecipe, days: 3, servings: 1 }
    ]);
  };

  const handleUpdateMeal = (idx: number, patch: Partial<ShoppingTemplateMeal>) => {
    setMeals((prev) => prev.map((m, i) => (i === idx ? { ...m, ...patch } : m)));
  };

  const handleRemoveMeal = (idx: number) => {
    setMeals((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMeals = meals.filter((m) => Boolean(m.recipeId) && m.days > 0);
    if (!name.trim() || cleanMeals.length === 0) return;
    onSave({
      ...draftTemplate,
      name: name.trim(),
      description: description.trim() || undefined,
      meals: cleanMeals,
      updatedAt: Date.now()
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-[#F6F4EE] w-full max-w-md rounded-t-[26px] sm:rounded-[26px] max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-[#E5E0D5]">
        <div className="px-4 py-3.5 bg-white border-b border-[#EAE6DC] flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-[#16231B]">
              {initialTemplate ? 'Edytuj szablon (3 dni)' : 'Nowy szablon zakupów (3 dni)'}
            </h3>
            <p className="text-[11px] text-[#6B746E]">
              Dobierz dania — lista zakupów przeliczy się na pełne paczki.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="w-8 h-8 rounded-full bg-[#F2EFE8] flex items-center justify-center text-[#3D4740]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-4 space-y-4">
          <div className="bg-white rounded-[20px] p-3.5 border border-[#EAE6DC] space-y-2.5">
            <div>
              <label className="text-[11px] font-bold text-[#5E6862] block mb-1">
                Nazwa szablonu
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="np. Biedronka: Kurczak + Tortille"
                className="w-full px-3 py-2 rounded-xl border border-[#DFD9CC] bg-[#FAF8F3] text-xs font-semibold text-[#16231B]"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#5E6862] block mb-1">
                Krótki opis (opcjonalnie)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="np. Szybkie dania z air fryera, 0 resztek"
                className="w-full px-3 py-2 rounded-xl border border-[#DFD9CC] bg-[#FAF8F3] text-xs text-[#16231B]"
              />
            </div>
          </div>

          {/* Live stats preview */}
          <div className="bg-[#124B38] text-white rounded-[20px] p-3.5 space-y-2.5">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-[10px] text-[#C8DFD4] font-semibold">Średnio / dzień</div>
                <div className="text-sm font-extrabold">{summary.avgDailyMacros.kcal} kcal</div>
                <div className="text-[9.5px] text-[#A8E870] font-semibold">
                  cel: {Math.round(targetKcal)} kcal
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#C8DFD4] font-semibold">Białko / dzień</div>
                <div className="text-sm font-extrabold text-[#A8E870]">
                  {summary.avgDailyMacros.protein} g
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#C8DFD4] font-semibold">Zużycie paczek</div>
                <div className="text-sm font-extrabold">{summary.overallUtilizationPct}%</div>
              </div>
            </div>

            <label className="flex items-center justify-between gap-2 pt-2 border-t border-white/15 cursor-pointer">
              <span className="text-[11px] font-bold text-[#E6F2EC]">
                Auto-dopasuj porcje do celu ({Math.round(targetKcal)} kcal)
              </span>
              <input
                type="checkbox"
                checked={autoScaleToTarget}
                onChange={(e) => setAutoScaleToTarget(e.target.checked)}
                className="w-4 h-4 accent-[#A8E870] rounded cursor-pointer"
              />
            </label>
          </div>

          {/* Assigned dishes */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#16231B]">
                Przypisane dania ({meals.length})
              </span>
              <button
                type="button"
                onClick={handleAddMealRow}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EBF4EE] text-[#124B38] text-[11px] font-bold"
              >
                <Plus className="w-3.5 h-3.5" /> Dodaj danie
              </button>
            </div>

            {meals.map((meal, idx) => (
              <div
                key={idx}
                className="bg-white rounded-[18px] p-3 border border-[#EAE6DC] space-y-2"
              >
                <div className="flex items-center gap-2">
                  <select
                    value={meal.slotId}
                    onChange={(e) => handleUpdateMeal(idx, { slotId: e.target.value })}
                    className="px-2.5 py-1.5 rounded-xl border border-[#DFD9CC] bg-[#FAF8F3] text-[11px] font-bold text-[#16231B]"
                  >
                    {mealSlots.map((slot) => (
                      <option key={slot.id} value={slot.id}>
                        {slot.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={meal.days}
                    onChange={(e) => handleUpdateMeal(idx, { days: Number(e.target.value) })}
                    className="px-2.5 py-1.5 rounded-xl border border-[#DFD9CC] bg-[#FAF8F3] text-[11px] font-bold text-[#124B38]"
                  >
                    <option value={1}>1 dzień</option>
                    <option value={2}>2 dni</option>
                    <option value={3}>3 dni</option>
                  </select>

                  {autoScaleToTarget ? (
                    <span className="px-2 py-1 rounded-lg bg-[#EBF4EE] text-[#124B38] text-[10.5px] font-extrabold">
                      auto {formatPlNumber(summary.resolvedServings[idx] ?? 1, 2)}×
                    </span>
                  ) : (
                    <select
                      value={meal.servings ?? 1}
                      onChange={(e) =>
                        handleUpdateMeal(idx, { servings: Number(e.target.value) })
                      }
                      aria-label="Mnożnik porcji"
                      className="px-2 py-1.5 rounded-xl border border-[#DFD9CC] bg-[#FAF8F3] text-[11px] font-bold text-[#124B38]"
                    >
                      {[0.5, 0.75, 1, 1.15, 1.25, 1.35, 1.5, 1.75, 2].map((s) => (
                        <option key={s} value={s}>
                          {formatPlNumber(s, 2)}× porcji
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRemoveMeal(idx)}
                    aria-label="Usuń wiersz"
                    className="ml-auto p-1.5 rounded-lg text-[#9AA29C] hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <select
                  value={meal.recipeId}
                  onChange={(e) => handleUpdateMeal(idx, { recipeId: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-xl border border-[#DFD9CC] bg-[#FAF8F3] text-xs font-semibold text-[#16231B]"
                >
                  {nonSurpriseRecipes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.code} — {r.name}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-2">
            {initialTemplate && onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(initialTemplate.id);
                  onClose();
                }}
                className="px-3.5 py-2.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold"
              >
                Usuń
              </button>
            )}
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-[#124B38] text-white text-xs font-extrabold active:scale-[0.99] transition"
            >
              Zapisz szablon
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
