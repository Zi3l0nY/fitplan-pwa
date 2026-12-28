import React, { useMemo, useState } from 'react';
import { Check, Gift, RefreshCw, Sparkles, UtensilsCrossed, X } from 'lucide-react';
import {
  MealSlotConfig,
  PlannedMealEntry,
  Product,
  Recipe,
  UserSettings
} from '../types';
import {
  addDaysISO,
  calcBatchPerDayMacros,
  calcRecipeMacros,
  fitDayServingsToTarget,
  formatPlNumber,
  formatPolishLongDate,
  formatPolishShortDay,
  formatPrepLabel,
  isRecipeBatchCookable,
  makeId,
  parseISODate
} from '../utils/nutrition';
import { FoodAvatar } from './FoodAvatar';

interface CateringMenuModalProps {
  initialStartDate: string;
  settings: UserSettings;
  recipes: Recipe[];
  entries: PlannedMealEntry[];
  productsMap: Map<string, Product>;
  onClose: () => void;
  onApplyPlan: (datesToClear: string[], createdEntries: PlannedMealEntry[]) => void;
}

export const CateringMenuModal: React.FC<CateringMenuModalProps> = ({
  initialStartDate,
  settings,
  recipes,
  entries,
  productsMap,
  onClose,
  onApplyPlan
}) => {
  const [startDate, setStartDate] = useState(initialStartDate);
  const [varietyMode, setVarietyMode] = useState<'batch3' | 'daily_varied'>('batch3');
  const [activeDayTab, setActiveDayTab] = useState<0 | 1 | 2>(0);

  const planDates = useMemo(
    () => [startDate, addDaysISO(startDate, 1), addDaysISO(startDate, 2)],
    [startDate]
  );

  // Determine default surprise days based on user's preferred weekdays (default Wed=3, Sat=6 -> 2 days/week)
  const preferredSurpriseWeekdays = useMemo(
    () => settings.surpriseDaysOfWeek ?? [3, 6],
    [settings.surpriseDaysOfWeek]
  );

  const [surpriseByDate, setSurpriseByDate] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    for (let i = 0; i < 3; i++) {
      const iso = addDaysISO(initialStartDate, i);
      const wd = parseISODate(iso).getDay();
      map[iso] = (settings.surpriseDaysOfWeek ?? [3, 6]).includes(wd);
    }
    return map;
  });

  const handleStartDateChange = (nextStart: string) => {
    setStartDate(nextStart);
    const nextSurprise: Record<string, boolean> = {};
    for (let i = 0; i < 3; i++) {
      const iso = addDaysISO(nextStart, i);
      const wd = parseISODate(iso).getDay();
      nextSurprise[iso] = preferredSurpriseWeekdays.includes(wd);
    }
    setSurpriseByDate(nextSurprise);
  };

  const activeSlots = useMemo(() => {
    const en = settings.mealSlots.filter((s) => s.enabled && s.id !== 'sweets');
    return en.length > 0 ? en : settings.mealSlots.filter((s) => s.id !== 'sweets');
  }, [settings.mealSlots]);

  // Compute last-eaten date map for smart diversity rotation
  const lastScheduledMap = useMemo(() => {
    const m = new Map<string, string>();
    const cutoff = addDaysISO(startDate, -21);
    for (const e of entries) {
      if (!e.recipeId || e.date >= startDate || e.date < cutoff) continue;
      const prev = m.get(e.recipeId);
      if (!prev || e.date > prev) {
        m.set(e.recipeId, e.date);
      }
    }
    return m;
  }, [entries, startDate]);

  // Rotation page offset per slot (and 'surprise') so clicking "Inne 5" rotates through all recipes
  const [rotationOffset, setRotationOffset] = useState<Record<string, number>>({});

  // Ranked pools per slot (least-recently eaten first!)
  const rankedPoolBySlot = useMemo(() => {
    const result: Record<string, Recipe[]> = {};
    const regularPlanner = recipes.filter((r) => r.inPlanner && !r.isSurprise && r.group !== 'niespodzianki');

    for (const slot of activeSlots) {
      const matching = regularPlanner.filter((r) => r.mealTypes.includes(slot.id));
      const pool = matching.length >= 3 ? matching : regularPlanner;
      result[slot.id] = [...pool].sort((a, b) => {
        const lastA = lastScheduledMap.get(a.id) ?? '0000-00-00';
        const lastB = lastScheduledMap.get(b.id) ?? '0000-00-00';
        if (lastA !== lastB) return lastA.localeCompare(lastB); // older or never eaten comes FIRST
        const primA = a.mealTypes[0] === slot.id ? 0 : 1;
        const primB = b.mealTypes[0] === slot.id ? 0 : 1;
        if (primA !== primB) return primA - primB;
        return a.code.localeCompare(b.code);
      });
    }

    const surprises = recipes.filter((r) => r.isSurprise || r.group === 'niespodzianki');
    result.surprise = [...surprises].sort((a, b) => {
      const lastA = lastScheduledMap.get(a.id) ?? '0000-00-00';
      const lastB = lastScheduledMap.get(b.id) ?? '0000-00-00';
      if (lastA !== lastB) return lastA.localeCompare(lastB);
      return a.code.localeCompare(b.code);
    });

    return result;
  }, [recipes, activeSlots, lastScheduledMap]);

  const getFiveOptions = (key: string): Recipe[] => {
    const pool = rankedPoolBySlot[key] ?? [];
    if (pool.length <= 5) return pool;
    const offset = ((rotationOffset[key] ?? 0) * 5) % pool.length;
    const picked: Recipe[] = [];
    for (let i = 0; i < 5 && i < pool.length; i++) {
      picked.push(pool[(offset + i) % pool.length]);
    }
    return picked;
  };

  // Selected recipe IDs:
  // For batch3 mode (or lunch in daily_varied): key is `${slotId}_shared`
  // For daily_varied non-lunch: key is `${slotId}_${dayIdx}`
  // For surprise: key is `surprise_${dayIdx}`
  const [selections, setSelections] = useState<Record<string, string>>({});

  const getSelectedRecipeId = (slotId: string, dayIdx: number): string | undefined => {
    const isShared = varietyMode === 'batch3' || slotId === 'lunch';
    const key = isShared ? `${slotId}_shared` : `${slotId}_${dayIdx}`;
    if (selections[key]) return selections[key];
    const pool = rankedPoolBySlot[slotId] ?? [];
    if (pool.length === 0) return undefined;
    return pool[isShared ? 0 : dayIdx % pool.length]?.id;
  };

  const setSelectedRecipeId = (slotId: string, dayIdx: number, recipeId: string) => {
    const isShared = varietyMode === 'batch3' || slotId === 'lunch';
    const key = isShared ? `${slotId}_shared` : `${slotId}_${dayIdx}`;
    setSelections((prev) => ({ ...prev, [key]: recipeId }));
  };

  const getSelectedSurpriseId = (dayIdx: number): string | undefined => {
    const key = `surprise_${dayIdx}`;
    if (selections[key]) return selections[key];
    const pool = rankedPoolBySlot.surprise ?? [];
    return pool[dayIdx % Math.max(1, pool.length)]?.id;
  };

  const setSelectedSurpriseId = (dayIdx: number, recipeId: string) => {
    setSelections((prev) => ({ ...prev, [`surprise_${dayIdx}`]: recipeId }));
  };

  const recipesMap = useMemo(() => {
    const m = new Map<string, Recipe>();
    recipes.forEach((r) => m.set(r.id, r));
    return m;
  }, [recipes]);

  // Preview calories & automatic portion scaling per day
  const dayPreviews = useMemo(() => {
    const sharedBatchServings = new Map<string, number>();

    return planDates.map((iso, dayIdx) => {
      const hasSurprise = Boolean(surpriseByDate[iso]);
      const surpriseRecipe = hasSurprise
        ? recipesMap.get(getSelectedSurpriseId(dayIdx) ?? '')
        : undefined;
      const surpriseMacros = surpriseRecipe
        ? calcRecipeMacros(surpriseRecipe, productsMap)
        : { kcal: 0, protein: 0, fat: 0, carbs: 0 };

      const mealItems = activeSlots
        .map((slot) => {
          const rid = getSelectedRecipeId(slot.id, dayIdx);
          const rec = rid ? recipesMap.get(rid) : undefined;
          if (!rec) return null;
          const isShared3 = varietyMode === 'batch3' || slot.id === 'lunch';
          const batchDays = isShared3 && isRecipeBatchCookable(rec) ? 3 : 1;
          return {
            slot,
            recipe: rec,
            batchDays,
            baseMacros: calcRecipeMacros(rec, productsMap)
          };
        })
        .filter(Boolean) as {
        slot: MealSlotConfig;
        recipe: Recipe;
        batchDays: number;
        baseMacros: { kcal: number; protein: number; fat: number; carbs: number };
      }[];

      // Fit multipliers in 0.05 steps so daily kcal (with snapToPacks & whole pieces) stays <= targetKcal
      const fittedServings = fitDayServingsToTarget(
        mealItems.map((item) => ({
          recipe: item.recipe,
          batchDays: item.batchDays,
          preferStable: item.batchDays > 1,
          fixedServings: item.batchDays > 1 ? sharedBatchServings.get(item.slot.id) : undefined
        })),
        productsMap,
        settings.targetKcal
      );

      mealItems.forEach((item, idx) => {
        if (item.batchDays > 1 && !sharedBatchServings.has(item.slot.id)) {
          sharedBatchServings.set(item.slot.id, fittedServings[idx] ?? 1);
        }
      });

      // On Surprise days: shrink dinner ("mniejsza kolacja") so dinner + surprise stays <= targetKcal!
      const dinnerSlotId = activeSlots.some((s) => s.id === 'dinner')
        ? 'dinner'
        : activeSlots[activeSlots.length - 1]?.id;

      let totalKcal = surpriseMacros.kcal;
      let totalProtein = surpriseMacros.protein;

      const resolvedMeals = mealItems.map((item, idx) => {
        let servings = fittedServings[idx] ?? 1;
        let reducedForSurprise = false;
        if (hasSurprise && surpriseRecipe && item.slot.id === dinnerSlotId && item.baseMacros.kcal > 0) {
          const normalDinnerKcal = calcBatchPerDayMacros(
            item.recipe,
            productsMap,
            servings,
            item.batchDays,
            true
          ).kcal;
          const targetDinnerKcal = Math.max(
            normalDinnerKcal * 0.4,
            normalDinnerKcal - surpriseMacros.kcal
          );
          servings = Math.max(
            0.4,
            Math.floor((targetDinnerKcal / item.baseMacros.kcal) * 20 + 1e-9) / 20
          );
          reducedForSurprise = true;
        }
        const effectiveMacros = calcBatchPerDayMacros(
          item.recipe,
          productsMap,
          servings,
          item.batchDays,
          true
        );
        totalKcal += effectiveMacros.kcal;
        totalProtein += effectiveMacros.protein;
        return { ...item, servings, reducedForSurprise };
      });

      return {
        iso,
        dayIdx,
        hasSurprise,
        surpriseRecipe,
        surpriseMacros,
        resolvedMeals,
        totalKcal: Math.round(totalKcal),
        totalProtein: Math.round(totalProtein)
      };
    });
  }, [
    planDates,
    surpriseByDate,
    activeSlots,
    selections,
    varietyMode,
    recipesMap,
    productsMap,
    settings.targetKcal
  ]);

  const handleConfirmMenu = () => {
    const created: PlannedMealEntry[] = [];
    // Shared batch group IDs for 3-day meals
    const sharedBatchIds: Record<string, string> = {};
    for (const slot of activeSlots) {
      if (varietyMode === 'batch3' || slot.id === 'lunch') {
        sharedBatchIds[slot.id] = makeId('batch');
      }
    }

    for (const day of dayPreviews) {
      for (const item of day.resolvedMeals) {
        const isShared3 = varietyMode === 'batch3' || item.slot.id === 'lunch';
        const isBatchCooked = isShared3 && isRecipeBatchCookable(item.recipe);
        created.push({
          id: makeId('entry'),
          date: day.iso,
          slotId: item.slot.id,
          time: item.slot.defaultTime,
          kind: 'recipe',
          recipeId: item.recipe.id,
          servings: item.servings,
          eaten: false,
          batchGroupId: isBatchCooked ? sharedBatchIds[item.slot.id] : undefined,
          batchDayIndex: isBatchCooked ? day.dayIdx + 1 : undefined,
          batchTotalDays: isBatchCooked ? 3 : undefined,
          reducedForSurprise: item.reducedForSurprise
        });
      }

      if (day.hasSurprise && day.surpriseRecipe) {
        const dinnerSlot =
          activeSlots.find((s) => s.id === 'dinner') || activeSlots[activeSlots.length - 1];
        created.push({
          id: makeId('entry'),
          date: day.iso,
          slotId: dinnerSlot?.id || 'dinner',
          time: '20:30',
          kind: 'recipe',
          recipeId: day.surpriseRecipe.id,
          servings: 1,
          eaten: false,
          isSurprise: true
        });
      }
    }

    onApplyPlan(planDates, created);
    onClose();
  };

  const currentPreview = dayPreviews[activeDayTab];

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-[#F6F4EE] w-full max-w-md max-h-[94vh] rounded-t-[28px] sm:rounded-[28px] overflow-hidden flex flex-col shadow-2xl border border-[#E5E0D4]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-4 pb-3 bg-white border-b border-[#EAE6DC]">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[#124B38] text-[#A8E870] flex items-center justify-center">
              <UtensilsCrossed className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-[#16231B] leading-tight">
                Wybór Menu · 3 dni (styl cateringu)
              </h2>
              <p className="text-[11px] text-[#6B746E]">
                Po 5 propozycji z rotacją + moduł Niespodzianek
              </p>
            </div>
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
        <div className="overflow-y-auto p-4 space-y-3.5">
          {/* Start date & 3-day style */}
          <div className="bg-white rounded-2xl p-3 border border-[#EAE6DC] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#2D3831]">Start 3-dniowego menu:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-2.5 py-1 text-xs font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5 bg-[#ECE9E0] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setVarietyMode('batch3')}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition ${
                  varietyMode === 'batch3'
                    ? 'bg-[#124B38] text-white'
                    : 'text-[#354039]'
                }`}
              >
                1 zestaw na 3 dni (szybkie zakupy)
              </button>
              <button
                type="button"
                onClick={() => setVarietyMode('daily_varied')}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition ${
                  varietyMode === 'daily_varied'
                    ? 'bg-[#124B38] text-white'
                    : 'text-[#354039]'
                }`}
              >
                Obiad na 3 dni + różne śniad./kolacje
              </button>
            </div>
          </div>

          {/* Surprise Module (2 days / week: smaller dinner + bar / ice cream) */}
          <div className="bg-gradient-to-br from-[#164E3B] to-[#0E382A] text-white rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-extrabold">
                <Gift className="w-4 h-4 text-[#F3A867]" />
                Moduł „Niespodzianek” (mniejsza kolacja + słodkość)
              </div>
            </div>
            <p className="text-[11px] text-white/80 leading-snug">
              Zaznacz dni z niespodzianką (domyślnie 2 dni w tygodniu: Śr i Sb). Kolacja automatycznie
              zmniejszy porcję, żeby zmieścić baton lub lody w limicie{' '}
              <strong>{settings.targetKcal} kcal</strong>!
            </p>
            <div className="grid grid-cols-3 gap-2">
              {planDates.map((iso, idx) => {
                const { weekday, dayMonth } = formatPolishShortDay(iso);
                const active = Boolean(surpriseByDate[iso]);
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => {
                      setSurpriseByDate((prev) => ({ ...prev, [iso]: !prev[iso] }));
                      setActiveDayTab(idx as 0 | 1 | 2);
                    }}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1 transition ${
                      active
                        ? 'bg-[#F3A867] text-[#18221C] border-[#F3A867]'
                        : 'bg-white/10 text-white/85 border-white/15 hover:bg-white/15'
                    }`}
                  >
                    <span>
                      {weekday} {dayMonth}
                    </span>
                    {active && <span>🍫</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Day switcher when daily_varied OR when picking different surprises */}
          {(varietyMode === 'daily_varied' ||
            planDates.some((d) => surpriseByDate[d])) && (
            <div className="grid grid-cols-3 gap-1.5">
              {dayPreviews.map((dp, idx) => {
                const { weekday, dayMonth } = formatPolishShortDay(dp.iso);
                const active = activeDayTab === idx;
                return (
                  <button
                    key={dp.iso}
                    type="button"
                    onClick={() => setActiveDayTab(idx as 0 | 1 | 2)}
                    className={`py-2 px-2 rounded-xl border text-center transition ${
                      active
                        ? 'bg-white border-[#124B38] ring-2 ring-[#124B38]/20'
                        : 'bg-white/70 border-[#E2DDD1]'
                    }`}
                  >
                    <div className="text-[11px] font-extrabold text-[#16231B]">
                      Dzień {idx + 1} · {weekday} {dayMonth} {dp.hasSurprise ? '🎁' : ''}
                    </div>
                    <div className="text-[10.5px] text-[#155E42] font-bold">
                      {dp.totalKcal} kcal · B {dp.totalProtein}g
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* 5 Catering Proposals per Meal Slot */}
          {activeSlots.map((slot) => {
            const isShared = varietyMode === 'batch3' || slot.id === 'lunch';
            const options = getFiveOptions(slot.id);
            const selectedId = getSelectedRecipeId(slot.id, activeDayTab);
            const poolSize = (rankedPoolBySlot[slot.id] ?? []).length;

            return (
              <div
                key={slot.id}
                className="bg-white rounded-[22px] p-3.5 border border-[#EAE6DC] space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-extrabold text-[#16231B]">{slot.name}</span>
                    <span className="ml-2 text-[11px] font-semibold text-[#6E7771]">
                      {isShared ? 'na 3 dni' : `Dzień ${activeDayTab + 1}`} · 5 z {poolSize} opcji
                    </span>
                  </div>
                  {poolSize > 5 && (
                    <button
                      type="button"
                      onClick={() =>
                        setRotationOffset((prev) => ({
                          ...prev,
                          [slot.id]: (prev[slot.id] ?? 0) + 1
                        }))
                      }
                      className="px-2.5 py-1 rounded-full bg-[#F2EFE8] hover:bg-[#E5E1D6] text-[11px] font-bold text-[#155E42] flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" /> Inne 5
                    </button>
                  )}
                </div>

                <div className="space-y-1.5">
                  {options.map((recipe) => {
                    const isPicked = recipe.id === selectedId;
                    const macros = calcRecipeMacros(recipe, productsMap);
                    const lastDate = lastScheduledMap.get(recipe.id);
                    return (
                      <button
                        key={recipe.id}
                        type="button"
                        onClick={() => setSelectedRecipeId(slot.id, activeDayTab, recipe.id)}
                        className={`w-full text-left rounded-2xl p-2 border flex items-center gap-2.5 transition ${
                          isPicked
                            ? 'bg-[#EAF5EE] border-[#175941] shadow-xs'
                            : 'bg-[#FAF9F5] border-[#ECE8DF] hover:bg-white'
                        }`}
                      >
                        <FoodAvatar
                          src={recipe.image}
                          alt={recipe.name}
                          group={recipe.group}
                          sizeClass="w-12 h-12"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-[#6E7771]">
                            <span>{recipe.code}</span>
                            <span>·</span>
                            <span>{formatPrepLabel(recipe)}</span>
                            {!lastDate && (
                              <span className="px-1.5 py-0.2 rounded bg-[#DCF4C6] text-[#1A5632] text-[9.5px] font-bold">
                                Świeża rotacja
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-extrabold text-[#16231B] leading-snug">
                            {recipe.name}
                          </div>
                          <div className="text-[11px] font-medium text-[#3C4640]">
                            {formatPlNumber(macros.kcal, 0)} kcal · B{' '}
                            {formatPlNumber(macros.protein, 0)}g
                          </div>
                        </div>
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                            isPicked
                              ? 'bg-[#175941] text-white'
                              : 'border border-[#B8B3A6] bg-white'
                          }`}
                        >
                          {isPicked && <Check className="w-3.5 h-3.5 stroke-[2.8]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* 5 Surprise Options when current preview day has Surprise active */}
          {currentPreview.hasSurprise && (
            <div className="bg-[#FFF9F0] rounded-[22px] p-3.5 border border-[#F2D5B3] space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm font-extrabold text-[#16231B]">
                    🎁 Wybierz Niespodziankę ({formatPolishLongDate(currentPreview.iso)})
                  </span>
                  <div className="text-[11px] text-[#7A5B3E]">
                    Kolacja w tym dniu zmniejszy się automatycznie, aby zmieścić słodkość!
                  </div>
                </div>
                {(rankedPoolBySlot.surprise ?? []).length > 5 && (
                  <button
                    type="button"
                    onClick={() =>
                      setRotationOffset((prev) => ({
                        ...prev,
                        surprise: (prev.surprise ?? 0) + 1
                      }))
                    }
                    className="px-2.5 py-1 rounded-full bg-[#F7E7D2] text-[11px] font-bold text-[#7A4313] flex items-center gap-1 shrink-0"
                  >
                    <RefreshCw className="w-3 h-3" /> Inne 5
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                {getFiveOptions('surprise').map((item) => {
                  const isPicked = item.id === getSelectedSurpriseId(activeDayTab);
                  const m = calcRecipeMacros(item, productsMap);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedSurpriseId(activeDayTab, item.id)}
                      className={`w-full text-left rounded-2xl p-2 border flex items-center gap-2.5 transition ${
                        isPicked
                          ? 'bg-white border-[#D97724] ring-1 ring-[#D97724]'
                          : 'bg-white/70 border-[#EFE0CC]'
                      }`}
                    >
                      <FoodAvatar
                        src={item.image}
                        alt={item.name}
                        group="niespodzianki"
                        sizeClass="w-11 h-11"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-extrabold text-[#16231B] leading-snug">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-[#6B5A48] font-semibold">
                          {formatPlNumber(m.kcal, 0)} kcal · B {formatPlNumber(m.protein, 1)}g · W{' '}
                          {formatPlNumber(m.carbs, 0)}g
                        </div>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                          isPicked
                            ? 'bg-[#D97724] text-white'
                            : 'border border-[#D5C3AE] bg-white'
                        }`}
                      >
                        {isPicked && <Check className="w-3.5 h-3.5 stroke-[2.8]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Sticky footer with live 3-day macro summary */}
        <div className="p-4 bg-white border-t border-[#EAE6DC] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#5E6862] font-medium">
              Średnio dziennie (cel {settings.targetKcal} kcal):
            </span>
            <span className="font-extrabold text-[#14533C]">
              {Math.round(
                dayPreviews.reduce((s, d) => s + d.totalKcal, 0) / dayPreviews.length
              )}{' '}
              kcal · B{' '}
              {Math.round(
                dayPreviews.reduce((s, d) => s + d.totalProtein, 0) / dayPreviews.length
              )}
              g
            </span>
          </div>
          <button
            type="button"
            onClick={handleConfirmMenu}
            className="w-full py-3 rounded-2xl bg-[#124B38] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.99] transition"
          >
            <Sparkles className="w-4 h-4 text-[#A8E870]" /> Zatwierdź wybrane menu na 3 dni
          </button>
        </div>
      </div>
    </div>
  );
};
