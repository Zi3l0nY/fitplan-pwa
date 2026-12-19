import React, { useState } from 'react';
import {
  Calculator,
  Download,
  FilePlus2,
  ShieldCheck,
  Smartphone,
  Upload,
  X
} from 'lucide-react';
import { AppDatabase, MealSlotConfig, UserSettings } from '../types';
import { validateBackupPayload } from '../db/storage';

interface SettingsModalProps {
  db: AppDatabase;
  isPersistentStorage: boolean;
  canInstallPwa: boolean;
  onTriggerInstallPwa: () => void;
  onClose: () => void;
  onSaveSettings: (nextSettings: UserSettings) => void;
  onFullRestore: (incoming: AppDatabase) => void;
  onMergeCatalog: (incoming: Partial<AppDatabase>) => { addedRecipes: number; addedProducts: number };
  onResetSampleLogs: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  db,
  isPersistentStorage,
  canInstallPwa,
  onTriggerInstallPwa,
  onClose,
  onSaveSettings,
  onFullRestore,
  onMergeCatalog,
  onResetSampleLogs
}) => {
  const { settings } = db;
  const [appName, setAppName] = useState(settings.appName);
  const [targetKcal, setTargetKcal] = useState(String(settings.targetKcal));
  const [targetProtein, setTargetProtein] = useState(String(settings.targetProtein));
  const [targetFat, setTargetFat] = useState(String(settings.targetFat));
  const [targetCarbs, setTargetCarbs] = useState(String(settings.targetCarbs));
  const [goalWeightKg, setGoalWeightKg] = useState(
    settings.goalWeightKg ? String(settings.goalWeightKg) : ''
  );
  const [mealSlots, setMealSlots] = useState<MealSlotConfig[]>(settings.mealSlots);
  const [surpriseDays, setSurpriseDays] = useState<number[]>(
    settings.surpriseDaysOfWeek ?? [3, 6]
  );

  // TDEE Calculator state
  const [showCalc, setShowCalc] = useState(false);
  const [sex, setSex] = useState<'male' | 'female'>('male');
  const [age, setAge] = useState('28');
  const [heightCm, setHeightCm] = useState('180');
  const [weightKg, setWeightKg] = useState('84');
  const [activity, setActivity] = useState('1.55');
  const [goalDelta, setGoalDelta] = useState('-400');

  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleCalculateTdee = () => {
    const w = Number(weightKg) || 80;
    const h = Number(heightCm) || 178;
    const a = Number(age) || 28;
    const act = Number(activity) || 1.55;
    const delta = Number(goalDelta) || 0;

    const bmr = 10 * w + 6.25 * h - 5 * a + (sex === 'male' ? 5 : -161);
    const kcal = Math.max(1300, Math.round((bmr * act + delta) / 10) * 10);
    const protein = Math.round(w * 2.0);
    const fat = Math.round((kcal * 0.27) / 9);
    const carbs = Math.max(50, Math.round((kcal - protein * 4 - fat * 9) / 4));

    setTargetKcal(String(kcal));
    setTargetProtein(String(protein));
    setTargetFat(String(fat));
    setTargetCarbs(String(carbs));
    setShowCalc(false);
    setStatusMessage(`Wyliczono nowe cele: ${kcal} kcal (B ${protein}g / T ${fat}g / W ${carbs}g).`);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (appName || 'fitplan').toLowerCase().replace(/[^a-z0-9_-]/g, '');
    a.href = url;
    a.download = `${safeName}-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Pobrano kopię zapasową pliku JSON.');
  };

  const handleFileImport = (
    e: React.ChangeEvent<HTMLInputElement>,
    mode: 'merge' | 'full'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!validateBackupPayload(parsed)) {
          setStatusMessage('Nieprawidłowy format pliku kopii zapasowej.');
          return;
        }
        if (mode === 'merge') {
          const res = onMergeCatalog(parsed);
          setStatusMessage(
            `Scalono bazę! Nowe przepisy: ${res.addedRecipes}, nowe produkty: ${res.addedProducts} (istniejące zaktualizowano).`
          );
        } else {
          if (parsed.settings && Array.isArray(parsed.recipes) && Array.isArray(parsed.products)) {
            onFullRestore(parsed as AppDatabase);
            setStatusMessage('Przywrócono pełną kopię zapasową.');
          } else {
            setStatusMessage('Plik nie zawiera pełnej bazy do przywrócenia — użyj opcji Scal.');
          }
        }
      } catch {
        setStatusMessage('Nie udało się odczytać pliku JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      appName: appName.trim() || 'FitPlan',
      targetKcal: Math.max(800, Number(targetKcal) || 2400),
      targetProtein: Math.max(20, Number(targetProtein) || 160),
      targetFat: Math.max(15, Number(targetFat) || 75),
      targetCarbs: Math.max(20, Number(targetCarbs) || 270),
      goalWeightKg: goalWeightKg ? Number(goalWeightKg.replace(',', '.')) : undefined,
      mealSlots,
      surpriseDaysOfWeek: surpriseDays
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <form
        onSubmit={handleSave}
        className="bg-[#F6F4EE] w-full max-w-md max-h-[92vh] rounded-t-[28px] sm:rounded-[28px] overflow-hidden flex flex-col shadow-2xl border border-[#E5E0D4]"
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-3 bg-white border-b border-[#EAE6DC]">
          <h2 className="text-base font-extrabold text-[#16231B]">Ustawienia i dane</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F2EFE8] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 overflow-y-auto">
          {statusMessage && (
            <div className="bg-[#DCF4C6] text-[#1A5632] rounded-2xl p-3 text-xs font-bold">
              {statusMessage}
            </div>
          )}

          {/* App Personalization */}
          <div className="bg-white rounded-2xl p-3.5 border border-[#EAE6DC] space-y-2.5">
            <div className="text-xs font-extrabold text-[#16231B]">Personalizacja</div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[#6B746E] mb-1">
                  Nazwa aplikacji w logo
                </label>
                <input
                  type="text"
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  placeholder="np. FitKuba"
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-extrabold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B746E] mb-1">
                  Docelowa waga (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={goalWeightKg}
                  onChange={(e) => setGoalWeightKg(e.target.value)}
                  placeholder="np. 80.0"
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-extrabold"
                />
              </div>
            </div>
          </div>

          {/* Daily Macro Targets + TDEE Calculator */}
          <div className="bg-white rounded-2xl p-3.5 border border-[#EAE6DC] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#16231B]">Cele kalorii i makro</span>
              <button
                type="button"
                onClick={() => setShowCalc((v) => !v)}
                className="text-[11px] font-bold text-[#155E42] flex items-center gap-1"
              >
                <Calculator className="w-3.5 h-3.5" />
                {showCalc ? 'Ukryj kalkulator' : 'Wylicz z kalkulatora'}
              </button>
            </div>

            {showCalc && (
              <div className="bg-[#F6F4EE] rounded-xl p-3 border border-[#E2DDD1] space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={sex}
                    onChange={(e) => setSex(e.target.value as 'male' | 'female')}
                    className="fit-select bg-white border border-[#DDD8CC] rounded-xl px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="male">Mężczyzna</option>
                    <option value="female">Kobieta</option>
                  </select>
                  <input
                    type="number"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="Wiek"
                    className="bg-white border border-[#DDD8CC] rounded-xl px-2.5 py-1.5 text-xs font-bold"
                  />
                  <input
                    type="number"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    placeholder="Wzrost (cm)"
                    className="bg-white border border-[#DDD8CC] rounded-xl px-2.5 py-1.5 text-xs font-bold"
                  />
                  <input
                    type="number"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    placeholder="Waga (kg)"
                    className="bg-white border border-[#DDD8CC] rounded-xl px-2.5 py-1.5 text-xs font-bold"
                  />
                </div>
                <select
                  value={activity}
                  onChange={(e) => setActivity(e.target.value)}
                  className="fit-select w-full bg-white border border-[#DDD8CC] rounded-xl px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="1.2">Praca siedząca, brak treningów</option>
                  <option value="1.375">Lekka aktywność (1–2 treningi / tydz.)</option>
                  <option value="1.55">Średnia aktywność (3–4 treningi / tydz.)</option>
                  <option value="1.725">Wysoka aktywność (5+ treningów / praca fiz.)</option>
                </select>
                <select
                  value={goalDelta}
                  onChange={(e) => setGoalDelta(e.target.value)}
                  className="fit-select w-full bg-white border border-[#DDD8CC] rounded-xl px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="-500">Szybsza redukcja (-500 kcal)</option>
                  <option value="-350">Spokojna redukcja (-350 kcal)</option>
                  <option value="0">Utrzymanie wagi (zero kaloryczne)</option>
                  <option value="300">Budowa masy (+300 kcal)</option>
                </select>
                <button
                  type="button"
                  onClick={handleCalculateTdee}
                  className="w-full py-2 rounded-xl bg-[#124B38] text-white text-xs font-bold"
                >
                  Zastosuj wyliczone cele
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[#6B746E] mb-1">
                  Kalorie (kcal)
                </label>
                <input
                  type="number"
                  value={targetKcal}
                  onChange={(e) => setTargetKcal(e.target.value)}
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-extrabold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B746E] mb-1">
                  Białko (g)
                </label>
                <input
                  type="number"
                  value={targetProtein}
                  onChange={(e) => setTargetProtein(e.target.value)}
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-extrabold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B746E] mb-1">
                  Tłuszcze (g)
                </label>
                <input
                  type="number"
                  value={targetFat}
                  onChange={(e) => setTargetFat(e.target.value)}
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-extrabold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B746E] mb-1">
                  Węglowodany (g)
                </label>
                <input
                  type="number"
                  value={targetCarbs}
                  onChange={(e) => setTargetCarbs(e.target.value)}
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-extrabold"
                />
              </div>
            </div>
          </div>

          {/* Meal Slots & Times */}
          <div className="bg-white rounded-2xl p-3.5 border border-[#EAE6DC] space-y-2">
            <div className="text-xs font-extrabold text-[#16231B]">Posiłki i domyślne godziny</div>
            {mealSlots.map((slot, idx) => (
              <div key={slot.id} className="flex items-center justify-between gap-2 py-1">
                <label className="flex items-center gap-2 text-xs font-bold text-[#253029]">
                  <input
                    type="checkbox"
                    checked={slot.enabled}
                    onChange={(e) =>
                      setMealSlots((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, enabled: e.target.checked } : s))
                      )
                    }
                    className="accent-[#124B38]"
                  />
                  {slot.name}
                </label>
                <input
                  type="time"
                  value={slot.defaultTime.length === 4 ? `0${slot.defaultTime}` : slot.defaultTime}
                  onChange={(e) => {
                    const val = e.target.value.replace(/^0/, '');
                    setMealSlots((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, defaultTime: val } : s))
                    );
                  }}
                  className="bg-[#F6F4EE] border border-[#DDD8CC] rounded-lg px-2.5 py-1 text-xs font-bold"
                />
              </div>
            ))}
          </div>

          {/* Surprise Days of Week (default 2 days/week) */}
          <div className="bg-white rounded-2xl p-3.5 border border-[#EAE6DC] space-y-2">
            <div className="text-xs font-extrabold text-[#16231B]">
              🎁 Dni „Niespodzianek” w tygodniu (mniejsza kolacja + baton/lody)
            </div>
            <p className="text-[11px] text-[#6B746E]">
              Wybrane dni będą automatycznie zaznaczone w 3-dniowym kreatorze menu (np. 2 dni w
              tygodniu).
            </p>
            <div className="grid grid-cols-7 gap-1 pt-0.5">
              {(
                [
                  [1, 'Pn'],
                  [2, 'Wt'],
                  [3, 'Śr'],
                  [4, 'Cz'],
                  [5, 'Pt'],
                  [6, 'Sb'],
                  [0, 'Nd']
                ] as const
              ).map(([dayNum, label]) => {
                const active = surpriseDays.includes(dayNum);
                return (
                  <button
                    key={dayNum}
                    type="button"
                    onClick={() =>
                      setSurpriseDays((prev) =>
                        prev.includes(dayNum)
                          ? prev.filter((x) => x !== dayNum)
                          : [...prev, dayNum]
                      )
                    }
                    className={`py-2 rounded-xl text-xs font-bold transition ${
                      active
                        ? 'bg-[#124B38] text-white'
                        : 'bg-[#F2EFE8] text-[#354039]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* PWA Install helper */}
          <div className="bg-white rounded-2xl p-3.5 border border-[#EAE6DC] space-y-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#16231B]">
              <Smartphone className="w-4 h-4 text-[#175941]" /> Instalacja na telefonie (PWA)
            </div>
            {canInstallPwa ? (
              <button
                type="button"
                onClick={onTriggerInstallPwa}
                className="w-full py-2.5 rounded-xl bg-[#124B38] text-white text-xs font-bold"
              >
                Zainstaluj aplikację na ekranie głównym
              </button>
            ) : (
              <p className="text-[11.5px] text-[#5C6660] leading-relaxed">
                <strong>Android (Chrome):</strong> menu ⋮ → <em>Zainstaluj aplikację</em>.<br />
                <strong>iPhone (Safari):</strong> przycisk <em>Udostępnij</em> →{' '}
                <em>Dodaj do ekranu początkowego</em>.
              </p>
            )}
          </div>

          {/* Security, Backup & PC <-> Phone transfer */}
          <div className="bg-white rounded-2xl p-3.5 border border-[#EAE6DC] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#16231B] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#175941]" /> Bezpieczeństwo i kopia danych
              </span>
              <span className="text-[10.5px] font-bold text-[#155E42] bg-[#E3F3E8] px-2 py-0.5 rounded-full">
                {isPersistentStorage ? 'Pamięć chroniona' : '100% Offline'}
              </span>
            </div>
            <p className="text-[11.5px] text-[#5E6862] leading-relaxed">
              Wszystkie dane są zapisane lokalnie wyłącznie na Twoim urządzeniu (zero kont, opłat i
              chmur). Możesz dodać nowe przepisy na PC, wyeksportować plik JSON i scalić go na
              telefonie.
            </p>

            <div className="grid grid-cols-1 gap-2 pt-1">
              <button
                type="button"
                onClick={handleExportJson}
                className="w-full py-2.5 px-3 rounded-xl bg-[#F2EFE8] hover:bg-[#E7E3D9] text-xs font-bold text-[#1D2721] flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4 text-[#175941]" /> Pobierz kopię zapasową (.json)
              </button>

              <label className="w-full py-2.5 px-3 rounded-xl bg-[#E5F3EA] hover:bg-[#D7ECDF] text-xs font-bold text-[#14533C] flex items-center justify-center gap-2 cursor-pointer">
                <FilePlus2 className="w-4 h-4" /> Scal przepisy i produkty z PC (.json)
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => handleFileImport(e, 'merge')}
                  className="hidden"
                />
              </label>

              <label className="w-full py-2.5 px-3 rounded-xl bg-[#F2EFE8] hover:bg-[#E7E3D9] text-xs font-bold text-[#354039] flex items-center justify-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4" /> Przywróć pełną kopię z pliku (.json)
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => handleFileImport(e, 'full')}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  onResetSampleLogs();
                  setStatusMessage(
                    'Wyczyszczono przykładowe posiłki i pomiary wagi — baza przepisów pozostała nienaruszona.'
                  );
                }}
                className="w-full py-2 px-3 rounded-xl text-[11.5px] font-bold text-rose-700 hover:bg-rose-50"
              >
                Wyczyść wpisane posiłki i wagę (zachowaj przepisy)
              </button>
            </div>
          </div>
        </div>

        <div className="p-4 bg-white border-t border-[#EAE6DC]">
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#124B38] text-white text-xs font-bold"
          >
            Zapisz ustawienia
          </button>
        </div>
      </form>
    </div>
  );
};
