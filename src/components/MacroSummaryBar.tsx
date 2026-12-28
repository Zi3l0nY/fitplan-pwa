import React, { useMemo, useState } from 'react';
import { ChevronUp } from 'lucide-react';
import { DailyTargetSnapshot, PlannedMealEntry, Product, Recipe, UserSettings } from '../types';
import {
  calcEntryMacros,
  formatPlNumber,
  getRelativeDayTitle,
  getTargetsForDate,
  sumMacros
} from '../utils/nutrition';

interface MacroSummaryBarProps {
  dateIso: string;
  todayIso: string;
  settings: UserSettings;
  dailyTargets?: Record<string, DailyTargetSnapshot>;
  entries: PlannedMealEntry[];
  recipesMap: Map<string, Recipe>;
  productsMap: Map<string, Product>;
}

export const MacroSummaryBar: React.FC<MacroSummaryBarProps> = ({
  dateIso,
  todayIso,
  settings,
  dailyTargets,
  entries,
  recipesMap,
  productsMap
}) => {
  const [expanded, setExpanded] = useState(false);

  const dayTargets = useMemo(
    () => getTargetsForDate(dateIso, settings, dailyTargets),
    [dateIso, settings, dailyTargets]
  );

  const dayEntries = useMemo(
    () => entries.filter((e) => e.date === dateIso),
    [entries, dateIso]
  );

  const eatenMacros = useMemo(
    () =>
      sumMacros(
        dayEntries
          .filter((e) => e.eaten)
          .map((e) => calcEntryMacros(e, recipesMap, productsMap))
      ),
    [dayEntries, recipesMap, productsMap]
  );

  const plannedMacros = useMemo(
    () => sumMacros(dayEntries.map((e) => calcEntryMacros(e, recipesMap, productsMap))),
    [dayEntries, recipesMap, productsMap]
  );

  const kcalPct =
    dayTargets.kcal > 0
      ? Math.min(100, (eatenMacros.kcal / dayTargets.kcal) * 100)
      : 0;
  const overKcal = eatenMacros.kcal > dayTargets.kcal * 1.03;
  const remainingKcal = Math.round(dayTargets.kcal - eatenMacros.kcal);
  const remainingProtein = Math.max(0, Math.round(dayTargets.protein - eatenMacros.protein));

  const dayBadge =
    dateIso !== todayIso ? getRelativeDayTitle(dateIso, todayIso) : null;

  const macroRows = [
    {
      label: 'Białko',
      short: 'B',
      current: Math.round(eatenMacros.protein),
      target: dayTargets.protein,
      barColor: 'bg-[#A8E870]',
      dotColor: 'bg-[#A8E870]'
    },
    {
      label: 'Tłuszcze',
      short: 'T',
      current: Math.round(eatenMacros.fat),
      target: dayTargets.fat,
      barColor: 'bg-[#F3A867]',
      dotColor: 'bg-[#F3A867]'
    },
    {
      label: 'Węgle',
      short: 'W',
      current: Math.round(eatenMacros.carbs),
      target: dayTargets.carbs,
      barColor: 'bg-[#B395F6]',
      dotColor: 'bg-[#B395F6]'
    }
  ];

  return (
    <div className="max-w-md mx-auto px-3 pb-1.5 pointer-events-auto">
      <div className="bg-[#124B38] text-white rounded-[18px] shadow-[0_-4px_18px_rgba(18,75,56,0.2)] border border-white/10 overflow-hidden">
        {/* Expanded detailed breakdown */}
        {expanded && (
          <div className="px-3.5 pt-3 pb-2.5 border-b border-white/10 space-y-2.5">
            <div className="space-y-2">
              {macroRows.map((row) => {
                const pct = row.target > 0 ? Math.min(100, (row.current / row.target) * 100) : 0;
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-baseline justify-between text-[12px]">
                      <span className="font-bold text-white">{row.label}</span>
                      <span className="font-medium text-white/90">
                        {row.current} / {row.target} g
                      </span>
                    </div>
                    <div className="h-[6px] w-full rounded-full bg-[#255E4A] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${row.barColor} transition-all duration-300`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-1.5 border-t border-white/10 flex items-center justify-between gap-2 text-[11.5px]">
              <span className="text-white/80 font-medium">
                {remainingKcal >= 0 ? (
                  <>
                    Zostało:{' '}
                    <strong className="text-[#A8E870] font-extrabold">
                      {formatPlNumber(remainingKcal, 0)} kcal
                    </strong>
                  </>
                ) : (
                  <>
                    Ponad cel:{' '}
                    <strong className="text-[#F3A867] font-extrabold">
                      +{formatPlNumber(Math.abs(remainingKcal), 0)} kcal
                    </strong>
                  </>
                )}
              </span>
              <span className="text-white/80 font-medium shrink-0">
                {remainingProtein > 0 ? (
                  <>
                    Białko:{' '}
                    <strong className="text-white font-bold">-{remainingProtein} g</strong>
                  </>
                ) : (
                  <strong className="text-[#A8E870] font-bold">Białko ✓</strong>
                )}
              </span>
            </div>

            {dayEntries.length > 0 &&
              Math.round(plannedMacros.kcal) !== Math.round(eatenMacros.kcal) && (
                <div className="flex items-center justify-between text-[10.5px] text-white/70">
                  <span>Zaplanowano łącznie:</span>
                  <span className="font-semibold text-white/90">
                    {Math.round(plannedMacros.kcal)} kcal · B {Math.round(plannedMacros.protein)}g ·
                    T {Math.round(plannedMacros.fat)}g · W {Math.round(plannedMacros.carbs)}g
                  </span>
                </div>
              )}
          </div>
        )}

        {/* Always-visible compact bar (tap to expand/collapse) */}
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="w-full px-3.5 py-2 text-left space-y-1.5 active:bg-white/5 transition"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-1.5 min-w-0">
              {dayBadge && (
                <span className="px-1.5 py-0.5 rounded-md bg-white/15 text-[9.5px] font-bold text-white/90 shrink-0">
                  {dayBadge}
                </span>
              )}
              <span
                className={`text-[14.5px] font-extrabold tracking-tight leading-none ${
                  overKcal ? 'text-[#F3A867]' : 'text-[#A8E870]'
                }`}
              >
                {Math.round(eatenMacros.kcal)}
              </span>
              <span className="text-[11px] font-medium text-white/75 truncate">
                / {dayTargets.kcal} kcal
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0 text-[11px] font-bold text-white/95">
              {macroRows.map((row) => (
                <span key={row.short} className="inline-flex items-center gap-1">
                  <span className={`w-1.5 h-1.5 rounded-full ${row.dotColor}`} />
                  <span>
                    {row.short} {row.current}
                  </span>
                </span>
              ))}
              <ChevronUp
                className={`w-3.5 h-3.5 text-white/70 transition-transform duration-200 ${
                  expanded ? 'rotate-180' : ''
                }`}
              />
            </div>
          </div>

          <div className="h-[4px] w-full rounded-full bg-[#255E4A] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                overKcal ? 'bg-[#F3A867]' : 'bg-[#A8E870]'
              }`}
              style={{ width: `${kcalPct}%` }}
            />
          </div>
        </button>
      </div>
    </div>
  );
};
