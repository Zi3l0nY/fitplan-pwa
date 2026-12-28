import React, { useMemo, useState } from 'react';
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Copy,
  Gift,
  Plus,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X
} from 'lucide-react';
import {
  MealSlotConfig,
  PlannedMealEntry,
  Product,
  Recipe,
  UserSettings
} from '../types';
import {
  addDaysISO,
  calcEntryMacros,
  calcRecipeMacros,
  fitDayServingsToTarget,
  formatPlNumber,
  formatPolishLongDate,
  formatPolishShortDay,
  formatPrepLabel,
  makeId,
  sumMacros
} from '../utils/nutrition';
import { FoodAvatar } from './FoodAvatar';

interface PlanViewProps {
  selectedDate: string;
  todayIso: string;
  onSelectDate: (iso: string) => void;
  onJumpToTodayView: (iso: string) => void;
  settings: UserSettings;
  entries: PlannedMealEntry[];
  recipes: Recipe[];
  recipesMap: Map<string, Recipe>;
  productsMap: Map<string, Product>;
  onOpenAddMeal: (slotId?: string) => void;
  onOpenEntryDetail: (entry: PlannedMealEntry) => void;
  onDeleteEntry: (entryId: string) => void;
  onClearDay: (iso: string) => void;
  onCopyDayToNext: (fromIso: string, toIso: string) => void;
  onReplaceRangeEntries: (datesToClear: string[], newEntries: PlannedMealEntry[]) => void;
  onOpenCateringMenu: () => void;
  onApplyDaySurprise: (iso: string, surpriseRecipe: Recipe) => void;
}

export const PlanView: React.FC<PlanViewProps> = ({
  selectedDate,
  todayIso,
  onSelectDate,
  onJumpToTodayView,
  settings,
  entries,
  recipes,
  recipesMap,
  productsMap,
  onOpenAddMeal,
  onOpenEntryDetail,
  onDeleteEntry,
  onClearDay,
  onCopyDayToNext,
  onReplaceRangeEntries,
  onOpenCateringMenu,
  onApplyDaySurprise
}) => {
  const [weekAnchor, setWeekAnchor] = useState(selectedDate);
  const [autoModalOpen, setAutoModalOpen] = useState(false);
  const [surprisePickerOpen, setSurprisePickerOpen] = useState(false);
  const [confirmClearDay, setConfirmClearDay] = useState(false);
  const [autoDays, setAutoDays] = useState(3);
  const [lunchBatchDays, setLunchBatchDays] = useState(3);

  const weekDays = useMemo(() => {
    // 7 days starting from weekAnchor - 1 day for easy forward planning
    return Array.from({ length: 7 }, (_, i) => addDaysISO(weekAnchor, i));
  }, [weekAnchor]);

  const activeSlots = useMemo(() => {
    const en = settings.mealSlots.filter((s) => s.enabled);
    return en.length > 0 ? en : settings.mealSlots;
  }, [settings.mealSlots]);

  const slotMap = useMemo(() => {
    const m = new Map<string, MealSlotConfig>();
    settings.mealSlots.forEach((s) => m.set(s.id, s));
    return m;
  }, [settings.mealSlots]);

  const dayEntries = useMemo(
    () =>
      entries
        .filter((e) => e.date === selectedDate)
        .sort((a, b) => {
          const padA = a.time.length === 4 ? `0${a.time}` : a.time;
          const padB = b.time.length === 4 ? `0${b.time}` : b.time;
          return padA.localeCompare(padB);
        }),
    [entries, selectedDate]
  );

  const dayMacros = useMemo(
    () => sumMacros(dayEntries.map((e) => calcEntryMacros(e, recipesMap, productsMap))),
    [dayEntries, recipesMap, productsMap]
  );

  const handleGeneratePlan = () => {
    const plannerRecipes = recipes.filter(
      (r) => r.inPlanner && !r.isSurprise && r.group !== 'niespodzianki'
    );
    if (plannerRecipes.length === 0) return;

    const dates: string[] = Array.from({ length: autoDays }, (_, i) =>
      addDaysISO(selectedDate, i)
    );
    const generated: PlannedMealEntry[] = [];

    // Pre-pick multi-day lunch blocks so user cooks once for 2-3 days
    const lunchSlot = activeSlots.find((s) => s.id === 'lunch');
    const lunchCandidates = plannerRecipes.filter((r) => r.mealTypes.includes('lunch'));
    const usedLunchByDay = new Map<
      number,
      { recipe: Recipe; batchId?: string; idx?: number; total?: number }
    >();
    const chosenProductIds = new Set<string>();
    const usedRecipeIds = new Set<string>();

    if (lunchSlot && lunchCandidates.length > 0) {
      let dayCursor = 0;
      let rot = Math.floor(Math.random() * lunchCandidates.length);
      while (dayCursor < autoDays) {
        const span = Math.min(lunchBatchDays, autoDays - dayCursor);
        const picked = lunchCandidates[rot % lunchCandidates.length];
        rot++;
        usedRecipeIds.add(picked.id);
        picked.ingredients.forEach((ing) => chosenProductIds.add(ing.productId));
        const batchId = span > 1 ? makeId('batch') : undefined;
        for (let b = 0; b < span; b++) {
          usedLunchByDay.set(dayCursor + b, {
            recipe: picked,
            batchId,
            idx: span > 1 ? b + 1 : undefined,
            total: span > 1 ? span : undefined
          });
        }
        dayCursor += span;
      }
    }

    // Zero-waste picker for non-lunch slots: repeat recipes in 2-3 day blocks & prefer shared ingredients,
    // while strictly preventing the same recipe from appearing in two different slots on the same day.
    const slotRecipeByDay = new Map<string, Recipe[]>();
    const randomOffset = Math.floor(Math.random() * 100);

    activeSlots.forEach((slot, sIdx) => {
      if (slot.id === 'lunch') return;
      const candidates = plannerRecipes.filter((r) => r.mealTypes.includes(slot.id));
      const basePool = candidates.length > 0 ? candidates : plannerRecipes;
      const pickedPerDay: Recipe[] = [];

      let dayCursor = 0;
      let blockIdx = 0;
      while (dayCursor < autoDays) {
        // 2-day blocks (or 3 days when autoDays === 3 and only 1 day would remain) to finish opened packs
        const remaining = autoDays - dayCursor;
        const span = remaining === 3 ? 3 : Math.min(2, remaining);

        // Strictly exclude recipes already assigned to another slot on any day in this block
        const sameDayUsedIds = new Set<string>();
        for (let b = 0; b < span; b++) {
          const d = dayCursor + b;
          const lunchInfo = usedLunchByDay.get(d);
          if (lunchInfo) sameDayUsedIds.add(lunchInfo.recipe.id);
          slotRecipeByDay.forEach((arr) => {
            if (arr[d]) sameDayUsedIds.add(arr[d].id);
          });
        }
        const distinctPool = basePool.filter((r) => !sameDayUsedIds.has(r.id));
        const pool = distinctPool.length > 0 ? distinctPool : basePool;

        const scored = pool.map((rec, idx) => {
          let overlapScore = 0;
          for (const ing of rec.ingredients) {
            if (chosenProductIds.has(ing.productId)) {
              const prod = productsMap.get(ing.productId);
              overlapScore += prod?.packGrams ? 3 : 1;
            }
          }
          const alreadyUsedPenalty = usedRecipeIds.has(rec.id) ? -100 : 0;
          const tieBreaker = ((idx + randomOffset + sIdx * 3 + blockIdx * 5) % pool.length) * 0.01;
          return { rec, score: overlapScore + alreadyUsedPenalty + tieBreaker };
        });
        scored.sort((a, b) => b.score - a.score);
        const picked = scored[0].rec;
        usedRecipeIds.add(picked.id);
        picked.ingredients.forEach((ing) => chosenProductIds.add(ing.productId));

        for (let b = 0; b < span; b++) {
          pickedPerDay.push(picked);
        }
        dayCursor += span;
        blockIdx++;
      }
      slotRecipeByDay.set(slot.id, pickedPerDay);
    });

    // Lock batch lunch servings so all days of a multi-day batch share the exact same multiplier
    const batchLockedServings = new Map<string, number>();

    dates.forEach((iso, dIdx) => {
      const dayPicks: { slot: MealSlotConfig; recipe: Recipe; batch?: { id?: string; idx?: number; total?: number } }[] = [];

      activeSlots.forEach((slot) => {
        if (slot.id === 'lunch' && usedLunchByDay.has(dIdx)) {
          const info = usedLunchByDay.get(dIdx)!;
          dayPicks.push({
            slot,
            recipe: info.recipe,
            batch: { id: info.batchId, idx: info.idx, total: info.total }
          });
          return;
        }
        const picked = slotRecipeByDay.get(slot.id)?.[dIdx] ?? plannerRecipes[0];
        dayPicks.push({ slot, recipe: picked });
      });

      // Fit per-meal multipliers in 0.05 steps so daily kcal (with snapToPacks & whole pieces) stays <= targetKcal
      const fittedServings = fitDayServingsToTarget(
        dayPicks.map((p) => ({
          recipe: p.recipe,
          batchDays: p.batch?.total ?? 1,
          preferStable: Boolean(p.batch?.total && p.batch.total > 1),
          fixedServings: p.batch?.id ? batchLockedServings.get(p.batch.id) : undefined
        })),
        productsMap,
        settings.targetKcal
      );

      dayPicks.forEach((item, idx) => {
        const s = fittedServings[idx] ?? 1;
        if (item.batch?.id && !batchLockedServings.has(item.batch.id)) {
          batchLockedServings.set(item.batch.id, s);
        }
        generated.push({
          id: makeId('entry'),
          date: iso,
          slotId: item.slot.id,
          time: item.slot.defaultTime,
          kind: 'recipe',
          recipeId: item.recipe.id,
          servings: s,
          eaten: false,
          batchGroupId: item.batch?.id,
          batchDayIndex: item.batch?.idx,
          batchTotalDays: item.batch?.total
        });
      });
    });

    onReplaceRangeEntries(dates, generated);
    setAutoModalOpen(false);
  };

  const surpriseRecipes = useMemo(
    () => recipes.filter((r) => r.isSurprise || r.group === 'niespodzianki'),
    [recipes]
  );

  const dayHasSurprise = useMemo(
    () => dayEntries.some((e) => e.isSurprise),
    [dayEntries]
  );

  return (
    <div className="px-4 pb-6 space-y-3.5">
      <div className="flex items-center justify-between pt-1 gap-2">
        <h1 className="text-[28px] font-extrabold tracking-tight text-[#16231B] leading-none">
          Planer
        </h1>
        <button
          type="button"
          onClick={() => setAutoModalOpen(true)}
          className="px-3 py-2 rounded-full border border-[#C8C3B7] bg-white text-[#16231B] text-xs font-bold flex items-center gap-1.5 active:scale-95 transition"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#175941]" /> Auto-plan
        </button>
      </div>

      {/* Featured Catering Menu Picker Banner */}
      <button
        type="button"
        onClick={onOpenCateringMenu}
        className="w-full text-left bg-gradient-to-r from-[#124B38] to-[#1A634A] text-white rounded-[22px] p-4 shadow-sm flex items-center justify-between gap-3 active:scale-[0.99] transition"
      >
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-[#A8E870]">
            <UtensilsCrossed className="w-3.5 h-3.5" /> Styl cateringu · 3 dni
          </div>
          <div className="text-[15px] font-extrabold leading-snug">
            Wybierz menu z 5 propozycji na posiłek
          </div>
          <div className="text-[11.5px] text-white/80">
            Rotacja różnorodności + moduł Niespodzianek (baton / lody)
          </div>
        </div>
        <span className="px-3 py-2 rounded-xl bg-[#A8E870] text-[#103829] text-xs font-extrabold shrink-0">
          Wybierz
        </span>
      </button>

      {/* Week strip */}
      <div className="bg-white rounded-[22px] p-3 border border-[#EAE6DC] space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <button
            type="button"
            onClick={() => setWeekAnchor(addDaysISO(weekAnchor, -7))}
            className="p-1 rounded-lg hover:bg-[#F2EFE8] text-[#2D3831]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setWeekAnchor(todayIso);
              onSelectDate(todayIso);
            }}
            className="text-xs font-bold text-[#14533C]"
          >
            Skocz do dzisiaj
          </button>
          <button
            type="button"
            onClick={() => setWeekAnchor(addDaysISO(weekAnchor, 7))}
            className="p-1 rounded-lg hover:bg-[#F2EFE8] text-[#2D3831]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {weekDays.map((iso) => {
            const { weekday, dayMonth } = formatPolishShortDay(iso);
            const active = iso === selectedDate;
            const isToday = iso === todayIso;
            const count = entries.filter((e) => e.date === iso).length;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => onSelectDate(iso)}
                className={`py-2 rounded-2xl flex flex-col items-center gap-0.5 transition ${
                  active
                    ? 'bg-[#124B38] text-white shadow-xs'
                    : isToday
                      ? 'bg-[#E5F3EA] text-[#14533C]'
                      : 'bg-[#F6F4EE] text-[#354039] hover:bg-[#ECE8DF]'
                }`}
              >
                <span className="text-[10.5px] font-bold uppercase opacity-80">{weekday}</span>
                <span className="text-xs font-extrabold">{dayMonth}</span>
                <span
                  className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                    count > 0
                      ? active
                        ? 'bg-[#A8E870]'
                        : 'bg-[#196A48]'
                      : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day summary bar */}
      <div className="bg-[#124B38] text-white rounded-[22px] p-4 space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs text-white/75">Wybrany dzień planu</div>
            <div className="text-base font-extrabold">{formatPolishLongDate(selectedDate)}</div>
          </div>
          <button
            type="button"
            onClick={() => onJumpToTodayView(selectedDate)}
            className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/20 text-xs font-bold flex items-center gap-1"
          >
            <CalendarCheck className="w-3.5 h-3.5 text-[#A8E870]" /> Otwórz dzień
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2 pt-1 text-center bg-white/10 rounded-xl p-2.5">
          <div>
            <div className="text-[10.5px] text-white/75">Kcal</div>
            <div className="text-xs font-extrabold">
              {Math.round(dayMacros.kcal)} / {settings.targetKcal}
            </div>
          </div>
          <div>
            <div className="text-[10.5px] text-[#A8E870]">Białko</div>
            <div className="text-xs font-bold">{Math.round(dayMacros.protein)}g</div>
          </div>
          <div>
            <div className="text-[10.5px] text-[#F3A867]">Tłuszcz</div>
            <div className="text-xs font-bold">{Math.round(dayMacros.fat)}g</div>
          </div>
          <div>
            <div className="text-[10.5px] text-[#B395F6]">Węgle</div>
            <div className="text-xs font-bold">{Math.round(dayMacros.carbs)}g</div>
          </div>
        </div>
      </div>

      {/* Quick day actions */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onOpenAddMeal()}
          className="flex-1 py-2.5 px-3 rounded-xl bg-white border border-[#DED9CD] text-xs font-bold text-[#1A241E] flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4 text-[#175941]" /> Dodaj posiłek
        </button>
        {dayEntries.length > 0 && !dayHasSurprise && surpriseRecipes.length > 0 && (
          <button
            type="button"
            onClick={() => setSurprisePickerOpen(true)}
            className="py-2.5 px-3 rounded-xl bg-[#FFF3E3] border border-[#F2CE9E] text-xs font-bold text-[#8A440F] flex items-center gap-1"
          >
            <Gift className="w-3.5 h-3.5" /> + Niespodzianka
          </button>
        )}
        {dayEntries.length > 0 && (
          <>
            <button
              type="button"
              onClick={() => onCopyDayToNext(selectedDate, addDaysISO(selectedDate, 1))}
              title="Skopiuj posiłki na następny dzień"
              className="py-2.5 px-3 rounded-xl bg-white border border-[#DED9CD] text-xs font-bold text-[#2D3831] flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5 text-[#175941]" /> Kopiuj
            </button>
            {confirmClearDay ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onClearDay(selectedDate);
                    setConfirmClearDay(false);
                  }}
                  className="py-2.5 px-3 rounded-xl bg-rose-600 text-white text-xs font-extrabold"
                >
                  Usuń dzień?
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearDay(false)}
                  className="py-2.5 px-2.5 rounded-xl bg-[#F2EFE8] text-[#2D3831] text-xs font-bold"
                >
                  Nie
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearDay(true)}
                title="Wyczyść ten dzień"
                className="py-2.5 px-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </>
        )}
      </div>

      {/* Slot-by-slot planner */}
      <div className="space-y-2.5">
        {activeSlots.map((slot) => {
          const slotEntries = dayEntries.filter((e) => e.slotId === slot.id);
          return (
            <div
              key={slot.id}
              className="bg-white rounded-[22px] p-3.5 border border-[#EAE6DC] space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#16231B]">
                  {slot.name}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenAddMeal(slot.id)}
                  className="text-xs font-bold text-[#155E42] flex items-center gap-0.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Zaplanuj
                </button>
              </div>

              {slotEntries.length === 0 ? (
                <div className="text-xs text-[#8A938D] py-1">Brak przypisanego dania</div>
              ) : (
                <div className="space-y-2">
                  {slotEntries.map((entry) => {
                    const recipe = entry.recipeId ? recipesMap.get(entry.recipeId) : undefined;
                    const product = entry.productId ? productsMap.get(entry.productId) : undefined;
                    const m = calcEntryMacros(entry, recipesMap, productsMap);
                    const title =
                      recipe?.name ||
                      (product ? `${product.name} (${entry.grams}g)` : entry.customTitle || 'Wpis');

                    return (
                      <div
                        key={entry.id}
                        className="flex items-center gap-3 bg-[#F8F6F1] rounded-2xl p-2 border border-[#ECE8DF]"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenEntryDetail(entry)}
                          className="shrink-0"
                        >
                          <FoodAvatar
                            src={recipe?.image}
                            alt={title}
                            group={recipe?.group || (entry.kind === 'product' ? 'gotowce' : 'inne')}
                            sizeClass="w-12 h-12"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenEntryDetail(entry)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="text-xs font-extrabold text-[#16231B] leading-snug">
                            {title}
                          </div>
                          <div className="text-[11px] text-[#6B746E] flex flex-wrap items-center gap-1.5">
                            <span>{formatPlNumber(m.kcal, 0)} kcal</span>
                            <span>· B {formatPlNumber(m.protein, 0)}g</span>
                            {entry.servings !== 1 && (
                              <span className="font-bold text-[#155E42]">
                                ({formatPlNumber(entry.servings)}x)
                              </span>
                            )}
                            {recipe && (
                              <span>
                                ·{' '}
                                {formatPrepLabel(
                                  recipe,
                                  entry.batchDayIndex,
                                  entry.batchTotalDays
                                )}
                              </span>
                            )}
                          </div>
                          {entry.batchTotalDays && entry.batchTotalDays > 1 && (
                            <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#DCF4C6] text-[#1A5632] text-[10px] font-bold">
                              Dzień {entry.batchDayIndex} z {entry.batchTotalDays}
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          className="p-2 text-[#7C8680] hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {/* Any entries in non-default/disabled slots */}
        {dayEntries
          .filter((e) => !activeSlots.some((s) => s.id === e.slotId))
          .map((entry) => {
            const recipe = entry.recipeId ? recipesMap.get(entry.recipeId) : undefined;
            const m = calcEntryMacros(entry, recipesMap, productsMap);
            return (
              <div
                key={entry.id}
                className="bg-white rounded-2xl p-3 border border-[#EAE6DC] flex items-center justify-between"
              >
                <div>
                  <div className="text-xs text-[#6B746E]">
                    {slotMap.get(entry.slotId)?.name || 'Dodatkowy'}
                  </div>
                  <div className="text-sm font-bold text-[#16231B]">
                    {recipe?.name || entry.customTitle || 'Posiłek'}
                  </div>
                  <div className="text-xs text-[#4C5650]">{formatPlNumber(m.kcal, 0)} kcal</div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteEntry(entry.id)}
                  className="p-2 text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
      </div>

      {/* Single-day Surprise modal */}
      {surprisePickerOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-[26px] p-5 border border-[#EAE6DC] shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#16231B] flex items-center gap-1.5">
                <Gift className="w-4 h-4 text-[#D97724]" /> Dodaj Niespodziankę do dnia
              </h3>
              <button
                type="button"
                onClick={() => setSurprisePickerOpen(false)}
                className="w-7 h-7 rounded-full bg-[#F2EFE8] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#5E6862]">
              Kolacja w dniu <strong>{formatPolishLongDate(selectedDate)}</strong> automatycznie
              zmniejszy porcję, żeby zmieścić wybraną słodkość w bilansie kalorii!
            </p>
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {surpriseRecipes.map((sr) => {
                const m = calcRecipeMacros(sr, productsMap);
                return (
                  <button
                    key={sr.id}
                    type="button"
                    onClick={() => {
                      onApplyDaySurprise(selectedDate, sr);
                      setSurprisePickerOpen(false);
                    }}
                    className="w-full text-left bg-[#FAF9F5] hover:bg-[#FFF5E8] border border-[#ECE8DF] rounded-2xl p-2 flex items-center gap-2.5"
                  >
                    <FoodAvatar
                      src={sr.image}
                      alt={sr.name}
                      group="niespodzianki"
                      sizeClass="w-11 h-11"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold text-[#16231B] leading-snug">
                        {sr.name}
                      </div>
                      <div className="text-[11px] text-[#6B746E]">
                        {formatPlNumber(m.kcal, 0)} kcal · B {formatPlNumber(m.protein, 1)}g
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-xl bg-[#124B38] text-white text-[11px] font-bold shrink-0">
                      Wybierz
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Auto-planner modal */}
      {autoModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-[26px] p-5 border border-[#EAE6DC] shadow-2xl space-y-4">
            <h3 className="text-base font-extrabold text-[#16231B] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#175941]" /> Automatyczne ułożenie diety
            </h3>
            <p className="text-xs text-[#5E6862] leading-relaxed">
              Planer dobierze dania z Twojej bazy przepisów pod cel{' '}
              <strong>{settings.targetKcal} kcal</strong>, zaczynając od dnia{' '}
              <strong>{formatPolishLongDate(selectedDate)}</strong>.
            </p>

            <div>
              <label className="block text-xs font-bold text-[#2D3831] mb-1.5">
                Na ile dni wygenerować plan?
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[2, 3, 5, 7].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setAutoDays(d)}
                    className={`py-2 rounded-xl text-xs font-bold ${
                      autoDays === d
                        ? 'bg-[#124B38] text-white'
                        : 'bg-[#F2EFE8] text-[#354039]'
                    }`}
                  >
                    {d} dni
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2D3831] mb-1.5">
                Gotowanie obiadów (Meal Prep)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  [1, 'Codziennie inny'],
                  [2, 'Co 2 dni'],
                  [3, 'Co 3 dni']
                ].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setLunchBatchDays(Number(val))}
                    className={`py-2 px-2 rounded-xl text-[11px] font-bold ${
                      lunchBatchDays === val
                        ? 'bg-[#124B38] text-white'
                        : 'bg-[#F2EFE8] text-[#354039]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAutoModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl bg-[#EFECE4] text-xs font-bold text-[#2D3831]"
              >
                Anuluj
              </button>
              <button
                type="button"
                onClick={handleGeneratePlan}
                className="flex-1 py-2.5 rounded-xl bg-[#124B38] text-white text-xs font-bold"
              >
                Wygeneruj plan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
