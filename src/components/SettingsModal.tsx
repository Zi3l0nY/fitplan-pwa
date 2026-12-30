import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  Cloud,
  Download,
  FilePlus2,
  Gift,
  RefreshCw,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Upload,
  Utensils,
  X
} from 'lucide-react';
import { AppDatabase, BodyProfile, MealSlotConfig, UserSettings } from '../types';
import { validateBackupPayload } from '../db/storage';
import {
  calculateTargetsFromWeight,
  DEFAULT_BODY_PROFILE,
  formatPlNumber,
  getLatestWeightEntry
} from '../utils/nutrition';
import { DEFAULT_GEMINI_MODEL, LocalIntegrationConfig } from '../utils/localSecrets';

interface SettingsModalProps {
  db: AppDatabase;
  initialOpenSection?: string;
  isPersistentStorage: boolean;
  canInstallPwa: boolean;
  integrationConfig: LocalIntegrationConfig;
  isSyncing: boolean;
  syncFeedback?: string | null;
  onTriggerInstallPwa: () => void;
  onSaveIntegrationConfig: (next: LocalIntegrationConfig) => void;
  onTriggerSyncNow: (overrideConfig?: LocalIntegrationConfig) => Promise<void>;
  onClose: () => void;
  onSaveSettings: (nextSettings: UserSettings, initialWeightKg?: number) => void;
  onFullRestore: (incoming: AppDatabase) => void;
  onMergeCatalog: (incoming: Partial<AppDatabase>) => { addedRecipes: number; addedProducts: number };
  onResetSampleLogs: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  db,
  initialOpenSection,
  isPersistentStorage,
  canInstallPwa,
  integrationConfig,
  isSyncing,
  syncFeedback,
  onTriggerInstallPwa,
  onSaveIntegrationConfig,
  onTriggerSyncNow,
  onClose,
  onSaveSettings,
  onFullRestore,
  onMergeCatalog,
  onResetSampleLogs
}) => {
  const { settings } = db;
  const initialProfile: BodyProfile = settings.bodyProfile ?? DEFAULT_BODY_PROFILE;
  const latestWeight = useMemo(() => getLatestWeightEntry(db.weights), [db.weights]);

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
  const [showLegacyPlannerShopping, setShowLegacyPlannerShopping] = useState<boolean>(
    settings.showLegacyPlannerShopping !== false
  );

  // Body profile & auto-adaptation state
  const [autoAdaptTargets, setAutoAdaptTargets] = useState(initialProfile.autoAdaptTargets);
  const [sex, setSex] = useState<'male' | 'female'>(initialProfile.sex);
  const [age, setAge] = useState(String(initialProfile.age));
  const [heightCm, setHeightCm] = useState(String(initialProfile.heightCm));
  const [currentWeightInput, setCurrentWeightInput] = useState(
    latestWeight ? String(latestWeight.weightKg) : ''
  );
  const [activity, setActivity] = useState(String(initialProfile.activityFactor));
  const [goalDelta, setGoalDelta] = useState(String(initialProfile.goalDeltaKcal));

  // Local-only integrations (GitHub Gist Sync + Gemini AI)
  const [githubToken, setGithubToken] = useState(integrationConfig.githubToken);
  const [gistId, setGistId] = useState(integrationConfig.gistId);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(integrationConfig.autoSyncEnabled);
  const [geminiApiKey, setGeminiApiKey] = useState(integrationConfig.geminiApiKey);
  const [geminiModel, setGeminiModel] = useState(
    integrationConfig.geminiModel || DEFAULT_GEMINI_MODEL
  );

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() =>
    initialOpenSection ? { [initialOpenSection]: true } : {}
  );

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderSection = (
    key: string,
    title: string,
    icon: React.ReactNode,
    children: React.ReactNode,
    badge?: React.ReactNode
  ) => {
    const isOpen = Boolean(openSections[key]);
    return (
      <div className="bg-white rounded-2xl border border-[#EAE6DC] overflow-hidden">
        <button
          type="button"
          onClick={() => toggleSection(key)}
          aria-expanded={isOpen}
          className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left hover:bg-[#FAF8F3] transition"
        >
          <span className="text-xs font-extrabold text-[#16231B] flex items-center gap-2 min-w-0">
            <span className="shrink-0 text-[#175941]">{icon}</span>
            <span className="truncate">{title}</span>
          </span>
          <span className="flex items-center gap-2 shrink-0">
            {badge}
            <ChevronDown
              className={`w-4 h-4 text-[#6B746E] transition-transform duration-200 ${
                isOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>
        {isOpen && (
          <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[#F0ECE2] space-y-2.5">
            {children}
          </div>
        )}
      </div>
    );
  };

  const parsedCurrentWeight = Number(currentWeightInput.replace(',', '.'));
  const hasValidCurrentWeight = parsedCurrentWeight > 25 && parsedCurrentWeight < 350;

  const liveProfile: BodyProfile = useMemo(
    () => ({
      sex,
      age: Math.max(14, Math.min(100, Number(age) || 30)),
      heightCm: Math.max(120, Math.min(240, Number(heightCm) || 178)),
      activityFactor: Number(activity) || 1.375,
      goalDeltaKcal: Number(goalDelta) || 0,
      autoAdaptTargets,
      configured: true
    }),
    [sex, age, heightCm, activity, goalDelta, autoAdaptTargets]
  );

  const liveCalculated = useMemo(() => {
    if (!hasValidCurrentWeight) return null;
    return calculateTargetsFromWeight(parsedCurrentWeight, liveProfile);
  }, [hasValidCurrentWeight, parsedCurrentWeight, liveProfile]);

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
    const shouldSaveNewWeight =
      hasValidCurrentWeight &&
      (!latestWeight || Math.abs(latestWeight.weightKg - parsedCurrentWeight) >= 0.05);

    const resolvedKcal =
      autoAdaptTargets && liveCalculated
        ? liveCalculated.targetKcal
        : Math.max(800, Number(targetKcal) || 2000);
    const resolvedProtein =
      autoAdaptTargets && liveCalculated
        ? liveCalculated.targetProtein
        : Math.max(20, Number(targetProtein) || 150);
    const resolvedFat =
      autoAdaptTargets && liveCalculated
        ? liveCalculated.targetFat
        : Math.max(15, Number(targetFat) || 60);
    const resolvedCarbs =
      autoAdaptTargets && liveCalculated
        ? liveCalculated.targetCarbs
        : Math.max(20, Number(targetCarbs) || 215);

    const nextIntegration: LocalIntegrationConfig = {
      ...integrationConfig,
      githubToken: githubToken.trim(),
      gistId: gistId.trim(),
      autoSyncEnabled,
      geminiApiKey: geminiApiKey.trim(),
      geminiModel: geminiModel.trim() || DEFAULT_GEMINI_MODEL
    };
    onSaveIntegrationConfig(nextIntegration);

    onSaveSettings(
      {
        appName: appName.trim() || 'FitPlan',
        targetKcal: resolvedKcal,
        targetProtein: resolvedProtein,
        targetFat: resolvedFat,
        targetCarbs: resolvedCarbs,
        goalWeightKg: goalWeightKg ? Number(goalWeightKg.replace(',', '.')) : undefined,
        bodyProfile: liveProfile,
        mealSlots,
        surpriseDaysOfWeek: surpriseDays,
        showLegacyPlannerShopping
      },
      shouldSaveNewWeight ? parsedCurrentWeight : undefined
    );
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

        <div className="p-4 space-y-2.5 overflow-y-auto">
          {statusMessage && (
            <div className="bg-[#DCF4C6] text-[#1A5632] rounded-2xl p-3 text-xs font-bold">
              {statusMessage}
            </div>
          )}

          {/* App Personalization */}
          {renderSection(
            'personalization',
            'Personalizacja',
            <SlidersHorizontal className="w-4 h-4" />,
            <div className="space-y-2.5">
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
              <label className="flex items-start gap-2.5 bg-[#F6F4EE] rounded-xl p-2.5 border border-[#E2DDD1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showLegacyPlannerShopping}
                  onChange={(e) => setShowLegacyPlannerShopping(e.target.checked)}
                  className="mt-0.5 accent-[#124B38]"
                />
                <span className="text-[11.5px] leading-snug text-[#253029]">
                  <strong className="font-bold">Pokaż zakładkę „Z Planu”</strong> w Zakupach
                  (automatyczna lista zakupów z posiłków ułożonych w Planerze).
                </span>
              </label>
            </div>
          )}

          {/* Body Profile & Automatic Calorie Adaptation */}
          {renderSection(
            'bodyProfile',
            'Profil ciała i cel odchudzania',
            <Scale className="w-4 h-4" />,
            <div className="space-y-3">
              <label className="flex items-start gap-2.5 bg-[#F6F4EE] rounded-xl p-2.5 border border-[#E2DDD1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoAdaptTargets}
                  onChange={(e) => setAutoAdaptTargets(e.target.checked)}
                  className="mt-0.5 accent-[#124B38]"
                />
                <span className="text-[11.5px] leading-snug text-[#253029]">
                  <strong className="font-bold">Automatycznie dopasowuj kcal i makro</strong> przy
                  każdym nowym pomiarze aktualnej wagi (historia pomiarów zostaje zachowana).
                </span>
              </label>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10.5px] font-bold text-[#6B746E] mb-1">Płeć</label>
                  <select
                    value={sex}
                    onChange={(e) => setSex(e.target.value as 'male' | 'female')}
                    className="fit-select w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-2.5 py-2 text-xs font-semibold"
                  >
                    <option value="male">Mężczyzna</option>
                    <option value="female">Kobieta</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-[#6B746E] mb-1">
                    Wiek (lata)
                  </label>
                  <input
                    type="number"
                    min="14"
                    max="100"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="np. 30"
                    className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-2.5 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-[#6B746E] mb-1">
                    Wzrost (cm)
                  </label>
                  <input
                    type="number"
                    min="120"
                    max="240"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    placeholder="np. 178"
                    className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-2.5 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-[#6B746E] mb-1">
                    Aktualna waga (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="25"
                    max="350"
                    value={currentWeightInput}
                    onChange={(e) => setCurrentWeightInput(e.target.value)}
                    placeholder="Wpisz swoją wagę"
                    className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-2.5 py-2 text-xs font-extrabold text-[#124B38]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-[#6B746E] mb-1">
                  Aktywność w ciągu tygodnia
                </label>
                <select
                  value={activity}
                  onChange={(e) => setActivity(e.target.value)}
                  className="fit-select w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="1.2">Praca siedząca, brak treningów</option>
                  <option value="1.375">Lekka aktywność (1–2 treningi / spacery)</option>
                  <option value="1.55">Średnia aktywność (3–4 treningi / tydz.)</option>
                  <option value="1.725">Wysoka aktywność (5+ treningów / praca fiz.)</option>
                </select>
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-[#6B746E] mb-1">
                  Cel kaloryczny
                </label>
                <select
                  value={goalDelta}
                  onChange={(e) => setGoalDelta(e.target.value)}
                  className="fit-select w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="-350">Spokojne odchudzanie (-350 kcal / dzień)</option>
                  <option value="-500">Odchudzanie długofalowe (-500 kcal / dzień)</option>
                  <option value="-650">Szybsze odchudzanie (-650 kcal / dzień)</option>
                  <option value="0">Utrzymanie wagi (zero kaloryczne)</option>
                  <option value="300">Budowa masy (+300 kcal / dzień)</option>
                </select>
              </div>

              {liveCalculated ? (
                <div className="bg-[#124B38] text-white rounded-xl p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-white/80">
                    <span className="flex items-center gap-1 font-semibold">
                      <Sparkles className="w-3.5 h-3.5 text-[#A8E870]" /> Wyliczone dla{' '}
                      {formatPlNumber(parsedCurrentWeight, 1)} kg
                    </span>
                    <span>Zero: ~{liveCalculated.tdee} kcal</span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-lg font-extrabold text-[#A8E870]">
                      {liveCalculated.targetKcal} kcal
                    </span>
                    <span className="text-[11.5px] font-bold text-white/95">
                      B {liveCalculated.targetProtein}g · T {liveCalculated.targetFat}g · W{' '}
                      {liveCalculated.targetCarbs}g
                    </span>
                  </div>
                </div>
              ) : (
                <div className="bg-[#FFF6E6] border border-[#F3D8A8] text-[#7D4B10] rounded-xl p-2.5 text-[11.5px] font-semibold">
                  Wpisz powyżej swoją aktualną wagę, aby aplikacja wyliczyła dopasowane kalorie i
                  makroskładniki.
                </div>
              )}

              {!autoAdaptTargets && (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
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
              )}
            </div>,
            autoAdaptTargets ? (
              <span className="text-[10px] font-bold text-[#155E42] bg-[#DCF4C6] px-2 py-0.5 rounded-full">
                Auto z wagi
              </span>
            ) : undefined
          )}

          {/* Meal Slots */}
          {renderSection(
            'mealSlots',
            'Posiłki w ciągu dnia',
            <Utensils className="w-4 h-4" />,
            <div className="space-y-1.5">
              {mealSlots.map((slot, idx) => (
                <label
                  key={slot.id}
                  className="flex items-center gap-2.5 py-1.5 px-2.5 rounded-xl bg-[#F6F4EE] text-xs font-bold text-[#253029] cursor-pointer"
                >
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
              ))}
            </div>,
            <span className="text-[10px] font-bold text-[#5C6660] bg-[#F2EFE8] px-2 py-0.5 rounded-full">
              {mealSlots.filter((s) => s.enabled).length} aktywne
            </span>
          )}

          {/* Surprise Days of Week (default 2 days/week) */}
          {renderSection(
            'surpriseDays',
            'Dni „Niespodzianek” w tygodniu',
            <Gift className="w-4 h-4" />,
            <>
              <p className="text-[11px] text-[#6B746E]">
                Mniejsza kolacja + baton/lody. Wybrane dni będą automatycznie zaznaczone w 3-dniowym
                kreatorze menu (np. 2 dni w tygodniu).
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
            </>,
            <span className="text-[10px] font-bold text-[#5C6660] bg-[#F2EFE8] px-2 py-0.5 rounded-full">
              {surpriseDays.length} dni
            </span>
          )}

          {/* GitHub Gist Auto-Sync (Phone <-> PC) */}
          {renderSection(
            'githubSync',
            'Synchronizacja Telefon ↔ Komputer',
            <Cloud className="w-4 h-4" />,
            <>
              <p className="text-[11px] text-[#5E6862] leading-relaxed">
                Zapisuje zaszyfrowany dostęp wyłącznie lokalnie na urządzeniu, a bazę synchronizuje
                przez Twój <strong>prywatny GitHub Gist</strong> po połączeniu z Wi-Fi. Na drugim
                urządzeniu wystarczy wkleić ten sam token — apka sama znajdzie Twój Gist.
              </p>

              <div>
                <label className="block text-[10.5px] font-bold text-[#6B746E] mb-1">
                  GitHub Personal Access Token (uprawnienie: <code className="font-mono">gist</code>)
                </label>
                <input
                  type="password"
                  value={githubToken}
                  onChange={(e) => setGithubToken(e.target.value)}
                  placeholder="ghp_... lub github_pat_..."
                  autoComplete="off"
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-[#6B746E] mb-1">
                  ID prywatnego Gista (opcjonalne — wykrywa się automatycznie)
                </label>
                <input
                  type="text"
                  value={gistId}
                  onChange={(e) => setGistId(e.target.value)}
                  placeholder="Zostaw puste przy pierwszym połączeniu"
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-mono"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-[#253029] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSyncEnabled}
                  onChange={(e) => setAutoSyncEnabled(e.target.checked)}
                  className="accent-[#124B38]"
                />
                Synchronizuj automatycznie po zmianach i powrocie Wi-Fi
              </label>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={isSyncing || !githubToken.trim()}
                  onClick={async () => {
                    const draft: LocalIntegrationConfig = {
                      ...integrationConfig,
                      githubToken: githubToken.trim(),
                      gistId: gistId.trim(),
                      autoSyncEnabled,
                      geminiApiKey: geminiApiKey.trim(),
                      geminiModel: geminiModel.trim() || DEFAULT_GEMINI_MODEL
                    };
                    onSaveIntegrationConfig(draft);
                    await onTriggerSyncNow(draft);
                  }}
                  className="flex-1 py-2 px-3 rounded-xl bg-[#124B38] disabled:opacity-45 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  {isSyncing ? 'Synchronizuję...' : 'Synchronizuj teraz'}
                </button>
              </div>

              {(syncFeedback || integrationConfig.lastSyncedAt) && (
                <div className="text-[11px] text-[#4E5A53] bg-[#F6F4EE] rounded-xl px-3 py-2 space-y-0.5">
                  {syncFeedback && <div className="font-bold text-[#155E42]">{syncFeedback}</div>}
                  {integrationConfig.lastSyncedAt && (
                    <div>
                      Ostatnia synchronizacja:{' '}
                      {new Date(integrationConfig.lastSyncedAt).toLocaleString('pl-PL')}
                    </div>
                  )}
                </div>
              )}

              <details className="text-[11px] text-[#5C6660]">
                <summary className="cursor-pointer font-bold text-[#14533C]">
                  Jak zdobyć darmowy token GitHub? (30 sekund)
                </summary>
                <ol className="list-decimal list-inside mt-1.5 space-y-1 leading-relaxed">
                  <li>
                    Wejdź na <strong>github.com → Settings → Developer settings → Personal access tokens → Tokens (classic)</strong>.
                  </li>
                  <li>
                    Kliknij <em>Generate new token (classic)</em> i zaznacz wyłącznie pole{' '}
                    <strong>gist</strong>.
                  </li>
                  <li>Skopiuj wygenerowany token i wklej go tutaj (na telefonie i na komputerze).</li>
                </ol>
              </details>
            </>,
            <span className="text-[10px] font-bold text-[#155E42] bg-[#E3F3E8] px-2 py-0.5 rounded-full">
              GitHub Gist
            </span>
          )}

          {/* Hybrid AI Assistant (Offline + Gemini API) */}
          {renderSection(
            'aiAssistant',
            'Asystent AI przepisów',
            <Sparkles className="w-4 h-4" />,
            <>
              <p className="text-[11px] text-[#5E6862] leading-relaxed">
                Proste modyfikacje (podmiany, gramatury, skalowanie kcal/białka) działają{' '}
                <strong>100% offline</strong>. Wklej swój darmowy klucz z{' '}
                <strong>Google AI Studio</strong>, aby przerabiać przepisy swobodnym językiem i
                tworzyć nowe dania. Klucz zostaje wyłącznie na tym urządzeniu.
              </p>

              <div>
                <label className="block text-[10.5px] font-bold text-[#6B746E] mb-1">
                  Klucz Gemini API (opcjonalny, darmowy w aistudio.google.com)
                </label>
                <input
                  type="password"
                  value={geminiApiKey}
                  onChange={(e) => setGeminiApiKey(e.target.value)}
                  placeholder="AQ.... lub AIza..."
                  autoComplete="off"
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-[#6B746E] mb-1">
                  Model Gemini
                </label>
                <select
                  value={geminiModel}
                  onChange={(e) => setGeminiModel(e.target.value)}
                  className="fit-select w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="gemini-pro-latest">
                    gemini-pro-latest (zalecany, najdokładniejszy Pro)
                  </option>
                  <option value="gemini-2.5-pro">
                    gemini-2.5-pro (stabilny Pro 2.5)
                  </option>
                  <option value="gemini-flash-latest">
                    gemini-flash-latest (szybszy, wyższe limity)
                  </option>
                  <option value="gemini-2.5-flash">
                    gemini-2.5-flash (stabilny Flash 2.5)
                  </option>
                  <option value="gemini-flash-lite-latest">
                    gemini-flash-lite-latest (ekspresowy)
                  </option>
                </select>
              </div>
            </>,
            <span className="text-[10px] font-bold text-[#155E42] bg-[#DCF4C6] px-2 py-0.5 rounded-full">
              Offline + Gemini
            </span>
          )}

          {/* PWA Install helper */}
          {renderSection(
            'pwaInstall',
            'Instalacja na telefonie (PWA)',
            <Smartphone className="w-4 h-4" />,
            canInstallPwa ? (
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
            )
          )}

          {/* Security, Backup & PC <-> Phone transfer */}
          {renderSection(
            'backup',
            'Bezpieczeństwo i kopia danych',
            <ShieldCheck className="w-4 h-4" />,
            <>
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
            </>,
            <span className="text-[10.5px] font-bold text-[#155E42] bg-[#E3F3E8] px-2 py-0.5 rounded-full">
              {isPersistentStorage ? 'Pamięć chroniona' : '100% Offline'}
            </span>
          )}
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
