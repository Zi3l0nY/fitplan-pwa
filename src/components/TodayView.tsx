import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Trash2,
  X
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
  onSwapEntry: (entry: PlannedMealEntry) => void;
  onDeleteEntry: (entryId: string) => void;
  onSaveWeight: (date: string, weightKg: number, note?: string) => void;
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
  onSwapEntry,
  onDeleteEntry,
  onSaveWeight
}) => {
  const [menuEntryId, setMenuEntryId] = useState<string | null>(null);
  const [weightModalOpen, setWeightModalOpen] = useState(false);

  const dayWeight = useMemo(
    () => weights.find((w) => w.date === selectedDate),
    [weights, selectedDate]
  );
  const latestWeight = useMemo(() => {
    if (weights.length === 0) return undefined;
    return [...weights].sort((a, b) => b.date.localeCompare(a.date))[0];
  }, [weights]);

  const [weightInput, setWeightInput] = useState('');
  const [weightNote, setWeightNote] = useState('');

  const openWeightModal = () => {
    setWeightInput(
      dayWeight
        ? String(dayWeight.weightKg)
        : latestWeight
          ? String(latestWeight.weightKg)
          : '80.0'
    );
    setWeightNote(dayWeight?.note ?? '');
    setWeightModalOpen(true);
  };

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

  const batchBadge = useMemo(() => {
    const batchEntry = dayEntries.find(
      (e) => e.batchTotalDays && e.batchTotalDays > 1 && e.batchDayIndex
    );
    if (!batchEntry) return null;
    return `Dzień ${batchEntry.batchDayIndex} z ${batchEntry.batchTotalDays}`;
  }, [dayEntries]);

  // SVG Ring math
  const radius = 47;
  const circumference = 2 * Math.PI * radius;
  const kcalRatio =
    settings.targetKcal > 0 ? Math.min(1, eatenMacros.kcal / settings.targetKcal) : 0;
  const strokeDashoffset = circumference * (1 - kcalRatio);
  const overKcal = eatenMacros.kcal > settings.targetKcal * 1.03;

  const macroRows = [
    {
      label: 'Białko',
      current: Math.round(eatenMacros.protein),
      target: settings.targetProtein,
      barColor: 'bg-[#A6EA6E]'
    },
    {
      label: 'Tłuszcze',
      current: Math.round(eatenMacros.fat),
      target: settings.targetFat,
      barColor: 'bg-[#F3A867]'
    },
    {
      label: 'Węgle',
      current: Math.round(eatenMacros.carbs),
      target: settings.targetCarbs,
      barColor: 'bg-[#B395F6]'
    }
  ];

  const dayTitle = getRelativeDayTitle(selectedDate, todayIso);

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

        {/* Bathroom scale icon button */}
        <button
          type="button"
          onClick={openWeightModal}
          aria-label="Zapisz pomiar wagi"
          title={dayWeight ? `Waga: ${dayWeight.weightKg} kg` : 'Dodaj dzisiejszą wagę'}
          className="relative w-10 h-10 rounded-full border border-[#CFCAC0] bg-[#FAF8F3] flex items-center justify-center text-[#2B352E] active:scale-95 transition"
        >
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3" y="3" width="18" height="18" rx="4" />
            <path d="M8 8.5a4.5 4.5 0 0 1 8 0" />
            <path d="M12 9l1.5-2" />
          </svg>
          {dayWeight && (
            <span className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full bg-[#196A48] border-2 border-[#F6F4EE]" />
          )}
        </button>
      </div>

      {/* Dark emerald macro summary card */}
      <div className="bg-[#124B38] text-white rounded-[24px] p-4 shadow-[0_6px_20px_rgba(18,75,56,0.16)]">
        <div className="flex items-center gap-4">
          {/* Circular Kcal Ring */}
          <div className="relative w-[116px] h-[116px] shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 116 116">
              <circle
                cx="58"
                cy="58"
                r={radius}
                fill="none"
                stroke="#255E4A"
                strokeWidth="10"
              />
              <circle
                cx="58"
                cy="58"
                r={radius}
                fill="none"
                stroke={overKcal ? '#F3A867' : '#A6EA6E'}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-500 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
              <span className="text-[24px] font-extrabold leading-none tracking-tight">
                {Math.round(eatenMacros.kcal)}
              </span>
              <span className="text-[11.5px] text-white/80 font-medium mt-1">
                z {settings.targetKcal} kcal
              </span>
            </div>
          </div>

          {/* Right macro bars */}
          <div className="flex-1 min-w-0 space-y-2.5">
            {macroRows.map((row) => {
              const pct = row.target > 0 ? Math.min(100, (row.current / row.target) * 100) : 0;
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-baseline justify-between text-[12.5px]">
                    <span className="font-bold text-white">{row.label}</span>
                    <span className="font-medium text-white/90">
                      {row.current} / {row.target} g
                    </span>
                  </div>
                  <div className="h-[7px] w-full rounded-full bg-[#255E4A] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${row.barColor} transition-all duration-500 ease-out`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {dayEntries.length > 0 && Math.round(plannedMacros.kcal) !== Math.round(eatenMacros.kcal) && (
          <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-[11px] text-white/75">
            <span>Zaplanowano łącznie na dzień:</span>
            <span className="font-semibold text-white/95">
              {Math.round(plannedMacros.kcal)} kcal · B {Math.round(plannedMacros.protein)}g · T{' '}
              {Math.round(plannedMacros.fat)}g · W {Math.round(plannedMacros.carbs)}g
            </span>
          </div>
        )}
      </div>

      {/* Meals header */}
      <div className="flex items-center justify-between pt-1">
        <h2 className="text-[22px] font-extrabold tracking-tight text-[#16231B]">Posiłki</h2>
        {batchBadge ? (
          <span className="px-3.5 py-1 rounded-full bg-[#DCF4C6] text-[#1A5632] text-[12px] font-bold">
            {batchBadge}
          </span>
        ) : (
          dayEntries.length > 0 && (
            <span className="px-3 py-1 rounded-full bg-[#EAE6DC] text-[#3E4942] text-[12px] font-semibold">
              {dayEntries.filter((e) => e.eaten).length} z {dayEntries.length} zjedzone
            </span>
          )
        )}
      </div>

      {/* Meal cards */}
      <div className="space-y-3">
        {dayEntries.length === 0 ? (
          <div className="bg-white rounded-[22px] p-6 border border-[#EAE6DC] text-center space-y-3">
            <p className="text-sm font-semibold text-[#4A544E]">
              Brak zaplanowanych posiłków na ten dzień.
            </p>
            <button
              type="button"
              onClick={() => onOpenAddMeal()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#124B38] text-white text-xs font-bold"
            >
              <Plus className="w-4 h-4" /> Dodaj pierwszy posiłek
            </button>
          </div>
        ) : (
          dayEntries.map((entry) => {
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

            return (
              <div
                key={entry.id}
                className="relative bg-white rounded-[22px] p-3 border border-[#EAE6DC] shadow-[0_2px_10px_rgba(20,45,32,0.03)] flex items-center gap-3.5 transition"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (recipe) onOpenEntryDetail(entry);
                  }}
                  className="shrink-0 text-left focus:outline-none"
                >
                  <FoodAvatar
                    src={recipe?.image}
                    alt={title}
                    group={recipe?.group || (entry.kind === 'product' ? 'gotowce' : 'inne')}
                    sizeClass="w-[76px] h-[76px]"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (recipe) onOpenEntryDetail(entry);
                  }}
                  className="min-w-0 flex-1 text-left focus:outline-none"
                >
                  <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-medium text-[#6E7771]">
                    <span>
                      {entry.isSurprise ? '🎁 Niespodzianka' : slotName} · {entry.time}
                    </span>
                    {entry.servings !== 1 && (
                      <span className="text-[#175941] font-bold">
                        ({formatPlNumber(entry.servings)}x)
                      </span>
                    )}
                    {entry.reducedForSurprise && (
                      <span className="px-1.5 py-0.2 rounded bg-[#FFF0DC] text-[#9A4E12] text-[10px] font-bold">
                        Mniejsza porcja pod słodkość
                      </span>
                    )}
                  </div>
                  <div className="text-[15.5px] font-extrabold text-[#16231B] leading-[1.24] mt-0.5 line-clamp-2">
                    {title}
                  </div>
                  <div className="text-[12.5px] text-[#6E7771] mt-0.5 truncate">{subtitle}</div>
                  <div className="text-[13px] font-medium text-[#333D37] mt-0.5">
                    {formatPlNumber(macros.kcal)} kcal
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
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

                {/* Quick context menu */}
                {isMenuOpen && (
                  <div className="absolute right-3 top-14 z-20 bg-white border border-[#E2DDD1] rounded-2xl shadow-xl py-1.5 w-48">
                    {recipe && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuEntryId(null);
                          onOpenEntryDetail(entry);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-bold text-[#1D2721] hover:bg-[#F6F4EE]"
                      >
                        Przepis i porcja
                      </button>
                    )}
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
                )}
              </div>
            );
          })
        )}

        {dayEntries.length > 0 && (
          <button
            type="button"
            onClick={() => onOpenAddMeal()}
            className="w-full py-3 rounded-[20px] border border-dashed border-[#C9C4B7] bg-[#FAF8F3] hover:bg-white text-xs font-bold text-[#2C3730] flex items-center justify-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4 text-[#175941]" /> Dodaj posiłek lub przekąskę
          </button>
        )}
      </div>

      {/* Quick weight modal */}
      {weightModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-xs rounded-[24px] p-5 border border-[#EAE6DC] shadow-2xl space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#16231B]">Pomiar wagi</h3>
              <button
                type="button"
                onClick={() => setWeightModalOpen(false)}
                className="w-7 h-7 rounded-full bg-[#F2EFE8] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#6B746E]">{formatPolishLongDate(selectedDate)}</p>
            <div>
              <label className="block text-xs font-bold text-[#2D3831] mb-1">Masa ciała (kg)</label>
              <input
                type="number"
                step="0.1"
                min="30"
                max="300"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2.5 text-lg font-extrabold text-[#16231B]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#2D3831] mb-1">
                Notatka (opcjonalnie)
              </label>
              <input
                type="text"
                value={weightNote}
                onChange={(e) => setWeightNote(e.target.value)}
                placeholder="np. na czczo po treningu"
                className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-medium"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                const val = Number(weightInput.replace(',', '.'));
                if (val > 20 && val < 350) {
                  onSaveWeight(selectedDate, Math.round(val * 10) / 10, weightNote.trim() || undefined);
                  setWeightModalOpen(false);
                }
              }}
              className="w-full py-2.5 rounded-xl bg-[#124B38] text-white text-xs font-bold"
            >
              Zapisz wagę
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
