import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  loadDatabase,
  mergeCatalogIntoDb,
  requestPersistentStorage,
  saveDatabase,
  stampDatabaseMutation
} from './db/storage';
import {
  AppDatabase,
  CustomShoppingItem,
  PlannedMealEntry,
  Product,
  Recipe,
  TabId,
  UserSettings
} from './types';
import {
  addDaysISO,
  applyAutoTargetsIfEnabled,
  calcEntryMacros,
  calcRecipeMacros,
  makeId,
  toISODate
} from './utils/nutrition';
import {
  loadLocalConfig,
  loadPendingAiQueue,
  LocalIntegrationConfig,
  PendingAiRequest,
  saveLocalConfig,
  savePendingAiQueue
} from './utils/localSecrets';
import { syncWithGithubGist } from './utils/githubSync';
import { AiRecipeProposal } from './utils/recipeAssistant';
import { Header, SyncUiStatus } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { TodayView } from './components/TodayView';
import { PlanView } from './components/PlanView';
import { ShoppingView } from './components/ShoppingView';
import { RecipesView } from './components/RecipesView';
import { ProgressView } from './components/ProgressView';
import { RecipeDetailModal } from './components/RecipeDetailModal';
import { AddMealModal } from './components/AddMealModal';
import { RecipeEditorModal } from './components/RecipeEditorModal';
import { ProductEditorModal } from './components/ProductEditorModal';
import { SettingsModal } from './components/SettingsModal';
import { CateringMenuModal } from './components/CateringMenuModal';
import { BulkSwapProductModal } from './components/BulkSwapProductModal';
import { RecipeAiModal } from './components/RecipeAiModal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const App: React.FC = () => {
  const todayIso = useMemo(() => toISODate(new Date()), []);
  const [db, setDb] = useState<AppDatabase | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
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

  const dbRef = useRef<AppDatabase | null>(null);
  const configRef = useRef<LocalIntegrationConfig>(integrationConfig);
  const syncInFlightRef = useRef(false);
  const syncDebounceRef = useRef<number | null>(null);
  const initialSyncTriggeredRef = useRef(false);

  dbRef.current = db;
  configRef.current = integrationConfig;

  // Modals state
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aiModalState, setAiModalState] = useState<{
    open: boolean;
    recipe?: Recipe | null;
  }>({ open: false });
  const [detailState, setDetailState] = useState<{
    recipe: Recipe;
    entry?: PlannedMealEntry;
  } | null>(null);
  const [addMealState, setAddMealState] = useState<{
    open: boolean;
    slotId?: string;
    replacingEntry?: PlannedMealEntry | null;
    preselectedRecipe?: Recipe | null;
  }>({ open: false });
  const [recipeEditorState, setRecipeEditorState] = useState<{
    open: boolean;
    recipe?: Recipe | null;
  }>({ open: false });
  const [productEditorState, setProductEditorState] = useState<{
    open: boolean;
    product?: Product | null;
  }>({ open: false });
  const [cateringModalOpen, setCateringModalOpen] = useState(false);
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
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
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
      document.title = `${db.settings.appName} — Planer Diety i Posiłków`;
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

  // Shopping badge count (unchecked items for next 3 days)
  const shoppingUncheckedCount = useMemo(() => {
    if (!db) return 0;
    const end = addDaysISO(todayIso, 2);
    const productIds = new Set<string>();
    for (const e of db.entries) {
      if (e.date < todayIso || e.date > end || e.eaten) continue;
      if (e.kind === 'recipe' && e.recipeId) {
        const r = recipesMap.get(e.recipeId);
        r?.ingredients.forEach((i) => productIds.add(i.productId));
      } else if (e.kind === 'product' && e.productId) {
        productIds.add(e.productId);
      }
    }
    let unchecked = 0;
    productIds.forEach((pid) => {
      if (!db.shoppingCheckedKeys[pid]) unchecked++;
    });
    db.customShoppingItems.forEach((c) => {
      if (!c.checked) unchecked++;
    });
    return unchecked;
  }, [db, todayIso, recipesMap]);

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
          onOpenSettings={() => setSettingsOpen(true)}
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
                updateDb((prev) => ({
                  ...prev,
                  entries: prev.entries.map((e) =>
                    e.id === entryId ? { ...e, eaten: !e.eaten } : e
                  )
                }))
              }
              onOpenEntryDetail={(entry) => {
                const recipe = entry.recipeId ? recipesMap.get(entry.recipeId) : undefined;
                if (recipe) setDetailState({ recipe, entry });
              }}
              onOpenAddMeal={(slotId) =>
                setAddMealState({ open: true, slotId, replacingEntry: null })
              }
              onSwapEntry={(entry) =>
                setAddMealState({ open: true, slotId: entry.slotId, replacingEntry: entry })
              }
              onDeleteEntry={(entryId) =>
                updateDb((prev) => ({
                  ...prev,
                  entries: prev.entries.filter((e) => e.id !== entryId)
                }))
              }
              onSaveWeight={handleSaveWeight}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}

          {activeTab === 'plan' && (
            <PlanView
              selectedDate={selectedDate}
              todayIso={todayIso}
              onSelectDate={setSelectedDate}
              onJumpToTodayView={(iso) => {
                setSelectedDate(iso);
                setActiveTab('today');
              }}
              settings={db.settings}
              entries={db.entries}
              recipes={db.recipes}
              recipesMap={recipesMap}
              productsMap={productsMap}
              onOpenAddMeal={(slotId) =>
                setAddMealState({ open: true, slotId, replacingEntry: null })
              }
              onOpenEntryDetail={(entry) => {
                const recipe = entry.recipeId ? recipesMap.get(entry.recipeId) : undefined;
                if (recipe) setDetailState({ recipe, entry });
              }}
              onDeleteEntry={(entryId) =>
                updateDb((prev) => ({
                  ...prev,
                  entries: prev.entries.filter((e) => e.id !== entryId)
                }))
              }
              onClearDay={(iso) =>
                updateDb((prev) => ({
                  ...prev,
                  entries: prev.entries.filter((e) => e.date !== iso)
                }))
              }
              onCopyDayToNext={(fromIso, toIso) => {
                updateDb((prev) => {
                  const source = prev.entries.filter((e) => e.date === fromIso);
                  const copied: PlannedMealEntry[] = source.map((e) => ({
                    ...e,
                    id: makeId('entry'),
                    date: toIso,
                    eaten: false,
                    batchGroupId: undefined,
                    batchDayIndex: undefined,
                    batchTotalDays: undefined
                  }));
                  return {
                    ...prev,
                    entries: [...prev.entries.filter((e) => e.date !== toIso), ...copied]
                  };
                });
                setSelectedDate(addDaysISO(selectedDate, 1));
              }}
              onReplaceRangeEntries={(datesToClear, newEntries) =>
                updateDb((prev) => {
                  const clearSet = new Set(datesToClear);
                  return {
                    ...prev,
                    entries: [
                      ...prev.entries.filter((e) => !clearSet.has(e.date)),
                      ...newEntries
                    ]
                  };
                })
              }
              onOpenCateringMenu={() => setCateringModalOpen(true)}
              onApplyDaySurprise={(iso, surpriseRecipe) =>
                updateDb((prev) => {
                  const surpriseKcal = calcRecipeMacros(surpriseRecipe, productsMap).kcal;
                  const dayEntries = prev.entries.filter((e) => e.date === iso);
                  // Find dinner entry (or last meal of day) to shrink proportionally
                  const dinnerTarget =
                    dayEntries.find((e) => e.slotId === 'dinner' && !e.isSurprise) ||
                    dayEntries[dayEntries.length - 1];

                  const updatedEntries = prev.entries.map((e) => {
                    if (!dinnerTarget || e.id !== dinnerTarget.id) return e;
                    const currentKcal = calcEntryMacros(e, recipesMap, productsMap).kcal;
                    if (currentKcal <= 0) return e;
                    const basePer1x = currentKcal / (e.servings || 1);
                    const desiredKcal = Math.max(currentKcal * 0.4, currentKcal - surpriseKcal);
                    const nextServings = Math.max(
                      0.4,
                      Math.round((desiredKcal / basePer1x) * 20) / 20
                    );
                    return {
                      ...e,
                      servings: nextServings,
                      reducedForSurprise: true
                    };
                  });

                  return {
                    ...prev,
                    entries: [
                      ...updatedEntries,
                      {
                        id: makeId('entry'),
                        date: iso,
                        slotId: dinnerTarget?.slotId || 'dinner',
                        time: '20:30',
                        kind: 'recipe',
                        recipeId: surpriseRecipe.id,
                        servings: 1,
                        eaten: false,
                        isSurprise: true
                      }
                    ]
                  };
                })
              }
            />
          )}

          {activeTab === 'shopping' && (
            <ShoppingView
              todayIso={todayIso}
              entries={db.entries}
              recipesMap={recipesMap}
              productsMap={productsMap}
              checkedKeys={db.shoppingCheckedKeys}
              customItems={db.customShoppingItems}
              onToggleCheckedKey={(key) =>
                updateDb((prev) => ({
                  ...prev,
                  shoppingCheckedKeys: {
                    ...prev.shoppingCheckedKeys,
                    [key]: !prev.shoppingCheckedKeys[key]
                  }
                }))
              }
              onResetChecked={() =>
                updateDb((prev) => ({
                  ...prev,
                  shoppingCheckedKeys: {},
                  customShoppingItems: prev.customShoppingItems.map((c) => ({
                    ...c,
                    checked: false
                  }))
                }))
              }
              onAddCustomItem={(item: CustomShoppingItem) =>
                updateDb((prev) => ({
                  ...prev,
                  customShoppingItems: [...prev.customShoppingItems, item]
                }))
              }
              onToggleCustomItem={(id) =>
                updateDb((prev) => ({
                  ...prev,
                  customShoppingItems: prev.customShoppingItems.map((c) =>
                    c.id === id ? { ...c, checked: !c.checked } : c
                  )
                }))
              }
              onDeleteCustomItem={(id) =>
                updateDb((prev) => ({
                  ...prev,
                  customShoppingItems: prev.customShoppingItems.filter((c) => c.id !== id)
                }))
              }
            />
          )}

          {activeTab === 'recipes' && (
            <RecipesView
              recipes={db.recipes}
              products={db.products}
              productsMap={productsMap}
              mealSlots={db.settings.mealSlots}
              onSelectRecipe={(recipe) => setDetailState({ recipe })}
              onCreateRecipe={() => setRecipeEditorState({ open: true, recipe: null })}
              onCreateProduct={() => setProductEditorState({ open: true, product: null })}
              onEditProduct={(product) => setProductEditorState({ open: true, product })}
              onOpenBulkSwap={() => setBulkSwapOpen(true)}
              onOpenAiAssistant={() => setAiModalState({ open: true, recipe: null })}
              pendingAiCount={pendingAiQueue.length}
            />
          )}

          {activeTab === 'progress' && (
            <ProgressView
              todayIso={todayIso}
              settings={db.settings}
              weights={db.weights}
              entries={db.entries}
              recipesMap={recipesMap}
              productsMap={productsMap}
              onSaveWeight={handleSaveWeight}
              onDeleteWeight={handleDeleteWeight}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}
        </main>
      </div>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        shoppingBadgeCount={shoppingUncheckedCount}
      />

      {/* Recipe / Meal Entry Detail Modal */}
      {detailState && (
        <RecipeDetailModal
          recipe={detailState.recipe}
          entry={detailState.entry}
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
          onDeleteEntry={(entryId) =>
            updateDb((prev) => ({
              ...prev,
              entries: prev.entries.filter((e) => e.id !== entryId)
            }))
          }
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

      {/* Add / Plan Meal Modal */}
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
          onClose={() => setAddMealState({ open: false })}
          onAddEntries={(newEntries, replacedEntryId) =>
            updateDb((prev) => ({
              ...prev,
              entries: [
                ...prev.entries.filter((e) => e.id !== replacedEntryId),
                ...newEntries
              ]
            }))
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

      {/* 3-Day Catering Menu Picker + Surprises Modal */}
      {cateringModalOpen && (
        <CateringMenuModal
          initialStartDate={selectedDate}
          settings={db.settings}
          recipes={db.recipes}
          entries={db.entries}
          productsMap={productsMap}
          onClose={() => setCateringModalOpen(false)}
          onApplyPlan={(datesToClear, createdEntries) =>
            updateDb((prev) => {
              const clearSet = new Set(datesToClear);
              return {
                ...prev,
                entries: [
                  ...prev.entries.filter((e) => !clearSet.has(e.date)),
                  ...createdEntries
                ]
              };
            })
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
          onOpenSettings={() => setSettingsOpen(true)}
          onClose={() => setAiModalState({ open: false })}
        />
      )}

      {/* Settings & Backup Modal */}
      {settingsOpen && (
        <SettingsModal
          db={db}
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
          onClose={() => setSettingsOpen(false)}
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
    </div>
  );
};
