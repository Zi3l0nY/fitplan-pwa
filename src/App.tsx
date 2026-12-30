import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  loadDatabase,
  mergeCatalogIntoDb,
  requestPersistentStorage,
  saveDatabase,
  stampDatabaseMutation
} from './db/storage';
import {
  AppDatabase,
  PantryItem,
  PlannedMealEntry,
  Product,
  Recipe,
  ShopCategory,
  TabId,
  UserSettings
} from './types';
import {
  addDaysISO,
  applyAutoTargetsIfEnabled,
  calcEntryMacros,
  makeId,
  sumMacros,
  toISODate
} from './utils/nutrition';
import { applyMealEatenDeltaToFridge } from './utils/fridge';
import {
  DEFAULT_GEMINI_MODEL,
  loadLocalConfig,
  loadPendingAiQueue,
  LocalIntegrationConfig,
  PendingAiRequest,
  saveLocalConfig,
  savePendingAiQueue
} from './utils/localSecrets';
import { syncWithGithubGist } from './utils/githubSync';
import { AiRecipeProposal, PantryAiProposal } from './utils/recipeAssistant';
import { Header, SyncUiStatus } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { MacroSummaryBar } from './components/MacroSummaryBar';
import { TodayView } from './components/TodayView';
import { KitchenView } from './components/KitchenView';
import { HistoryView } from './components/HistoryView';
import { ProgressView } from './components/ProgressView';

const RecipeDetailModal = React.lazy(() =>
  import('./components/RecipeDetailModal').then((m) => ({ default: m.RecipeDetailModal }))
);
const AddMealModal = React.lazy(() =>
  import('./components/AddMealModal').then((m) => ({ default: m.AddMealModal }))
);
const AiMealLogModal = React.lazy(() =>
  import('./components/AiMealLogModal').then((m) => ({ default: m.AiMealLogModal }))
);
const BarcodeScannerModal = React.lazy(() =>
  import('./components/BarcodeScannerModal').then((m) => ({ default: m.BarcodeScannerModal }))
);
const RecipeEditorModal = React.lazy(() =>
  import('./components/RecipeEditorModal').then((m) => ({ default: m.RecipeEditorModal }))
);
const ProductEditorModal = React.lazy(() =>
  import('./components/ProductEditorModal').then((m) => ({ default: m.ProductEditorModal }))
);
const SettingsModal = React.lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const BulkSwapProductModal = React.lazy(() =>
  import('./components/BulkSwapProductModal').then((m) => ({ default: m.BulkSwapProductModal }))
);
const RecipeAiModal = React.lazy(() =>
  import('./components/RecipeAiModal').then((m) => ({ default: m.RecipeAiModal }))
);

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const App: React.FC = () => {
  const [todayIso, setTodayIso] = useState<string>(() => toISODate(new Date()));
  const [db, setDb] = useState<AppDatabase | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => toISODate(new Date()));
  const [isPersistentStorage, setIsPersistentStorage] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [integrationConfig, setIntegrationConfig] = useState<LocalIntegrationConfig>(() =>
    loadLocalConfig()
  );
  const [pendingAiQueue, setPendingAiQueue] = useState<PendingAiRequest[]>(() =>
    loadPendingAiQueue()
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    undoAction?: () => void;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, undoAction?: () => void) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, undoAction });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, undoAction ? 5500 : 3000);
  }, []);

  const dbRef = useRef<AppDatabase | null>(null);
  const configRef = useRef<LocalIntegrationConfig>(integrationConfig);
  const syncInFlightRef = useRef(false);
  const syncDebounceRef = useRef<number | null>(null);
  const initialSyncTriggeredRef = useRef(false);
  const todayIsoRef = useRef(todayIso);
  todayIsoRef.current = todayIso;

  dbRef.current = db;
  configRef.current = integrationConfig;

  // Modals state
  const [settingsModalState, setSettingsModalState] = useState<{
    open: boolean;
    initialSection?: string;
  }>({ open: false });
  const openSettings = useCallback((initialSection?: string) => {
    setSettingsModalState({ open: true, initialSection });
  }, []);
  const [aiModalState, setAiModalState] = useState<{
    open: boolean;
    recipe?: Recipe | null;
  }>({ open: false });
  const [detailState, setDetailState] = useState<{
    recipe: Recipe;
    entry?: PlannedMealEntry;
    initialServings?: number;
  } | null>(null);
  const [addMealState, setAddMealState] = useState<{
    open: boolean;
    slotId?: string;
    replacingEntry?: PlannedMealEntry | null;
    preselectedRecipe?: Recipe | null;
  }>({ open: false });
  const [aiMealLogState, setAiMealLogState] = useState<{
    open: boolean;
    slotId?: string;
    initialMode?: 'photo' | 'label' | 'text';
    editingEntry?: PlannedMealEntry | null;
  }>({ open: false });
  const [barcodeScannerState, setBarcodeScannerState] = useState<{
    open: boolean;
    slotId?: string;
    mode?: 'log_meal' | 'add_product_only' | 'add_to_fridge';
  }>({ open: false });
  const [recipeEditorState, setRecipeEditorState] = useState<{
    open: boolean;
    recipe?: Recipe | null;
  }>({ open: false });
  const [productEditorState, setProductEditorState] = useState<{
    open: boolean;
    product?: Product | null;
    initialBarcode?: string;
  }>({ open: false });
  const [bulkSwapOpen, setBulkSwapOpen] = useState(false);

  useEffect(() => {
    loadDatabase().then((loaded) => setDb(loaded));
    requestPersistentStorage().then((persisted) => setIsPersistentStorage(persisted));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const refreshTodayIfNeeded = () => {
      const current = toISODate(new Date());
      if (current !== todayIsoRef.current) {
        const prevToday = todayIsoRef.current;
        todayIsoRef.current = current;
        setTodayIso(current);
        setSelectedDate((sel) => (sel === prevToday ? current : sel));
      }
    };
    const onFocus = () => refreshTodayIfNeeded();
    const onVisDate = () => {
      if (document.visibilityState === 'visible') refreshTodayIfNeeded();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisDate);
    const midnightInterval = window.setInterval(refreshTodayIfNeeded, 60_000);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisDate);
      window.clearInterval(midnightInterval);
    };
  }, []);

  const handleSaveIntegrationConfig = useCallback((next: LocalIntegrationConfig) => {
    setIntegrationConfig(next);
    configRef.current = next;
    saveLocalConfig(next);
  }, []);

  const handleUpdatePendingAiQueue = useCallback((next: PendingAiRequest[]) => {
    setPendingAiQueue(next);
    savePendingAiQueue(next);
  }, []);

  const runGithubSync = useCallback(
    async (overrideConfig?: LocalIntegrationConfig) => {
      const cfg = overrideConfig ?? configRef.current;
      const currentDb = dbRef.current;
      if (!currentDb || !cfg.githubToken.trim()) return;
      if (syncInFlightRef.current) return;

      syncInFlightRef.current = true;
      setIsSyncing(true);
      setSyncError(null);

      try {
        const res = await syncWithGithubGist(currentDb, cfg.githubToken, cfg.gistId);
        if (res.localUpdated) {
          dbRef.current = res.mergedDb;
          setDb(res.mergedDb);
          void saveDatabase(res.mergedDb);
        }
        const updatedCfg: LocalIntegrationConfig = {
          ...cfg,
          gistId: res.gistId,
          lastSyncedAt: res.syncedAt
        };
        handleSaveIntegrationConfig(updatedCfg);
        setSyncFeedback(res.message);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Błąd synchronizacji GitHub Gist.';
        setSyncError(msg);
        setSyncFeedback(msg);
      } finally {
        syncInFlightRef.current = false;
        setIsSyncing(false);
      }
    },
    [handleSaveIntegrationConfig]
  );

  const scheduleAutoSync = useCallback(() => {
    const cfg = configRef.current;
    if (!cfg.autoSyncEnabled || !cfg.githubToken.trim()) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    if (syncDebounceRef.current) {
      window.clearTimeout(syncDebounceRef.current);
    }
    syncDebounceRef.current = window.setTimeout(() => {
      void runGithubSync();
    }, 3500);
  }, [runGithubSync]);

  // Initial startup sync once DB loads
  useEffect(() => {
    if (!db || initialSyncTriggeredRef.current) return;
    initialSyncTriggeredRef.current = true;
    const cfg = configRef.current;
    if (cfg.autoSyncEnabled && cfg.githubToken.trim() && navigator.onLine) {
      void runGithubSync();
    }
  }, [db, runGithubSync]);

  // Auto-sync when Wi-Fi / internet reconnects
  useEffect(() => {
    if (!isOnline || !dbRef.current) return;
    const cfg = configRef.current;
    if (cfg.autoSyncEnabled && cfg.githubToken.trim()) {
      void runGithubSync();
    }
  }, [isOnline, runGithubSync]);

  // Auto-sync when returning to the app after >60s
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const cfg = configRef.current;
      if (!cfg.autoSyncEnabled || !cfg.githubToken.trim() || !navigator.onLine) return;
      const last = cfg.lastSyncedAt ?? 0;
      if (Date.now() - last > 60_000) {
        void runGithubSync();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [runGithubSync]);

  const updateDb = (updater: (prev: AppDatabase) => AppDatabase) => {
    setDb((prev) => {
      if (!prev) return prev;
      const rawNext = updater(prev);
      const next = stampDatabaseMutation(prev, rawNext);
      dbRef.current = next;
      void saveDatabase(next);
      scheduleAutoSync();
      return next;
    });
  };

  const handleApplyAiProposal = (proposal: AiRecipeProposal) => {
    updateDb((prev) => {
      const nextProducts =
        proposal.newProducts.length > 0
          ? [...proposal.newProducts, ...prev.products]
          : prev.products;
      const exists = prev.recipes.some((r) => r.id === proposal.afterRecipe.id);
      const nextRecipes = exists
        ? prev.recipes.map((r) => (r.id === proposal.afterRecipe.id ? proposal.afterRecipe : r))
        : [proposal.afterRecipe, ...prev.recipes];
      return {
        ...prev,
        products: nextProducts,
        recipes: nextRecipes
      };
    });
  };

  const syncStatus: SyncUiStatus = useMemo(() => {
    if (!integrationConfig.githubToken.trim()) return 'unconfigured';
    if (isSyncing) return 'syncing';
    if (!isOnline) return 'offline';
    if (syncError) return 'error';
    if (integrationConfig.lastSyncedAt) return 'synced';
    return 'idle';
  }, [integrationConfig.githubToken, integrationConfig.lastSyncedAt, isSyncing, isOnline, syncError]);

  useEffect(() => {
    if (db?.settings.appName) {
      document.title = `${db.settings.appName} — Licznik Kalorii i Kuchnia AI`;
    }
  }, [db?.settings.appName]);

  const productsMap = useMemo(() => {
    const m = new Map<string, Product>();
    db?.products.forEach((p) => m.set(p.id, p));
    return m;
  }, [db?.products]);

  const recipesMap = useMemo(() => {
    const m = new Map<string, Recipe>();
    db?.recipes.forEach((r) => m.set(r.id, r));
    return m;
  }, [db?.recipes]);

  // Simple shopping list badge count (unchecked items)
  const shoppingUncheckedCount = useMemo(() => {
    if (!db) return 0;
    return db.customShoppingItems.filter((c) => !c.checked).length;
  }, [db]);

  // Today's remaining kcal & protein (used by KitchenView fridge AI)
  const todayRemaining = useMemo(() => {
    if (!db) return { kcal: 0, protein: 0 };
    const eatenToday = db.entries.filter((e) => e.date === todayIso && e.eaten);
    const m = sumMacros(eatenToday.map((e) => calcEntryMacros(e, recipesMap, productsMap)));
    return {
      kcal: Math.round(db.settings.targetKcal - m.kcal),
      protein: Math.max(0, Math.round(db.settings.targetProtein - m.protein))
    };
  }, [db, todayIso, recipesMap, productsMap]);

  const handleSaveWeight = (date: string, weightKg: number, note?: string) => {
    updateDb((prev) => {
      const others = prev.weights.filter((w) => w.date !== date);
      const nextWeights = [...others, { date, weightKg, note }];
      const nextSettings = applyAutoTargetsIfEnabled(prev.settings, nextWeights);
      return {
        ...prev,
        weights: nextWeights,
        settings: nextSettings
      };
    });
  };

  const handleDeleteWeight = (date: string) => {
    updateDb((prev) => {
      const nextWeights = prev.weights.filter((w) => w.date !== date);
      const nextSettings = applyAutoTargetsIfEnabled(prev.settings, nextWeights);
      return {
        ...prev,
        weights: nextWeights,
        settings: nextSettings
      };
    });
  };

  const formatTargetDayLabel = useCallback(
    (iso: string) => {
      if (iso === todayIso) return 'na dziś';
      if (iso === addDaysISO(todayIso, -1)) return 'na wczoraj';
      if (iso === addDaysISO(todayIso, 1)) return 'na jutro';
      return `na ${iso}`;
    },
    [todayIso]
  );

  const handleDeleteEntry = useCallback(
    (entryId: string) => {
      const prevDb = dbRef.current;
      const target = prevDb?.entries.find((e) => e.id === entryId);
      if (!target) return;

      updateDb((prev) => {
        const currentTarget = prev.entries.find((e) => e.id === entryId);
        if (!currentTarget) return prev;
        const nextFridge = currentTarget.eaten
          ? applyMealEatenDeltaToFridge(
              prev.fridgeItems ?? [],
              currentTarget,
              false,
              recipesMap,
              productsMap
            )
          : prev.fridgeItems ?? [];
        return {
          ...prev,
          entries: prev.entries.filter((e) => e.id !== entryId),
          fridgeItems: nextFridge
        };
      });

      showToast(
        target.eaten
          ? 'Usunięto posiłek (składniki wróciły do lodówki).'
          : 'Usunięto posiłek z dnia.',
        () => {
          updateDb((prev) => {
            if (prev.entries.some((e) => e.id === target.id)) return prev;
            const nextFridge = target.eaten
              ? applyMealEatenDeltaToFridge(
                  prev.fridgeItems ?? [],
                  target,
                  true,
                  recipesMap,
                  productsMap
                )
              : prev.fridgeItems ?? [];
            return {
              ...prev,
              entries: [...prev.entries, target],
              fridgeItems: nextFridge
            };
          });
        }
      );
    },
    [recipesMap, productsMap, showToast]
  );

  const openEntryDetail = (entry: PlannedMealEntry) => {
    const recipe = entry.recipeId ? recipesMap.get(entry.recipeId) : undefined;
    if (recipe) {
      setDetailState({ recipe, entry });
      return;
    }
    if (entry.kind === 'quick' && (entry.customIngredients?.length || entry.customSteps?.length)) {
      const transientRecipe: Recipe = {
        id: `tmp_${entry.id}`,
        code: 'AI',
        name: entry.customTitle || 'Danie z lodówki (AI)',
        mealTypes: [entry.slotId],
        group: 'inne',
        prepMinutes: entry.customPrepMinutes ?? 15,
        sourceKind: 'homemade',
        inPlanner: false,
        ingredients: entry.customIngredients ?? [],
        manualMacros: entry.quickMacros,
        steps: entry.customSteps ?? []
      };
      setDetailState({ recipe: transientRecipe, entry });
      return;
    }
    if (entry.aiBreakdown && entry.aiBreakdown.length > 0) {
      setAiMealLogState({ open: true, slotId: entry.slotId, editingEntry: entry });
      return;
    }
    // Single product or plain quick-kcal entry -> open editor modal directly
    setAddMealState({ open: true, slotId: entry.slotId, replacingEntry: entry });
  };

  if (!db) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F4EE] text-[#14533C] font-bold text-sm">
        Ładowanie Twojego planera...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F4EE] text-[#1A241E]">
      <div className="max-w-md mx-auto min-h-screen flex flex-col pb-safe">
        <Header
          appName={db.settings.appName}
          onOpenSettings={() => openSettings()}
          syncStatus={syncStatus}
          syncTooltip={
            syncError ||
            (integrationConfig.lastSyncedAt
              ? `Zsynchronizowano: ${new Date(integrationConfig.lastSyncedAt).toLocaleTimeString('pl-PL')}`
              : 'Kliknij, aby zsynchronizować przez GitHub Gist')
          }
          onTriggerSync={() => void runGithubSync()}
        />

        <main className="flex-1">
          {activeTab === 'today' && (
            <TodayView
              selectedDate={selectedDate}
              todayIso={todayIso}
              onChangeDate={setSelectedDate}
              settings={db.settings}
              entries={db.entries}
              recipesMap={recipesMap}
              productsMap={productsMap}
              weights={db.weights}
              onToggleEaten={(entryId) =>
                updateDb((prev) => {
                  const target = prev.entries.find((e) => e.id === entryId);
                  if (!target) return prev;
                  const isNowEaten = !target.eaten;
                  const nextFridge = applyMealEatenDeltaToFridge(
                    prev.fridgeItems ?? [],
                    target,
                    isNowEaten,
                    recipesMap,
                    productsMap
                  );
                  return {
                    ...prev,
                    entries: prev.entries.map((e) =>
                      e.id === entryId ? { ...e, eaten: isNowEaten } : e
                    ),
                    fridgeItems: nextFridge
                  };
                })
              }
              onOpenEntryDetail={openEntryDetail}
              onOpenAddMeal={(slotId) =>
                setAddMealState({ open: true, slotId, replacingEntry: null })
              }
              onOpenAiMealLog={(slotId) => setAiMealLogState({ open: true, slotId })}
              onOpenBarcodeScanner={(slotId) =>
                setBarcodeScannerState({ open: true, slotId, mode: 'log_meal' })
              }
              onSwapEntry={(entry) =>
                setAddMealState({ open: true, slotId: entry.slotId, replacingEntry: entry })
              }
              onDeleteEntry={handleDeleteEntry}
              onRepeatFromYesterday={(slotId) => {
                const yesterdayIso = addDaysISO(selectedDate, -1);
                const yesterdayEntries = db.entries.filter(
                  (e) => e.date === yesterdayIso && e.slotId === slotId
                );
                if (yesterdayEntries.length === 0) return;
                updateDb((prev) => {
                  const copied: PlannedMealEntry[] = yesterdayEntries.map((e) => ({
                    ...e,
                    id: makeId('entry'),
                    date: selectedDate,
                    eaten: true,
                    batchGroupId: undefined,
                    batchDayIndex: undefined,
                    batchTotalDays: undefined
                  }));
                  let nextFridge = prev.fridgeItems ?? [];
                  for (const c of copied) {
                    nextFridge = applyMealEatenDeltaToFridge(
                      nextFridge,
                      c,
                      true,
                      recipesMap,
                      productsMap
                    );
                  }
                  return {
                    ...prev,
                    entries: [...prev.entries, ...copied],
                    fridgeItems: nextFridge
                  };
                });
                showToast('Dodano posiłek z wczoraj jako zjedzony.');
              }}
              onRepeatWholePreviousDay={() => {
                const prevDayIso = addDaysISO(selectedDate, -1);
                const prevDayEntries = db.entries.filter((e) => e.date === prevDayIso);
                if (prevDayEntries.length === 0) return;
                const markEaten = selectedDate <= todayIso;
                updateDb((prev) => {
                  const copied: PlannedMealEntry[] = prevDayEntries.map((e) => ({
                    ...e,
                    id: makeId('entry'),
                    date: selectedDate,
                    eaten: markEaten,
                    batchGroupId: undefined,
                    batchDayIndex: undefined,
                    batchTotalDays: undefined,
                    updatedAt: Date.now()
                  }));
                  let nextFridge = prev.fridgeItems ?? [];
                  if (markEaten) {
                    for (const c of copied) {
                      nextFridge = applyMealEatenDeltaToFridge(
                        nextFridge,
                        c,
                        true,
                        recipesMap,
                        productsMap
                      );
                    }
                  }
                  return {
                    ...prev,
                    entries: [...prev.entries, ...copied],
                    fridgeItems: nextFridge
                  };
                });
                showToast(
                  `Skopiowano ${prevDayEntries.length} ${
                    prevDayEntries.length === 1
                      ? 'posiłek'
                      : prevDayEntries.length < 5
                        ? 'posiłki'
                        : 'posiłków'
                  } ${formatTargetDayLabel(selectedDate)}.`
                );
              }}
              onCopyEntryToDate={(entry, targetDate) => {
                const markEaten = targetDate <= todayIso;
                updateDb((prev) => {
                  const cloned: PlannedMealEntry = {
                    ...entry,
                    id: makeId('entry'),
                    date: targetDate,
                    eaten: markEaten,
                    batchGroupId: undefined,
                    batchDayIndex: undefined,
                    batchTotalDays: undefined,
                    updatedAt: Date.now()
                  };
                  const nextFridge = markEaten
                    ? applyMealEatenDeltaToFridge(
                        prev.fridgeItems ?? [],
                        cloned,
                        true,
                        recipesMap,
                        productsMap
                      )
                    : prev.fridgeItems ?? [];
                  return {
                    ...prev,
                    entries: [...prev.entries, cloned],
                    fridgeItems: nextFridge
                  };
                });
                showToast(`Skopiowano posiłek ${formatTargetDayLabel(targetDate)}.`);
              }}
              onOpenSettings={(section) => openSettings(section)}
            />
          )}

          {activeTab === 'kitchen' && (
            <KitchenView
              remainingKcalToday={todayRemaining.kcal}
              remainingProteinToday={todayRemaining.protein}
              targetKcal={db.settings.targetKcal}
              recipes={db.recipes}
              products={db.products}
              productsMap={productsMap}
              mealSlots={db.settings.mealSlots}
              pantryItems={db.pantryItems ?? []}
              geminiApiKey={integrationConfig.geminiApiKey}
              geminiModel={integrationConfig.geminiModel || DEFAULT_GEMINI_MODEL}
              isOnline={isOnline}
              pendingAiCount={pendingAiQueue.length}
              onAddPantryItem={(item: PantryItem) =>
                updateDb((prev) => ({
                  ...prev,
                  pantryItems: [...(prev.pantryItems ?? []), item]
                }))
              }
              onTogglePantryItem={(id) =>
                updateDb((prev) => ({
                  ...prev,
                  pantryItems: (prev.pantryItems ?? []).map((p) =>
                    p.id === id ? { ...p, inStock: !p.inStock, updatedAt: Date.now() } : p
                  )
                }))
              }
              onUpdatePantryItemCategory={(id, category: ShopCategory) =>
                updateDb((prev) => ({
                  ...prev,
                  pantryItems: (prev.pantryItems ?? []).map((p) =>
                    p.id === id ? { ...p, category, updatedAt: Date.now() } : p
                  )
                }))
              }
              onDeletePantryItem={(id) =>
                updateDb((prev) => ({
                  ...prev,
                  pantryItems: (prev.pantryItems ?? []).filter((p) => p.id !== id)
                }))
              }
              onAddRecipeToday={(recipe, slotId) => {
                updateDb((prev) => {
                  const targetSlot = slotId || recipe.mealTypes[0] || 'lunch';
                  const slotCfg = prev.settings.mealSlots.find((s) => s.id === targetSlot);
                  const newEntry: PlannedMealEntry = {
                    id: makeId('entry'),
                    date: todayIso,
                    slotId: targetSlot,
                    time: slotCfg?.defaultTime ?? '14:00',
                    kind: 'recipe',
                    recipeId: recipe.id,
                    servings: 1,
                    eaten: true
                  };
                  return {
                    ...prev,
                    entries: [...prev.entries, newEntry]
                  };
                });
                showToast(`Dodano „${recipe.name}” na dziś.`);
              }}
              onOpenRecipeDetail={(recipe, initialServings) =>
                setDetailState({ recipe, initialServings })
              }
              onAddOneOffPantryAiMeal={(proposal: PantryAiProposal) => {
                updateDb((prev) => {
                  const slotCfg = prev.settings.mealSlots.find((s) => s.id === proposal.slotId);
                  const time = slotCfg?.defaultTime ?? '14:00';
                  const oneOffEntry: PlannedMealEntry = {
                    id: makeId('entry'),
                    date: todayIso,
                    slotId: proposal.slotId,
                    time,
                    kind: 'quick',
                    customTitle: proposal.name,
                    quickMacros: proposal.macros,
                    aiBreakdown: proposal.breakdown,
                    aiNote: proposal.notes ?? proposal.summary,
                    aiSource: 'text',
                    customSteps: proposal.steps,
                    customPrepMinutes: proposal.prepMinutes,
                    servings: 1,
                    eaten: true
                  };
                  return {
                    ...prev,
                    entries: [...prev.entries, oneOffEntry]
                  };
                });
                showToast(`Dodano „${proposal.name}” na dziś.`);
              }}
              onCreateRecipe={() => setRecipeEditorState({ open: true, recipe: null })}
              onCreateProduct={() => setProductEditorState({ open: true, product: null })}
              onEditProduct={(product) => setProductEditorState({ open: true, product })}
              onOpenBulkSwap={() => setBulkSwapOpen(true)}
              onOpenAiAssistant={() => setAiModalState({ open: true, recipe: null })}
              onOpenSettings={() => openSettings('aiAssistant')}
              onOpenBarcodeToPantry={() =>
                setBarcodeScannerState({ open: true, mode: 'add_to_fridge' })
              }
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              todayIso={todayIso}
              settings={db.settings}
              dailyTargets={db.dailyTargets}
              entries={db.entries}
              recipesMap={recipesMap}
              productsMap={productsMap}
              onRepeatEntryToday={(entry) => {
                updateDb((prev) => {
                  const cloned: PlannedMealEntry = {
                    ...entry,
                    id: makeId('entry'),
                    date: todayIso,
                    eaten: true,
                    batchGroupId: undefined,
                    batchDayIndex: undefined,
                    batchTotalDays: undefined,
                    updatedAt: Date.now()
                  };
                  const nextFridge = applyMealEatenDeltaToFridge(
                    prev.fridgeItems ?? [],
                    cloned,
                    true,
                    recipesMap,
                    productsMap
                  );
                  return {
                    ...prev,
                    entries: [...prev.entries, cloned],
                    fridgeItems: nextFridge
                  };
                });
                showToast('Dodano posiłek na dziś.');
              }}
              onJumpToDay={(iso) => {
                setSelectedDate(iso);
                setActiveTab('today');
              }}
            />
          )}

          {activeTab === 'progress' && (
            <ProgressView
              todayIso={todayIso}
              settings={db.settings}
              dailyTargets={db.dailyTargets}
              weights={db.weights}
              entries={db.entries}
              recipesMap={recipesMap}
              productsMap={productsMap}
              onSaveWeight={handleSaveWeight}
              onDeleteWeight={handleDeleteWeight}
              onOpenSettings={() => openSettings('bodyProfile')}
            />
          )}
        </main>
      </div>

      {/* Global floating toast with optional Undo */}
      {toast && (
        <div className="fixed bottom-[140px] inset-x-0 z-40 px-4 pointer-events-none flex justify-center">
          <div className="pointer-events-auto max-w-md w-full bg-[#124B38] text-white px-4 py-2.5 rounded-2xl shadow-xl border border-white/10 flex items-center justify-between gap-3 text-xs font-bold">
            <span className="leading-snug">{toast.message}</span>
            {toast.undoAction && (
              <button
                type="button"
                onClick={() => {
                  const fn = toast.undoAction;
                  setToast(null);
                  fn?.();
                }}
                className="shrink-0 px-2.5 py-1 rounded-xl bg-[#A8E870] text-[#103829] text-[11px] font-extrabold active:scale-95 transition"
              >
                Cofnij
              </button>
            )}
          </div>
        </div>
      )}

      {/* Persistent bottom dock: macro summary bar + navigation */}
      <div className="fixed bottom-0 inset-x-0 z-30 pointer-events-none">
        <MacroSummaryBar
          dateIso={activeTab === 'today' ? selectedDate : todayIso}
          todayIso={todayIso}
          settings={db.settings}
          dailyTargets={db.dailyTargets}
          entries={db.entries}
          recipesMap={recipesMap}
          productsMap={productsMap}
        />
        <BottomNav
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          shoppingBadgeCount={shoppingUncheckedCount}
        />
      </div>

      {/* Lazy-loaded modals */}
      <Suspense fallback={null}>
      {/* Recipe / Meal Entry Detail Modal */}
      {detailState && (
        <RecipeDetailModal
          recipe={detailState.recipe}
          entry={detailState.entry}
          initialServings={detailState.initialServings}
          productsMap={productsMap}
          mealSlots={db.settings.mealSlots}
          onClose={() => setDetailState(null)}
          onUpdateServings={(entryId, servings, snapToPacks, applyToBatch) =>
            updateDb((prev) => {
              const target = prev.entries.find((e) => e.id === entryId);
              const groupId = applyToBatch && target?.batchGroupId ? target.batchGroupId : undefined;
              return {
                ...prev,
                entries: prev.entries.map((e) => {
                  if (e.id === entryId || (groupId && e.batchGroupId === groupId)) {
                    return { ...e, servings, snapToPacks };
                  }
                  return e;
                })
              };
            })
          }
          onDeleteEntry={handleDeleteEntry}
          onSwapEntry={(entry) =>
            setAddMealState({ open: true, slotId: entry.slotId, replacingEntry: entry })
          }
          onEditRecipe={(recipe) => setRecipeEditorState({ open: true, recipe })}
          onAiEditRecipe={(recipe) => setAiModalState({ open: true, recipe })}
          onPlanRecipe={(recipe) =>
            setAddMealState({ open: true, preselectedRecipe: recipe })
          }
        />
      )}

      {/* AI Meal Logger Modal (Photo / Label / Text + Edit/Correction) */}
      {aiMealLogState.open && (
        <AiMealLogModal
          date={selectedDate}
          initialSlotId={aiMealLogState.slotId}
          initialMode={aiMealLogState.initialMode}
          editingEntry={aiMealLogState.editingEntry}
          mealSlots={db.settings.mealSlots}
          products={db.products}
          geminiApiKey={integrationConfig.geminiApiKey}
          geminiModel={integrationConfig.geminiModel || DEFAULT_GEMINI_MODEL}
          isOnline={isOnline}
          onClose={() => setAiMealLogState({ open: false })}
          onSaveEntry={(savedEntry) => {
            const isUpdate = Boolean(aiMealLogState.editingEntry);
            updateDb((prev) => ({
              ...prev,
              entries: isUpdate
                ? prev.entries.map((e) => (e.id === savedEntry.id ? savedEntry : e))
                : [...prev.entries, savedEntry]
            }));
            showToast(
              `${isUpdate ? 'Zaktualizowano' : 'Zapisano'} „${savedEntry.customTitle || 'Posiłek'}” (${Math.round(savedEntry.quickMacros?.kcal || 0)} kcal).`
            );
          }}
          onSaveProductToCatalog={(newProduct) => {
            updateDb((prev) => ({
              ...prev,
              products: [newProduct, ...prev.products]
            }));
            showToast(`Zapisano „${newProduct.name}” w Twojej bazie produktów.`);
          }}
          onOpenSettings={() => openSettings('aiAssistant')}
        />
      )}

      {/* Barcode Scanner Modal (Open Food Facts + Offline Local Catalog) */}
      {barcodeScannerState.open && (
        <BarcodeScannerModal
          date={selectedDate}
          initialSlotId={barcodeScannerState.slotId}
          mode={barcodeScannerState.mode ?? 'log_meal'}
          mealSlots={db.settings.mealSlots}
          products={db.products}
          isOnline={isOnline}
          onClose={() => setBarcodeScannerState({ open: false })}
          onSaveProduct={(savedProduct) => {
            updateDb((prev) => {
              const exists = prev.products.some((p) => p.id === savedProduct.id);
              return {
                ...prev,
                products: exists
                  ? prev.products.map((p) => (p.id === savedProduct.id ? savedProduct : p))
                  : [savedProduct, ...prev.products]
              };
            });
            showToast(`Zapisano „${savedProduct.name}” w Twojej bazie.`);
          }}
          onSaveMealAndOptionalProduct={(entry, newOrUpdatedProduct) => {
            updateDb((prev) => {
              const nextProducts = newOrUpdatedProduct
                ? prev.products.some((p) => p.id === newOrUpdatedProduct.id)
                  ? prev.products.map((p) =>
                      p.id === newOrUpdatedProduct.id ? newOrUpdatedProduct : p
                    )
                  : [newOrUpdatedProduct, ...prev.products]
                : prev.products;
              const nextProductsMap = new Map(nextProducts.map((p) => [p.id, p]));
              const nextFridge = entry.eaten
                ? applyMealEatenDeltaToFridge(
                    prev.fridgeItems ?? [],
                    entry,
                    true,
                    recipesMap,
                    nextProductsMap
                  )
                : prev.fridgeItems ?? [];
              return {
                ...prev,
                products: nextProducts,
                entries: [...prev.entries, entry],
                fridgeItems: nextFridge
              };
            });
            const label =
              newOrUpdatedProduct?.name ||
              (entry.productId ? productsMap.get(entry.productId)?.name : entry.customTitle) ||
              'Produkt';
            const dayLabel = formatTargetDayLabel(entry.date);
            showToast(
              newOrUpdatedProduct
                ? `Dodano „${label}” ${dayLabel} i zapisano w bazie offline.`
                : `Dodano „${label}” ${dayLabel}.`
            );
          }}
          onAddProductToFridge={(product, _grams, shouldSaveProduct) => {
            updateDb((prev) => {
              const nextProducts = shouldSaveProduct
                ? prev.products.some((p) => p.id === product.id)
                  ? prev.products.map((p) => (p.id === product.id ? product : p))
                  : [product, ...prev.products]
                : prev.products;
              const prevPantry = prev.pantryItems ?? [];
              const existingIdx = prevPantry.findIndex(
                (item) =>
                  item.productId === product.id ||
                  item.name.trim().toLowerCase() === product.name.trim().toLowerCase()
              );
              const nextPantry: PantryItem[] =
                existingIdx >= 0
                  ? prevPantry.map((item, idx) =>
                      idx === existingIdx
                        ? { ...item, inStock: true, productId: product.id, updatedAt: Date.now() }
                        : item
                    )
                  : [
                      ...prevPantry,
                      {
                        id: makeId('pantry'),
                        name: product.name,
                        category: product.category,
                        inStock: true,
                        productId: product.id,
                        updatedAt: Date.now()
                      }
                    ];
              return {
                ...prev,
                products: nextProducts,
                pantryItems: nextPantry
              };
            });
            showToast(`Dodano „${product.name}” do spiżarni (🟢 mam).`);
          }}
          onFallbackToAiLabel={() =>
            setAiMealLogState({
              open: true,
              slotId: barcodeScannerState.slotId,
              initialMode: 'label'
            })
          }
          onFallbackToManualProduct={(barcode) =>
            setProductEditorState({ open: true, product: null, initialBarcode: barcode })
          }
        />
      )}

      {/* Add Meal Modal (Recipes / Products / Quick kcal) */}
      {addMealState.open && (
        <AddMealModal
          initialDate={selectedDate}
          initialSlotId={addMealState.slotId}
          replacingEntry={addMealState.replacingEntry}
          preselectedRecipe={addMealState.preselectedRecipe}
          mealSlots={db.settings.mealSlots}
          recipes={db.recipes}
          products={db.products}
          productsMap={productsMap}
          entries={db.entries}
          onClose={() => setAddMealState({ open: false })}
          onAddEntries={(newEntries, replacedEntryId) =>
            updateDb((prev) => {
              let nextFridge = prev.fridgeItems ?? [];
              if (replacedEntryId) {
                const replaced = prev.entries.find((e) => e.id === replacedEntryId);
                if (replaced?.eaten) {
                  nextFridge = applyMealEatenDeltaToFridge(
                    nextFridge,
                    replaced,
                    false,
                    recipesMap,
                    productsMap
                  );
                }
              }
              for (const ne of newEntries) {
                if (ne.eaten) {
                  nextFridge = applyMealEatenDeltaToFridge(
                    nextFridge,
                    ne,
                    true,
                    recipesMap,
                    productsMap
                  );
                }
              }
              return {
                ...prev,
                entries: [
                  ...prev.entries.filter((e) => e.id !== replacedEntryId),
                  ...newEntries
                ],
                fridgeItems: nextFridge
              };
            })
          }
        />
      )}

      {/* Recipe Editor Modal */}
      {recipeEditorState.open && (
        <RecipeEditorModal
          initialRecipe={recipeEditorState.recipe}
          existingRecipes={db.recipes}
          products={db.products}
          productsMap={productsMap}
          mealSlots={db.settings.mealSlots}
          onClose={() => setRecipeEditorState({ open: false })}
          onSave={(saved) =>
            updateDb((prev) => {
              const exists = prev.recipes.some((r) => r.id === saved.id);
              return {
                ...prev,
                recipes: exists
                  ? prev.recipes.map((r) => (r.id === saved.id ? saved : r))
                  : [saved, ...prev.recipes]
              };
            })
          }
          onDelete={(recipeId) =>
            updateDb((prev) => ({
              ...prev,
              recipes: prev.recipes.filter((r) => r.id !== recipeId)
            }))
          }
          onQuickCreateProduct={() => setProductEditorState({ open: true, product: null })}
        />
      )}

      {/* Product Editor Modal */}
      {productEditorState.open && (
        <ProductEditorModal
          initialProduct={productEditorState.product}
          initialBarcode={productEditorState.initialBarcode}
          onClose={() => setProductEditorState({ open: false })}
          onSave={(saved) =>
            updateDb((prev) => {
              const exists = prev.products.some((p) => p.id === saved.id);
              return {
                ...prev,
                products: exists
                  ? prev.products.map((p) => (p.id === saved.id ? saved : p))
                  : [saved, ...prev.products]
              };
            })
          }
          onDelete={(productId) =>
            updateDb((prev) => ({
              ...prev,
              products: prev.products.filter((p) => p.id !== productId)
            }))
          }
        />
      )}

      {/* Bulk Product Swap Modal */}
      {bulkSwapOpen && (
        <BulkSwapProductModal
          recipes={db.recipes}
          products={db.products}
          productsMap={productsMap}
          onClose={() => setBulkSwapOpen(false)}
          onApplyBulkSwap={(updatedRecipes) =>
            updateDb((prev) => ({
              ...prev,
              recipes: updatedRecipes
            }))
          }
        />
      )}

      {/* Hybrid AI Recipe Assistant Modal */}
      {aiModalState.open && (
        <RecipeAiModal
          initialRecipe={aiModalState.recipe}
          recipes={db.recipes}
          products={db.products}
          productsMap={productsMap}
          integrationConfig={integrationConfig}
          isOnline={isOnline}
          pendingQueue={pendingAiQueue}
          onUpdatePendingQueue={handleUpdatePendingAiQueue}
          onApplyProposal={handleApplyAiProposal}
          onOpenSettings={() => openSettings('aiAssistant')}
          onClose={() => setAiModalState({ open: false })}
        />
      )}

      {/* Settings & Backup Modal */}
      {settingsModalState.open && (
        <SettingsModal
          db={db}
          initialOpenSection={settingsModalState.initialSection}
          isPersistentStorage={isPersistentStorage}
          canInstallPwa={Boolean(installPrompt)}
          integrationConfig={integrationConfig}
          isSyncing={isSyncing}
          syncFeedback={syncFeedback}
          onTriggerInstallPwa={async () => {
            if (!installPrompt) return;
            await installPrompt.prompt();
            setInstallPrompt(null);
          }}
          onSaveIntegrationConfig={handleSaveIntegrationConfig}
          onTriggerSyncNow={runGithubSync}
          onClose={() => setSettingsModalState({ open: false })}
          onSaveSettings={(nextSettings: UserSettings, initialWeightKg?: number) =>
            updateDb((prev) => {
              let nextWeights = prev.weights;
              if (initialWeightKg && initialWeightKg > 20 && initialWeightKg < 350) {
                const rounded = Math.round(initialWeightKg * 10) / 10;
                const others = prev.weights.filter((w) => w.date !== todayIso);
                nextWeights = [...others, { date: todayIso, weightKg: rounded }];
              }
              const syncedSettings = applyAutoTargetsIfEnabled(nextSettings, nextWeights);
              return { ...prev, settings: syncedSettings, weights: nextWeights };
            })
          }
          onFullRestore={(incoming) => {
            void saveDatabase(incoming);
            setDb(incoming);
          }}
          onMergeCatalog={(incoming) => {
            const res = mergeCatalogIntoDb(db, incoming);
            void saveDatabase(res.nextDb);
            setDb(res.nextDb);
            return { addedRecipes: res.addedRecipes, addedProducts: res.addedProducts };
          }}
          onResetSampleLogs={() =>
            updateDb((prev) => ({
              ...prev,
              entries: [],
              weights: [],
              shoppingCheckedKeys: {},
              customShoppingItems: []
            }))
          }
        />
      )}
      </Suspense>
    </div>
  );
};
