import React, { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  Plus,
  Search,
  Sparkles
} from 'lucide-react';
import {
  DailyTargetSnapshot,
  MealSlotConfig,
  PlannedMealEntry,
  Product,
  Recipe,
  UserSettings
} from '../types';
import {
  addDaysISO,
  calcEntryMacros,
  formatPlNumber,
  formatPolishLongDate,
  getRelativeDayTitle,
  getTargetsForDate,
  sumMacros
} from '../utils/nutrition';

interface HistoryViewProps {
  todayIso: string;
  settings: UserSettings;
  dailyTargets?: Record<string, DailyTargetSnapshot>;
  entries: PlannedMealEntry[];
  recipesMap: Map<string, Recipe>;
  productsMap: Map<string, Product>;
  onRepeatEntryToday: (entry: PlannedMealEntry) => void;
  onJumpToDay: (iso: string) => void;
}

type RangeFilter = '7' | '30' | 'all';

export const HistoryView: React.FC<HistoryViewProps> = ({
  todayIso,
  settings,
  dailyTargets,
  entries,
  recipesMap,
  productsMap,
  onRepeatEntryToday,
  onJumpToDay
}) => {
  const [range, setRange] = useState<RangeFilter>('30');
  const [query, setQuery] = useState('');
  const [expandedDates, setExpandedDates] = useState<Record<string, boolean>>(() => ({
    [todayIso]: true,
    [addDaysISO(todayIso, -1)]: true
  }));

  const slotMap = useMemo(() => {
    const m = new Map<string, MealSlotConfig>();
    settings.mealSlots.forEach((s) => m.set(s.id, s));
    return m;
  }, [settings.mealSlots]);

  const getEntryTitle = (entry: PlannedMealEntry): string => {
    if (entry.kind === 'recipe' && entry.recipeId) {
      return recipesMap.get(entry.recipeId)?.name || 'Przepis';
    }
    if (entry.kind === 'product' && entry.productId) {
      const p = productsMap.get(entry.productId);
      return p ? `${p.name} (${entry.grams ?? 100} g)` : 'Produkt';
    }
    return entry.customTitle || 'Posiłek';
  };

  const minIso = useMemo(() => {
    if (range === '7') return addDaysISO(todayIso, -6);
    if (range === '30') return addDaysISO(todayIso, -29);
    return null;
  }, [range, todayIso]);

  const groupedDays = useMemo(() => {
    const q = query.trim().toLowerCase();
    const byDate = new Map<string, PlannedMealEntry[]>();

    for (const e of entries) {
      if (!e.eaten) continue;
      if (minIso && e.date < minIso) continue;
      if (q) {
        const titleMatch = getEntryTitle(e).toLowerCase().includes(q);
        const breakdownMatch = (e.aiBreakdown ?? []).some((b) =>
          b.name.toLowerCase().includes(q)
        );
        if (!titleMatch && !breakdownMatch) continue;
      }
      const list = byDate.get(e.date) ?? [];
      list.push(e);
      byDate.set(e.date, list);
    }

    return Array.from(byDate.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([iso, dayEntries]) => {
        const sorted = [...dayEntries].sort((a, b) => {
          const pa = a.time.length === 4 ? `0${a.time}` : a.time;
          const pb = b.time.length === 4 ? `0${b.time}` : b.time;
          return pa.localeCompare(pb);
        });
        const totals = sumMacros(
          sorted.map((e) => calcEntryMacros(e, recipesMap, productsMap))
        );
        return { iso, entries: sorted, totals };
      });
  }, [entries, minIso, query, recipesMap, productsMap]);

  const summaryStats = useMemo(() => {
    if (groupedDays.length === 0) {
      return { avgKcal: 0, avgProtein: 0, daysInTarget: 0 };
    }
    const totalKcal = groupedDays.reduce((s, d) => s + d.totals.kcal, 0);
    const totalProtein = groupedDays.reduce((s, d) => s + d.totals.protein, 0);
    const daysInTarget = groupedDays.filter((d) => {
      const dayTarget = getTargetsForDate(d.iso, settings, dailyTargets);
      return d.totals.kcal <= dayTarget.kcal * 1.05;
    }).length;
    return {
      avgKcal: Math.round(totalKcal / groupedDays.length),
      avgProtein: Math.round(totalProtein / groupedDays.length),
      daysInTarget
    };
  }, [groupedDays, settings, dailyTargets]);

  const toggleDate = (iso: string) => {
    setExpandedDates((prev) => ({ ...prev, [iso]: !prev[iso] }));
  };

  return (
    <div className="px-4 pb-6 space-y-4">
      <div className="pt-1 flex items-center justify-between gap-2">
        <div>
          <h1 className="text-[26px] font-extrabold tracking-tight text-[#16231B] leading-none">
            Historia
          </h1>
          <p className="text-xs text-[#6E7771] mt-1">
            Co jadłeś w poprzednich dniach · 1 klik, aby powtórzyć dziś
          </p>
        </div>
      </div>

      {/* Summary card */}
      {groupedDays.length > 0 && (
        <div className="bg-[#124B38] text-white rounded-[22px] p-4 shadow-[0_6px_20px_rgba(18,75,56,0.14)] grid grid-cols-3 gap-2 text-center">
          <div>
            <div className="text-[18px] font-extrabold text-[#A8E870]">
              {formatPlNumber(summaryStats.avgKcal, 0)}
            </div>
            <div className="text-[10.5px] text-white/75 font-semibold">śr. kcal / dzień</div>
          </div>
          <div>
            <div className="text-[18px] font-extrabold">
              {formatPlNumber(summaryStats.avgProtein, 0)} g
            </div>
            <div className="text-[10.5px] text-white/75 font-semibold">śr. białko</div>
          </div>
          <div>
            <div className="text-[18px] font-extrabold">
              {summaryStats.daysInTarget}/{groupedDays.length}
            </div>
            <div className="text-[10.5px] text-white/75 font-semibold">dni w limicie</div>
          </div>
        </div>
      )}

      {/* Search & Range filter */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 text-[#7A847E] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Szukaj dania lub składnika (np. schabowy, skyr)..."
            className="w-full bg-white border border-[#E4DFD2] rounded-2xl pl-9 pr-3.5 py-2.5 text-xs font-medium text-[#16231B] focus:outline-none focus:border-[#175941]"
          />
        </div>

        <div className="grid grid-cols-3 gap-1.5 bg-[#EAE6DC] p-1 rounded-2xl">
          {(
            [
              ['7', '7 dni'],
              ['30', '30 dni'],
              ['all', 'Wszystkie']
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setRange(id)}
              className={`py-1.5 rounded-xl text-xs font-bold transition ${
                range === id ? 'bg-white text-[#124B38] shadow-xs' : 'text-[#515C55]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Days list */}
      {groupedDays.length === 0 ? (
        <div className="bg-white rounded-[22px] p-6 border border-[#EAE6DC] text-center space-y-2">
          <Calendar className="w-8 h-8 text-[#96A09A] mx-auto" />
          <div className="text-sm font-extrabold text-[#16231B]">Brak zapisanych posiłków</div>
          <p className="text-xs text-[#6E7771] leading-relaxed">
            {query.trim()
              ? 'Żaden zapisany posiłek nie pasuje do wyszukiwania.'
              : 'Gdy dodasz zjedzone posiłki na zakładce Dziś (przez AI, produkt lub przepis), pojawią się tutaj dzień po dniu.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {groupedDays.map(({ iso, entries: dayEntries, totals }) => {
            const isExpanded = Boolean(expandedDates[iso] || query.trim().length > 0);
            const dayTarget = getTargetsForDate(iso, settings, dailyTargets);
            const ratio =
              dayTarget.kcal > 0
                ? Math.min(100, Math.round((totals.kcal / dayTarget.kcal) * 100))
                : 0;
            const over = totals.kcal > dayTarget.kcal * 1.03;
            const relTitle = getRelativeDayTitle(iso, todayIso);
            const showDateSub = relTitle === 'Dzisiaj' || relTitle === 'Wczoraj' || relTitle === 'Jutro';

            return (
              <div
                key={iso}
                className="bg-white rounded-[22px] border border-[#EAE6DC] shadow-[0_2px_10px_rgba(20,45,32,0.03)] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleDate(iso)}
                  className="w-full p-3.5 text-left space-y-2 active:bg-[#FAF9F5] transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[15px] font-extrabold text-[#16231B] leading-tight">
                        {showDateSub ? `${relTitle} · ${formatPolishLongDate(iso)}` : formatPolishLongDate(iso)}
                      </div>
                      <div className="text-[11.5px] text-[#6E7771] mt-0.5">
                        {dayEntries.length}{' '}
                        {dayEntries.length === 1
                          ? 'posiłek'
                          : dayEntries.length < 5
                            ? 'posiłki'
                            : 'posiłków'}{' '}
                        · B {Math.round(totals.protein)}g · T {Math.round(totals.fat)}g · W{' '}
                        {Math.round(totals.carbs)}g
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div
                          className={`text-[15px] font-extrabold leading-none ${
                            over ? 'text-[#C86419]' : 'text-[#124B38]'
                          }`}
                        >
                          {Math.round(totals.kcal)} kcal
                        </div>
                        <div className="text-[10.5px] text-[#6E7771] mt-0.5">
                          z {dayTarget.kcal}
                        </div>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-[#6E7771] transition-transform ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="h-1.5 w-full rounded-full bg-[#EFECE4] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        over ? 'bg-[#F3A867]' : 'bg-[#196A48]'
                      }`}
                      style={{ width: `${ratio}%` }}
                    />
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-3.5 pb-3.5 pt-1 border-t border-[#F0EDE5] space-y-2">
                    {dayEntries.map((entry) => {
                      const macros = calcEntryMacros(entry, recipesMap, productsMap);
                      const slotName = slotMap.get(entry.slotId)?.name || 'Posiłek';
                      const title = getEntryTitle(entry);
                      const hasAi = Boolean(entry.aiBreakdown && entry.aiBreakdown.length > 0);

                      return (
                        <div
                          key={entry.id}
                          className="bg-[#FAF9F5] border border-[#EAE6DC] rounded-2xl p-2.5 space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-semibold text-[#6E7771]">
                                <span>{slotName}</span>
                                {hasAi && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#E5F4D8] text-[#1A5632] text-[9.5px] font-extrabold inline-flex items-center gap-0.5">
                                    <Sparkles className="w-2.5 h-2.5" />
                                    {entry.aiSource === 'label'
                                      ? 'AI etykieta'
                                      : entry.aiSource === 'photo'
                                        ? 'AI zdjęcie'
                                        : 'AI opis'}
                                  </span>
                                )}
                              </div>
                              <div className="text-[13.5px] font-extrabold text-[#16231B] leading-snug mt-0.5">
                                {title}
                              </div>
                              <div className="text-[11.5px] text-[#4E5952] font-semibold mt-0.5">
                                {Math.round(macros.kcal)} kcal · B{' '}
                                {formatPlNumber(macros.protein, 0)}g · T{' '}
                                {formatPlNumber(macros.fat, 0)}g · W{' '}
                                {formatPlNumber(macros.carbs, 0)}g
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => onRepeatEntryToday(entry)}
                              className="shrink-0 px-2.5 py-1.5 rounded-xl bg-[#124B38] text-white text-[11px] font-extrabold flex items-center gap-1 active:scale-95 transition"
                            >
                              <Plus className="w-3 h-3 text-[#A8E870]" /> Dziś
                            </button>
                          </div>

                          {hasAi && (
                            <div className="pt-1 border-t border-[#EAE6DC]/80 space-y-0.5">
                              {entry.aiBreakdown!.map((it, i) => (
                                <div
                                  key={`${it.name}_${i}`}
                                  className="flex items-center justify-between text-[11px] text-[#5B665F]"
                                >
                                  <span className="truncate">
                                    • {it.name} ({it.grams} g)
                                  </span>
                                  <span className="shrink-0 font-semibold">
                                    {Math.round(it.kcal)} kcal
                                  </span>
                                </div>
                              ))}
                              {entry.aiNote && (
                                <div className="text-[10.5px] text-[#6E7771] italic pt-0.5">
                                  {entry.aiNote}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => onJumpToDay(iso)}
                        className="text-[11.5px] font-bold text-[#175941] hover:underline"
                      >
                        Otwórz ten dzień w zakładce Dziś →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
