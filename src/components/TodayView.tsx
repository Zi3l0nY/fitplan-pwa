import React, { useMemo, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Plus,
  RefreshCw,
  ScanBarcode,
  Sparkles,
  Trash2
} from 'lucide-react';
import {
  MealSlotConfig,
  PlannedMealEntry,
  Product,
  Recipe,
  UserSettings,
  WeightEntry
} from '../types';
import {
  addDaysISO,
  calcEntryMacros,
  formatPlNumber,
  formatPolishLongDate,
  formatPrepLabel,
  getRelativeDayTitle,
  sumMacros
} from '../utils/nutrition';
import { FoodAvatar } from './FoodAvatar';

interface TodayViewProps {
  selectedDate: string;
  todayIso: string;
  onChangeDate: (nextIso: string) => void;
  settings: UserSettings;
  entries: PlannedMealEntry[];
  recipesMap: Map<string, Recipe>;
  productsMap: Map<string, Product>;
  weights: WeightEntry[];
  onToggleEaten: (entryId: string) => void;
  onOpenEntryDetail: (entry: PlannedMealEntry) => void;
  onOpenAddMeal: (slotId?: string) => void;
  onOpenAiMealLog: (slotId?: string) => void;
  onOpenBarcodeScanner: (slotId?: string) => void;
  onSwapEntry: (entry: PlannedMealEntry) => void;
  onDeleteEntry: (entryId: string) => void;
  onRepeatFromYesterday: (slotId: string) => void;
  onOpenSettings: (initialSection?: string) => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  selectedDate,
  todayIso,
  onChangeDate,
  settings,
  entries,
  recipesMap,
  productsMap,
  weights,
  onToggleEaten,
  onOpenEntryDetail,
  onOpenAddMeal,
  onOpenAiMealLog,
  onOpenBarcodeScanner,
  onSwapEntry,
  onDeleteEntry,
  onRepeatFromYesterday,
  onOpenSettings
}) => {
  const [menuEntryId, setMenuEntryId] = useState<string | null>(null);
  const [expandedAiEntryId, setExpandedAiEntryId] = useState<string | null>(null);

  const activeSlots = useMemo(() => {
    const enabled = settings.mealSlots.filter((s) => s.enabled);
    return enabled.length > 0 ? enabled : settings.mealSlots;
  }, [settings.mealSlots]);

  const slotMap = useMemo(() => {
    const m = new Map<string, MealSlotConfig>();
    settings.mealSlots.forEach((s) => m.set(s.id, s));
    return m;
  }, [settings.mealSlots]);

  const dayEntries = useMemo(() => {
    return entries
      .filter((e) => e.date === selectedDate)
      .sort((a, b) => {
        const padA = a.time.length === 4 ? `0${a.time}` : a.time;
        const padB = b.time.length === 4 ? `0${b.time}` : b.time;
        return padA.localeCompare(padB);
      });
  }, [entries, selectedDate]);

  const yesterdayIso = useMemo(() => addDaysISO(selectedDate, -1), [selectedDate]);
  const yesterdayBySlot = useMemo(() => {
    const map = new Map<string, PlannedMealEntry[]>();
    for (const e of entries) {
      if (e.date !== yesterdayIso) continue;
      const list = map.get(e.slotId) ?? [];
      list.push(e);
      map.set(e.slotId, list);
    }
    return map;
  }, [entries, yesterdayIso]);

  const activeSlotIds = useMemo(
    () => new Set(activeSlots.map((s) => s.id)),
    [activeSlots]
  );

  const extraEntries = useMemo(
    () => dayEntries.filter((e) => !activeSlotIds.has(e.slotId)),
    [dayEntries, activeSlotIds]
  );

  const dayTitle = getRelativeDayTitle(selectedDate, todayIso);

  const getSlotVisual = (slotId: string): { emoji: string; bgClass: string } => {
    switch (slotId) {
      case 'breakfast':
        return { emoji: '🍳', bgClass: 'bg-[#EEF5EE]' };
      case 'second_breakfast':
        return { emoji: '🥪', bgClass: 'bg-[#EEF5EE]' };
      case 'lunch':
        return { emoji: '🍽️', bgClass: 'bg-[#EEF5EE]' };
      case 'snack':
        return { emoji: '🍎', bgClass: 'bg-[#EEF5EE]' };
      case 'dinner':
        return { emoji: '🥗', bgClass: 'bg-[#EEF5EE]' };
      case 'sweets':
        return { emoji: '🍫', bgClass: 'bg-[#FDF2E7]' };
      default:
        return { emoji: '🍴', bgClass: 'bg-[#EEF5EE]' };
    }
  };

  const renderMealCard = (entry: PlannedMealEntry) => {
    const slotName = slotMap.get(entry.slotId)?.name || 'Posiłek';
    const recipe = entry.recipeId ? recipesMap.get(entry.recipeId) : undefined;
    const product = entry.productId ? productsMap.get(entry.productId) : undefined;
    const macros = calcEntryMacros(entry, recipesMap, productsMap);

    const title =
      entry.kind === 'recipe' && recipe
        ? recipe.name
        : entry.kind === 'product' && product
          ? `${product.name} (${entry.grams ?? 100} g)`
          : entry.customTitle || 'Szybki posiłek';

    const subtitle =
      entry.kind === 'recipe' && recipe
        ? formatPrepLabel(recipe, entry.batchDayIndex, entry.batchTotalDays)
        : entry.kind === 'product'
          ? 'Pojedynczy produkt'
          : `B ${formatPlNumber(macros.protein, 0)}g · T ${formatPlNumber(macros.fat, 0)}g · W ${formatPlNumber(macros.carbs, 0)}g`;

    const isMenuOpen = menuEntryId === entry.id;
    const hasAiBreakdown = Boolean(entry.aiBreakdown && entry.aiBreakdown.length > 0);
    const isAiExpanded = expandedAiEntryId === entry.id;

    const handleCardClick = () => {
      if (hasAiBreakdown) {
        setExpandedAiEntryId(isAiExpanded ? null : entry.id);
      } else {
        onOpenEntryDetail(entry);
      }
    };

    return (
      <div
        key={entry.id}
        className="relative bg-white rounded-[22px] p-3 border border-[#EAE6DC] shadow-[0_2px_10px_rgba(20,45,32,0.03)] transition"
      >
        <div className="flex items-center gap-3.5">
        <button
          type="button"
          onClick={handleCardClick}
          className="shrink-0 text-left focus:outline-none"
        >
          <FoodAvatar
            src={recipe?.image}
            alt={title}
            group={
              recipe?.group ||
              (entry.slotId === 'sweets'
                ? 'niespodzianki'
                : entry.kind === 'product'
                  ? 'gotowce'
                  : 'inne')
            }
            sizeClass="w-[68px] h-[68px]"
          />
        </button>

        <button
          type="button"
          onClick={handleCardClick}
          className="min-w-0 flex-1 text-left focus:outline-none"
        >
          <div className="flex flex-wrap items-center gap-1.5 text-[12px] font-medium text-[#6E7771]">
            <span>{slotName}</span>
            {hasAiBreakdown && (
              <span className="px-1.5 py-0.5 rounded-md bg-[#E5F4D8] text-[#1A5632] text-[10px] font-extrabold inline-flex items-center gap-0.5">
                <Sparkles className="w-2.5 h-2.5" />
                {entry.aiSource === 'label'
                  ? 'AI etykieta'
                  : entry.aiSource === 'photo'
                    ? 'AI zdjęcie'
                    : 'AI opis'}
              </span>
            )}
            {entry.servings !== 1 && (
              <span className="text-[#175941] font-bold">
                ({formatPlNumber(entry.servings)}x)
              </span>
            )}
          </div>
          <div className="text-[15px] font-extrabold text-[#16231B] leading-[1.24] mt-0.5 break-words">
            {title}
          </div>
          <div className="text-[12px] text-[#6E7771] mt-0.5 truncate">{subtitle}</div>
          <div className="text-[13px] font-semibold text-[#16231B] mt-0.5 flex items-center gap-1.5">
            <span>{formatPlNumber(macros.kcal, 0)} kcal</span>
            {hasAiBreakdown && (
              <span className="text-[11px] font-bold text-[#175941] inline-flex items-center gap-0.5">
                · {entry.aiBreakdown!.length} skł.
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${isAiExpanded ? 'rotate-180' : ''}`}
                />
              </span>
            )}
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setMenuEntryId(isMenuOpen ? null : entry.id)}
            aria-label="Opcje posiłku"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[#353F39] hover:bg-[#F2EFE8]"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onToggleEaten(entry.id)}
            aria-label={entry.eaten ? 'Oznacz jako niezjedzone' : 'Oznacz jako zjedzone'}
            className={`w-[30px] h-[30px] rounded-full flex items-center justify-center transition active:scale-90 ${
              entry.eaten
                ? 'bg-[#196A48] text-white border border-[#196A48]'
                : 'bg-white border-[1.8px] border-[#828C86] text-transparent hover:border-[#196A48]'
            }`}
          >
            <Check className="w-4 h-4 stroke-[2.8]" />
          </button>
        </div>
        </div>

        {/* Expandable AI breakdown */}
        {hasAiBreakdown && isAiExpanded && (
          <div className="mt-2.5 pt-2.5 border-t border-[#EFECE4] space-y-1.5">
            {entry.aiNote && (
              <p className="text-[11px] text-[#4E5A52] bg-[#F6F4EE] rounded-xl px-2.5 py-1.5 leading-snug">
                💡 {entry.aiNote}
              </p>
            )}
            <div className="space-y-1">
              {entry.aiBreakdown!.map((it, idx) => (
                <div
                  key={`${it.name}_${idx}`}
                  className="flex items-center justify-between gap-2 text-[11.5px] px-1"
                >
                  <span className="text-[#27332C] font-semibold truncate">
                    {it.name} <span className="text-[#78827C] font-normal">({it.grams} g)</span>
                  </span>
                  <span className="text-[#4B5650] font-bold shrink-0">
                    {Math.round(it.kcal)} kcal · B {formatPlNumber(it.protein, 0)}g
                  </span>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onOpenEntryDetail(entry)}
              className="w-full mt-1 py-1.5 px-3 rounded-xl bg-[#F4F9F5] hover:bg-[#E7F3EA] border border-[#D4E6D9] text-[11.5px] font-extrabold text-[#124B38] flex items-center justify-center gap-1.5 transition"
            >
              <Sparkles className="w-3.5 h-3.5" /> Popraw składniki lub doprecyzuj AI
            </button>
          </div>
        )}

        {/* Quick context menu */}
        {isMenuOpen && (
          <>
            <div
              className="fixed inset-0 z-10"
              onClick={() => setMenuEntryId(null)}
              aria-hidden="true"
            />
            <div className="absolute right-3 top-14 z-20 bg-white border border-[#E2DDD1] rounded-2xl shadow-xl py-1.5 w-48">
              <button
                type="button"
                onClick={() => {
                  setMenuEntryId(null);
                  onOpenEntryDetail(entry);
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-bold text-[#1D2721] hover:bg-[#F6F4EE]"
              >
                {recipe || entry.customIngredients?.length || entry.customSteps?.length
                  ? 'Przepis i porcja'
                  : 'Edytuj wpis'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuEntryId(null);
                  onSwapEntry(entry);
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-bold text-[#1D2721] hover:bg-[#F6F4EE] flex items-center gap-2"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#175941]" /> Zamień posiłek
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuEntryId(null);
                  onDeleteEntry(entry.id);
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-bold text-rose-700 hover:bg-rose-50 flex items-center gap-2"
              >
                <Trash2 className="w-3.5 h-3.5" /> Usuń z dnia
              </button>
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="px-4 pb-6 space-y-4">
      {/* Date header row */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={() => onChangeDate(todayIso)}
          title="Wróć do dzisiaj"
          className="text-[28px] font-extrabold tracking-tight text-[#16231B] leading-none text-left"
        >
          {dayTitle}
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeDate(addDaysISO(selectedDate, -1))}
            aria-label="Poprzedni dzień"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[#2B352E] hover:bg-[#EAE6DC] active:scale-95"
          >
            <ChevronLeft className="w-4 h-4 stroke-[2.3]" />
          </button>
          <span className="text-[13.5px] font-semibold text-[#1E2822] min-w-[126px] text-center">
            {formatPolishLongDate(selectedDate)}
          </span>
          <button
            type="button"
            onClick={() => onChangeDate(addDaysISO(selectedDate, 1))}
            aria-label="Następny dzień"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[#2B352E] hover:bg-[#EAE6DC] active:scale-95"
          >
            <ChevronRight className="w-4 h-4 stroke-[2.3]" />
          </button>
        </div>
      </div>

      {/* Onboarding banner when body profile or weight is not set yet */}
      {(!settings.bodyProfile?.configured || weights.length === 0) && (
        <div className="bg-white rounded-[22px] p-4 border border-[#D8E8D0] shadow-[0_2px_10px_rgba(20,45,32,0.04)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[#124B38]">
              Dopasuj kalorie do swojej wagi
            </div>
            <p className="text-[11.5px] text-[#5C6660] mt-0.5 leading-snug">
              Podaj wzrost, wiek, aktywność i aktualną wagę — aplikacja sama dobierze cel pod
              odchudzanie i będzie go aktualizować po każdym ważeniu.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenSettings('bodyProfile')}
            className="shrink-0 px-3.5 py-2 rounded-xl bg-[#124B38] text-white text-xs font-bold active:scale-95 transition"
          >
            Ustaw
          </button>
        </div>
      )}

      {/* Meals header */}
      <div className="flex items-center justify-between pt-0.5">
        <h2 className="text-[20px] font-extrabold tracking-tight text-[#16231B]">Co dziś jadłeś</h2>
        {dayEntries.length > 0 && (
          <span className="px-3 py-1 rounded-full bg-[#EAE6DC] text-[#3E4942] text-[12px] font-semibold">
            {dayEntries.filter((e) => e.eaten).length} z {dayEntries.length} zjedzone
          </span>
        )}
      </div>

      {/* Meal cards (default slots always visible + extra entries) */}
      <div className="space-y-3">
        {activeSlots.map((slot) => {
          const slotEntries = dayEntries.filter((e) => e.slotId === slot.id);
          const isSweetsSlot = slot.id === 'sweets';
          const slotVisual = getSlotVisual(slot.id);

          if (slotEntries.length > 0) {
            const slotTotals = sumMacros(
              slotEntries.map((e) => calcEntryMacros(e, recipesMap, productsMap))
            );
            return (
              <div
                key={slot.id}
                className="bg-white rounded-[22px] p-3.5 border border-[#EAE6DC] shadow-[0_2px_10px_rgba(20,45,32,0.03)] space-y-2.5"
              >
                {/* Unified meal slot header with totals & quick add actions */}
                <div className="flex items-center gap-3">
                  <div
                    className={`w-[46px] h-[46px] rounded-[14px] ${slotVisual.bgClass} text-xl flex items-center justify-center shrink-0 select-none`}
                  >
                    {slotVisual.emoji}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[14.5px] font-extrabold text-[#16231B] leading-snug">
                      {slot.name}
                    </div>
                    <div className="text-[12px] font-semibold text-[#6E7771] mt-0.5 truncate">
                      {formatPlNumber(slotTotals.kcal, 0)} kcal
                      {slotEntries.length > 1
                        ? ` · ${slotEntries.length} poz.`
                        : ` · B ${formatPlNumber(slotTotals.protein, 0)}g · T ${formatPlNumber(slotTotals.fat, 0)}g · W ${formatPlNumber(slotTotals.carbs, 0)}g`}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenAiMealLog(slot.id)}
                      aria-label={`Policz AI: ${slot.name}`}
                      className="px-2.5 py-1.5 rounded-xl bg-[#124B38] text-[#A8E870] text-xs font-extrabold flex items-center gap-1 active:scale-95 transition"
                    >
                      <Camera className="w-3.5 h-3.5" /> AI
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenBarcodeScanner(slot.id)}
                      aria-label={`Skanuj kod: ${slot.name}`}
                      className="px-2 py-1.5 rounded-xl bg-[#EEF5EE] text-[#175941] text-xs font-extrabold flex items-center gap-1 active:scale-95 transition"
                    >
                      <ScanBarcode className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAddMeal(slot.id)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#F2EFE8] text-[#175941] text-xs font-extrabold active:scale-95 transition"
                    >
                      Baza
                    </button>
                  </div>
                </div>

                {/* All logged items for this meal inside one card */}
                <div className="border-t border-[#F0EDE5] pt-2 space-y-2.5">
                  {slotEntries.map((entry) => {
                    const recipe = entry.recipeId ? recipesMap.get(entry.recipeId) : undefined;
                    const product = entry.productId
                      ? productsMap.get(entry.productId)
                      : undefined;
                    const macros = calcEntryMacros(entry, recipesMap, productsMap);
                    const title =
                      entry.kind === 'recipe' && recipe
                        ? recipe.name
                        : entry.kind === 'product' && product
                          ? `${product.name} (${entry.grams ?? 100} g)`
                          : entry.customTitle || 'Szybki posiłek';
                    const isMenuOpen = menuEntryId === entry.id;
                    const hasAiBreakdown = Boolean(
                      entry.aiBreakdown && entry.aiBreakdown.length > 0
                    );
                    const isAiExpanded = expandedAiEntryId === entry.id;

                    const handleRowClick = () => {
                      if (hasAiBreakdown) {
                        setExpandedAiEntryId(isAiExpanded ? null : entry.id);
                      } else {
                        onOpenEntryDetail(entry);
                      }
                    };

                    return (
                      <div key={entry.id} className="relative">
                        <div className="flex items-center justify-between gap-2.5">
                          <button
                            type="button"
                            onClick={handleRowClick}
                            className="min-w-0 flex-1 text-left focus:outline-none"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[14px] font-extrabold text-[#16231B] leading-snug break-words">
                                {title}
                              </span>
                              {entry.servings !== 1 && (
                                <span className="text-[11px] text-[#175941] font-bold">
                                  ({formatPlNumber(entry.servings)}x)
                                </span>
                              )}
                              {hasAiBreakdown && (
                                <span className="px-1.5 py-0.5 rounded-md bg-[#E5F4D8] text-[#1A5632] text-[10px] font-extrabold inline-flex items-center gap-0.5">
                                  <Sparkles className="w-2.5 h-2.5" />
                                  {entry.aiSource === 'label'
                                    ? 'AI etykieta'
                                    : entry.aiSource === 'photo'
                                      ? 'AI zdjęcie'
                                      : 'AI opis'}
                                </span>
                              )}
                            </div>
                            <div className="text-[12px] text-[#6E7771] mt-0.5 flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-[#16231B]">
                                {formatPlNumber(macros.kcal, 0)} kcal
                              </span>
                              <span>
                                · B {formatPlNumber(macros.protein, 0)}g · T{' '}
                                {formatPlNumber(macros.fat, 0)}g · W{' '}
                                {formatPlNumber(macros.carbs, 0)}g
                              </span>
                              {hasAiBreakdown && (
                                <span className="text-[11px] font-bold text-[#175941] inline-flex items-center gap-0.5">
                                  · {entry.aiBreakdown!.length} skł.
                                  <ChevronDown
                                    className={`w-3.5 h-3.5 transition-transform ${
                                      isAiExpanded ? 'rotate-180' : ''
                                    }`}
                                  />
                                </span>
                              )}
                            </div>
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setMenuEntryId(isMenuOpen ? null : entry.id)}
                              aria-label="Opcje pozycji"
                              className="w-7 h-7 rounded-full flex items-center justify-center text-[#353F39] hover:bg-[#F2EFE8]"
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleEaten(entry.id)}
                              aria-label={
                                entry.eaten ? 'Oznacz jako niezjedzone' : 'Oznacz jako zjedzone'
                              }
                              className={`w-[28px] h-[28px] rounded-full flex items-center justify-center transition active:scale-90 ${
                                entry.eaten
                                  ? 'bg-[#196A48] text-white border border-[#196A48]'
                                  : 'bg-white border-[1.8px] border-[#828C86] text-transparent hover:border-[#196A48]'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                            </button>
                          </div>
                        </div>

                        {hasAiBreakdown && isAiExpanded && (
                          <div className="mt-2 pt-2 border-t border-[#EFECE4] space-y-1.5">
                            {entry.aiNote && (
                              <p className="text-[11px] text-[#4E5A52] bg-[#F6F4EE] rounded-xl px-2.5 py-1.5 leading-snug">
                                💡 {entry.aiNote}
                              </p>
                            )}
                            <div className="space-y-1">
                              {entry.aiBreakdown!.map((it, idx) => (
                                <div
                                  key={`${it.name}_${idx}`}
                                  className="flex items-center justify-between gap-2 text-[11.5px] px-1"
                                >
                                  <span className="text-[#27332C] font-semibold truncate">
                                    {it.name}{' '}
                                    <span className="text-[#78827C] font-normal">
                                      ({it.grams} g)
                                    </span>
                                  </span>
                                  <span className="text-[#4B5650] font-bold shrink-0">
                                    {Math.round(it.kcal)} kcal · B {formatPlNumber(it.protein, 0)}g
                                  </span>
                                </div>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenEntryDetail(entry)}
                              className="w-full mt-1 py-1.5 px-3 rounded-xl bg-[#F4F9F5] hover:bg-[#E7F3EA] border border-[#D4E6D9] text-[11.5px] font-extrabold text-[#124B38] flex items-center justify-center gap-1.5 transition"
                            >
                              <Sparkles className="w-3.5 h-3.5" /> Popraw składniki lub doprecyzuj AI
                            </button>
                          </div>
                        )}

                        {isMenuOpen && (
                          <>
                            <div
                              className="fixed inset-0 z-10"
                              onClick={() => setMenuEntryId(null)}
                              aria-hidden="true"
                            />
                            <div className="absolute right-0 top-9 z-20 bg-white border border-[#E2DDD1] rounded-2xl shadow-xl py-1.5 w-48">
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuEntryId(null);
                                  onOpenEntryDetail(entry);
                                }}
                                className="w-full px-3.5 py-2 text-left text-xs font-bold text-[#1D2721] hover:bg-[#F6F4EE]"
                              >
                                {recipe ||
                                entry.customIngredients?.length ||
                                entry.customSteps?.length
                                  ? 'Przepis i porcja'
                                  : 'Edytuj wpis'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuEntryId(null);
                                  onSwapEntry(entry);
                                }}
                                className="w-full px-3.5 py-2 text-left text-xs font-bold text-[#1D2721] hover:bg-[#F6F4EE] flex items-center gap-2"
                              >
                                <RefreshCw className="w-3.5 h-3.5 text-[#175941]" /> Zamień posiłek
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuEntryId(null);
                                  onDeleteEntry(entry.id);
                                }}
                                className="w-full px-3.5 py-2 text-left text-xs font-bold text-rose-700 hover:bg-rose-50 flex items-center gap-2"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Usuń z dnia
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          }

          const prevSlotEntries = isSweetsSlot ? undefined : yesterdayBySlot.get(slot.id);
          const prevTitle = prevSlotEntries?.[0]
            ? prevSlotEntries[0].recipeId
              ? recipesMap.get(prevSlotEntries[0].recipeId)?.name
              : prevSlotEntries[0].productId
                ? productsMap.get(prevSlotEntries[0].productId)?.name
                : prevSlotEntries[0].customTitle
            : undefined;

          return (
            <div
              key={slot.id}
              className={`bg-white/85 hover:bg-white rounded-[22px] p-3.5 border border-dashed shadow-[0_2px_10px_rgba(20,45,32,0.02)] space-y-2 transition ${
                isSweetsSlot ? 'border-[#E2D0BC]' : 'border-[#D6D1C4]'
              }`}
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenAddMeal(slot.id)}
                  className="min-w-0 flex-1 text-left flex items-center gap-3 active:scale-[0.99] transition"
                >
                  <div
                    className={`w-[46px] h-[46px] rounded-[14px] ${slotVisual.bgClass} text-xl flex items-center justify-center shrink-0 select-none`}
                  >
                    {slotVisual.emoji}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[14.5px] font-extrabold text-[#16231B] leading-snug">
                      {slot.name}
                    </div>
                    <div className="text-[11.5px] text-[#7A847E] mt-0.5">
                      {isSweetsSlot
                        ? 'Opcjonalnie — zapisz, jeśli dziś były słodycze'
                        : 'Dodaj produkt, przepis lub policz AI'}
                    </div>
                  </div>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenAiMealLog(slot.id)}
                    aria-label={`Policz AI: ${slot.name}`}
                    className="px-2.5 py-1.5 rounded-xl bg-[#124B38] text-[#A8E870] text-xs font-extrabold flex items-center gap-1 active:scale-95 transition"
                  >
                    <Camera className="w-3.5 h-3.5" /> AI
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenBarcodeScanner(slot.id)}
                    aria-label={`Skanuj kod: ${slot.name}`}
                    className="px-2 py-1.5 rounded-xl bg-[#EEF5EE] text-[#175941] text-xs font-extrabold flex items-center gap-1 active:scale-95 transition"
                  >
                    <ScanBarcode className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAddMeal(slot.id)}
                    className="px-2.5 py-1.5 rounded-xl bg-[#F2EFE8] text-[#175941] text-xs font-extrabold active:scale-95 transition"
                  >
                    Baza
                  </button>
                </div>
              </div>

              {prevSlotEntries && prevSlotEntries.length > 0 && (
                <button
                  type="button"
                  onClick={() => onRepeatFromYesterday(slot.id)}
                  className="w-full py-1.5 px-3 rounded-xl bg-[#F5F9F2] hover:bg-[#EBF4E6] border border-[#D8EBD0] text-[11.5px] font-bold text-[#14533C] flex items-center justify-between gap-2 transition"
                >
                  <span className="truncate">
                    ↺ Powtórz z wczoraj{prevTitle ? `: ${prevTitle}` : ''}
                  </span>
                  <span className="shrink-0 text-[10.5px] font-extrabold">+1 klik</span>
                </button>
              )}
            </div>
          );
        })}

        {extraEntries.map((entry) => renderMealCard(entry))}

        <button
          type="button"
          onClick={() => onOpenAddMeal()}
          className="w-full py-3 rounded-[20px] border border-dashed border-[#C9C4B7] bg-[#FAF8F3] hover:bg-white text-xs font-bold text-[#2C3730] flex items-center justify-center gap-1.5 transition"
        >
          <Plus className="w-4 h-4 text-[#175941]" /> Dodaj posiłek lub przekąskę
        </button>
      </div>
    </div>
  );
};
