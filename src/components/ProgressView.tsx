import React, { useMemo, useState } from 'react';
import { Plus, Scale, Settings2, Sparkles, Target, Trash2, TrendingDown } from 'lucide-react';
import {
  DailyTargetSnapshot,
  PlannedMealEntry,
  Product,
  Recipe,
  UserSettings,
  WeightEntry
} from '../types';
import {
  addDaysISO,
  calcEntryMacros,
  calculateTargetsFromWeight,
  formatPlNumber,
  formatPolishLongDate,
  formatPolishShortDay,
  getGoalDeltaLabel,
  getTargetsForDate,
  round2,
  sumMacros
} from '../utils/nutrition';

interface ProgressViewProps {
  todayIso: string;
  settings: UserSettings;
  dailyTargets?: Record<string, DailyTargetSnapshot>;
  weights: WeightEntry[];
  entries: PlannedMealEntry[];
  recipesMap: Map<string, Recipe>;
  productsMap: Map<string, Product>;
  onSaveWeight: (date: string, weightKg: number, note?: string) => void;
  onDeleteWeight: (date: string) => void;
  onOpenSettings: () => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  todayIso,
  settings,
  dailyTargets,
  weights,
  entries,
  recipesMap,
  productsMap,
  onSaveWeight,
  onDeleteWeight,
  onOpenSettings
}) => {
  const sortedWeights = useMemo(
    () => [...weights].sort((a, b) => a.date.localeCompare(b.date)),
    [weights]
  );

  const latest = sortedWeights[sortedWeights.length - 1];
  const first = sortedWeights[0];
  const diffKg = latest && first ? round2(latest.weightKg - first.weightKg) : 0;

  const [dateInput, setDateInput] = useState(todayIso);
  const [kgInput, setKgInput] = useState(latest ? String(latest.weightKg) : '');
  const [noteInput, setNoteInput] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const parsedKgInput = Number(kgInput.replace(',', '.'));
  const willBeLatest = !latest || dateInput >= latest.date;
  const previewTargets = useMemo(() => {
    const profile = settings.bodyProfile;
    if (!profile?.autoAdaptTargets) return null;
    if (!(parsedKgInput > 20 && parsedKgInput < 350)) return null;
    return calculateTargetsFromWeight(parsedKgInput, profile);
  }, [settings.bodyProfile, parsedKgInput]);

  // Last 7 days calorie intake bars
  const last7Days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysISO(todayIso, i - 6);
      const dayEntries = entries.filter((e) => e.date === iso && e.eaten);
      const m = sumMacros(dayEntries.map((e) => calcEntryMacros(e, recipesMap, productsMap)));
      return {
        iso,
        short: formatPolishShortDay(iso),
        kcal: Math.round(m.kcal),
        protein: Math.round(m.protein)
      };
    });
  }, [todayIso, entries, recipesMap, productsMap]);

  const activeCalDays = last7Days.filter((d) => d.kcal > 0);
  const avgKcal7d =
    activeCalDays.length > 0
      ? Math.round(activeCalDays.reduce((s, d) => s + d.kcal, 0) / activeCalDays.length)
      : 0;

  const handleAddWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(kgInput.replace(',', '.'));
    if (!dateInput || !(val > 20 && val < 350)) return;
    const rounded = Math.round(val * 10) / 10;
    onSaveWeight(dateInput, rounded, noteInput.trim() || undefined);
    setNoteInput('');
    if (settings.bodyProfile?.autoAdaptTargets && willBeLatest && previewTargets) {
      setSavedNotice(
        `Zapisano ${formatPlNumber(rounded, 1)} kg · Cele dopasowane: ${previewTargets.targetKcal} kcal (B ${previewTargets.targetProtein}g / T ${previewTargets.targetFat}g / W ${previewTargets.targetCarbs}g).`
      );
    } else {
      setSavedNotice(`Zapisano pomiar ${formatPlNumber(rounded, 1)} kg w historii.`);
    }
  };

  // Weight SVG chart coordinates
  const chartPoints = useMemo(() => {
    const recent = sortedWeights.slice(-14);
    if (recent.length < 2) return null;
    const values = recent.map((w) => w.weightKg);
    if (settings.goalWeightKg) values.push(settings.goalWeightKg);
    const minW = Math.min(...values) - 0.6;
    const maxW = Math.max(...values) + 0.6;
    const span = Math.max(1, maxW - minW);

    const width = 320;
    const height = 130;
    const padX = 16;
    const padY = 18;

    const pts = recent.map((w, idx) => {
      const x = padX + (idx / (recent.length - 1)) * (width - padX * 2);
      const y = height - padY - ((w.weightKg - minW) / span) * (height - padY * 2);
      return { x, y, w };
    });

    const goalY =
      settings.goalWeightKg !== undefined
        ? height - padY - ((settings.goalWeightKg - minW) / span) * (height - padY * 2)
        : null;

    return { pts, width, height, goalY };
  }, [sortedWeights, settings.goalWeightKg]);

  const maxBarKcal = Math.max(
    settings.targetKcal * 1.15,
    ...last7Days.map((d) => d.kcal),
    1000
  );

  return (
    <div className="px-4 pb-6 space-y-4">
      <div className="pt-1">
        <h1 className="text-[28px] font-extrabold tracking-tight text-[#16231B] leading-none">
          Postępy
        </h1>
      </div>

      {/* Top KPI cards */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-[#124B38] text-white rounded-2xl p-3">
          <div className="text-[11px] text-white/75 flex items-center gap-1">
            <Scale className="w-3.5 h-3.5 text-[#A8E870]" /> Waga
          </div>
          <div className="text-lg font-extrabold mt-0.5">
            {latest ? `${formatPlNumber(latest.weightKg, 1)} kg` : '—'}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-3 border border-[#EAE6DC]">
          <div className="text-[11px] text-[#6B746E] flex items-center gap-1">
            <TrendingDown className="w-3.5 h-3.5 text-[#175941]" /> Zmiana
          </div>
          <div
            className={`text-lg font-extrabold mt-0.5 ${
              diffKg <= 0 ? 'text-[#155E42]' : 'text-[#2D3831]'
            }`}
          >
            {sortedWeights.length >= 2
              ? `${diffKg > 0 ? '+' : ''}${formatPlNumber(diffKg, 1)} kg`
              : '—'}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="bg-white rounded-2xl p-3 border border-[#EAE6DC] text-left hover:border-[#C8C3B7] transition"
        >
          <div className="text-[11px] text-[#6B746E] flex items-center gap-1">
            <Target className="w-3.5 h-3.5 text-[#175941]" /> Cel wagi
          </div>
          <div className="text-lg font-extrabold text-[#16231B] mt-0.5">
            {settings.goalWeightKg ? `${formatPlNumber(settings.goalWeightKg, 1)} kg` : 'Ustaw'}
          </div>
        </button>
      </div>

      {/* Auto-adapted calorie target info card */}
      <div className="bg-white rounded-[22px] p-3.5 border border-[#EAE6DC] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11.5px] font-extrabold text-[#124B38] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#175941]" />
            {settings.bodyProfile?.autoAdaptTargets && latest
              ? `Cele dopasowane do ${formatPlNumber(latest.weightKg, 1)} kg`
              : 'Aktualny cel dzienny'}
          </div>
          <div className="text-xs font-extrabold text-[#16231B] mt-0.5">
            {settings.targetKcal} kcal · B {settings.targetProtein}g · T {settings.targetFat}g · W{' '}
            {settings.targetCarbs}g
          </div>
          {settings.bodyProfile && (
            <div className="text-[11px] text-[#6B746E] mt-0.5">
              {getGoalDeltaLabel(settings.bodyProfile.goalDeltaKcal)}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          className="shrink-0 px-3 py-2 rounded-xl bg-[#F2EFE8] hover:bg-[#E7E3D9] text-[11px] font-bold text-[#1D2721] flex items-center gap-1"
        >
          <Settings2 className="w-3.5 h-3.5" /> Profil
        </button>
      </div>

      {/* Weight Chart */}
      <div className="bg-white rounded-[22px] p-4 border border-[#EAE6DC] space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-[#16231B]">Trend masy ciała</h2>
          <span className="text-[11px] text-[#6E7771]">Ostatnie pomiary</span>
        </div>

        {chartPoints ? (
          <svg
            viewBox={`0 0 ${chartPoints.width} ${chartPoints.height}`}
            className="w-full h-36 overflow-visible"
          >
            {chartPoints.goalY !== null && (
              <line
                x1={8}
                x2={chartPoints.width - 8}
                y1={chartPoints.goalY}
                y2={chartPoints.goalY}
                stroke="#A8E870"
                strokeDasharray="4 4"
                strokeWidth="1.5"
              />
            )}
            <polyline
              fill="none"
              stroke="#124B38"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={chartPoints.pts.map((p) => `${p.x},${p.y}`).join(' ')}
            />
            {chartPoints.pts.map((p, i) => (
              <g key={p.w.date}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={4.2}
                  fill="#FFFFFF"
                  stroke="#124B38"
                  strokeWidth="2.5"
                />
                {(i === 0 || i === chartPoints.pts.length - 1) && (
                  <text
                    x={p.x}
                    y={p.y - 8}
                    textAnchor={i === 0 ? 'start' : 'end'}
                    className="fill-[#16231B] text-[10px] font-bold"
                  >
                    {formatPlNumber(p.w.weightKg, 1)}
                  </text>
                )}
              </g>
            ))}
          </svg>
        ) : (
          <p className="text-xs text-[#6B746E] py-4 text-center">
            Dodaj co najmniej 2 pomiary wagi, aby zobaczyć wykres trendu.
          </p>
        )}
      </div>

      {/* 7-day Calorie consistency */}
      <div className="bg-white rounded-[22px] p-4 border border-[#EAE6DC] space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-[#16231B]">Spożyte kalorie (7 dni)</h2>
          <span className="text-xs font-bold text-[#155E42]">
            Śr. {avgKcal7d || 0} / {settings.targetKcal} kcal
          </span>
        </div>

        <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
          {last7Days.map((d) => {
            const dayTarget = getTargetsForDate(d.iso, settings, dailyTargets);
            const hPct = Math.min(100, Math.round((d.kcal / maxBarKcal) * 100));
            const over = d.kcal > dayTarget.kcal * 1.06;
            return (
              <div key={d.iso} className="flex flex-col items-center gap-1 h-full justify-end">
                <span className="text-[9.5px] font-bold text-[#5C6660]">
                  {d.kcal > 0 ? d.kcal : ''}
                </span>
                <div className="w-full bg-[#F2EFE8] rounded-t-lg h-20 flex items-end overflow-hidden">
                  <div
                    className={`w-full rounded-t-lg transition-all ${
                      over ? 'bg-[#F3A867]' : 'bg-[#175941]'
                    }`}
                    style={{ height: `${Math.max(d.kcal > 0 ? 8 : 0, hPct)}%` }}
                  />
                </div>
                <span className="text-[10px] font-bold text-[#354039]">{d.short.weekday}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add weight form */}
      <form
        onSubmit={handleAddWeight}
        className="bg-white rounded-[22px] p-4 border border-[#EAE6DC] space-y-2.5"
      >
        <div className="text-xs font-extrabold text-[#16231B]">Dodaj nowy pomiar wagi</div>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="date"
            value={dateInput}
            onChange={(e) => setDateInput(e.target.value)}
            className="bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-bold"
          />
          <div className="flex items-center bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2">
            <input
              type="number"
              step="0.1"
              min="25"
              max="300"
              required
              value={kgInput}
              onChange={(e) => setKgInput(e.target.value)}
              placeholder="np. 84.5"
              className="w-full bg-transparent text-xs font-extrabold focus:outline-none"
            />
            <span className="text-xs font-bold text-[#6B746E]">kg</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder="Notatka (opcjonalnie)"
            className="flex-1 bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-medium"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#124B38] text-white text-xs font-bold flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Zapisz
          </button>
        </div>

        {previewTargets && (
          <div className="bg-[#EEF7EA] border border-[#D4E9CB] rounded-xl p-2.5 text-[11px] text-[#1A4D33]">
            {willBeLatest ? (
              <span>
                Po zapisaniu cele automatycznie dopasują się do:{' '}
                <strong>
                  {previewTargets.targetKcal} kcal (B {previewTargets.targetProtein}g / T{' '}
                  {previewTargets.targetFat}g / W {previewTargets.targetCarbs}g)
                </strong>
              </span>
            ) : (
              <span>
                Starsza data — wpis trafi do historii dla odniesienia, a cele pozostaną liczone z
                najnowszej wagi ({latest ? formatPlNumber(latest.weightKg, 1) : ''} kg).
              </span>
            )}
          </div>
        )}

        {savedNotice && (
          <div className="bg-[#DCF4C6] text-[#1A5632] rounded-xl p-2.5 text-[11px] font-bold">
            {savedNotice}
          </div>
        )}
      </form>

      {/* Weight log history */}
      <div className="bg-white rounded-[22px] p-4 border border-[#EAE6DC] space-y-2">
        <h2 className="text-sm font-extrabold text-[#16231B]">Historia pomiarów</h2>
        {sortedWeights.length === 0 ? (
          <p className="text-xs text-[#6B746E]">Brak zapisanych pomiarów.</p>
        ) : (
          <ul className="divide-y divide-[#F2EFE8]">
            {[...sortedWeights].reverse().map((w, idx) => (
              <li key={w.date} className="py-2 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-[#18221C] flex items-center gap-1.5">
                    <span>{formatPolishLongDate(w.date)}</span>
                    {idx === 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#DCF4C6] text-[#1A5632] text-[9.5px] font-extrabold">
                        Aktualna
                      </span>
                    )}
                  </div>
                  {w.note && <div className="text-[11px] text-[#6E7771]">{w.note}</div>}
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-extrabold text-[#14533C]">
                    {formatPlNumber(w.weightKg, 1)} kg
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteWeight(w.date)}
                    className="p-1 text-[#8A938D] hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
