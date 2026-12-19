import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  CloudOff,
  Loader2,
  Play,
  Settings,
  Sparkles,
  Trash2,
  Wand2,
  Wifi,
  X
} from 'lucide-react';
import { Product, Recipe } from '../types';
import { calcRecipeMacros, formatPlNumber, makeId } from '../utils/nutrition';
import { LocalIntegrationConfig, PendingAiRequest } from '../utils/localSecrets';
import {
  AiRecipeProposal,
  runGeminiRecipeAssistant,
  runOfflineRecipeAssistant
} from '../utils/recipeAssistant';

interface RecipeAiModalProps {
  initialRecipe?: Recipe | null;
  recipes: Recipe[];
  products: Product[];
  productsMap: Map<string, Product>;
  integrationConfig: LocalIntegrationConfig;
  isOnline: boolean;
  pendingQueue: PendingAiRequest[];
  onUpdatePendingQueue: (next: PendingAiRequest[]) => void;
  onApplyProposal: (proposal: AiRecipeProposal) => void;
  onOpenSettings: () => void;
  onClose: () => void;
}

const EXAMPLE_PROMPTS = [
  'Zamień kurczaka na indyka',
  'Podbij białko do 45 g',
  'Skaluj do 550 kcal',
  'Zmniejsz ryż do 50 g i dodaj 100 g skyru',
  'Przerób na wersję z air fryera i zaktualizuj kroki'
];

export const RecipeAiModal: React.FC<RecipeAiModalProps> = ({
  initialRecipe,
  recipes,
  products,
  productsMap,
  integrationConfig,
  isOnline,
  pendingQueue,
  onUpdatePendingQueue,
  onApplyProposal,
  onOpenSettings,
  onClose
}) => {
  const hasGeminiKey = Boolean(integrationConfig.geminiApiKey.trim());
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(initialRecipe?.id ?? '');
  const [mode, setMode] = useState<'auto' | 'offline' | 'gemini'>('auto');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canQueue, setCanQueue] = useState(false);
  const [proposal, setProposal] = useState<AiRecipeProposal | null>(null);
  const [activeQueueId, setActiveQueueId] = useState<string | null>(null);

  const selectedRecipe = useMemo(
    () => recipes.find((r) => r.id === selectedRecipeId) ?? null,
    [recipes, selectedRecipeId]
  );

  const previewProductsMap = useMemo(() => {
    const m = new Map(productsMap);
    proposal?.newProducts.forEach((p) => m.set(p.id, p));
    return m;
  }, [productsMap, proposal]);

  const beforeMacros = useMemo(() => {
    if (!proposal?.beforeRecipe) return null;
    return calcRecipeMacros(proposal.beforeRecipe, productsMap);
  }, [proposal, productsMap]);

  const afterMacros = useMemo(() => {
    if (!proposal) return null;
    return calcRecipeMacros(proposal.afterRecipe, previewProductsMap);
  }, [proposal, previewProductsMap]);

  const executePrompt = async (
    textToRun: string,
    overrideRecipe?: Recipe | null,
    queueItemId?: string
  ) => {
    const clean = textToRun.trim();
    if (!clean) return;
    setError(null);
    setCanQueue(false);
    setProposal(null);
    setActiveQueueId(queueItemId ?? null);

    const target = overrideRecipe !== undefined ? overrideRecipe : selectedRecipe;

    // 1. Offline-only mode
    if (mode === 'offline') {
      const res = runOfflineRecipeAssistant(clean, target, products, recipes);
      if (res.proposal) {
        setProposal(res.proposal);
      } else {
        setError(res.error ?? 'Nie udało się rozpoznać polecenia offline.');
        setCanQueue(Boolean(res.canQueueForGemini));
      }
      return;
    }

    // 2. Auto mode: try offline first if we're offline OR if no Gemini key is set
    if (mode === 'auto') {
      const offlineRes = runOfflineRecipeAssistant(clean, target, products, recipes);
      if (!isOnline || !hasGeminiKey) {
        if (offlineRes.proposal) {
          setProposal(offlineRes.proposal);
        } else {
          setError(
            !isOnline
              ? 'Jesteś offline, a to polecenie wymaga pełnego AI. Możesz zapisać je w kolejce na Wi-Fi.'
              : offlineRes.error ?? 'Wpisz klucz Gemini API w Ustawieniach, aby używać swobodnych poleceń AI.'
          );
          setCanQueue(!isOnline || hasGeminiKey);
        }
        return;
      }
      // Online + Gemini key available: if offline matched a simple direct edit AND prompt is short/simple,
      // still prefer Gemini when user asks for steps/air fryer/new recipe; otherwise Gemini handles everything cleanly!
      const wantsCreative =
        /(przerob|przepis|stworz|nowy|kroki|air\s*fryer|patelni|piekarnik|fit|wegan|bez\s+nabial|zamiennik|dlaczego|jak)/i.test(
          clean
        );
      if (!wantsCreative && offlineRes.proposal) {
        setProposal(offlineRes.proposal);
        return;
      }
    }

    // 3. Gemini Online mode
    if (!hasGeminiKey) {
      setError('Aby korzystać z pełnego Gemini AI, wklej swój darmowy klucz API w Ustawieniach.');
      return;
    }
    if (!isOnline) {
      setError('Brak połączenia z internetem. Zapisz prośbę w kolejce, a uruchomisz ją po powrocie Wi-Fi.');
      setCanQueue(true);
      return;
    }

    setLoading(true);
    try {
      const aiProp = await runGeminiRecipeAssistant(
        clean,
        target,
        products,
        recipes,
        integrationConfig.geminiApiKey,
        integrationConfig.geminiModel
      );
      setProposal(aiProp);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Błąd podczas łączenia z Gemini AI.');
    } finally {
      setLoading(false);
    }
  };

  const handleQueueForWifi = () => {
    const clean = prompt.trim();
    if (!clean) return;
    const item: PendingAiRequest = {
      id: makeId('aiq'),
      createdAt: Date.now(),
      prompt: clean,
      recipeId: selectedRecipe?.id,
      recipeLabel: selectedRecipe ? `${selectedRecipe.code} ${selectedRecipe.name}` : undefined
    };
    onUpdatePendingQueue([item, ...pendingQueue]);
    setPrompt('');
    setError(null);
    setCanQueue(false);
  };

  const handleConfirmApply = () => {
    if (!proposal) return;
    onApplyProposal(proposal);
    if (activeQueueId) {
      onUpdatePendingQueue(pendingQueue.filter((q) => q.id !== activeQueueId));
    }
    onClose();
  };

  const renderDelta = (afterVal: number, beforeVal?: number, suffix = '') => {
    if (beforeVal === undefined) return null;
    const diff = Math.round((afterVal - beforeVal) * 10) / 10;
    if (Math.abs(diff) < 0.5) return null;
    const positive = diff > 0;
    return (
      <span
        className={`text-[10.5px] font-bold ml-1 ${
          positive ? 'text-[#A8E870]' : 'text-[#F3A867]'
        }`}
      >
        ({positive ? '+' : ''}
        {formatPlNumber(diff, 0)}
        {suffix})
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-[#F6F4EE] w-full max-w-md max-h-[92vh] rounded-t-[28px] sm:rounded-[28px] overflow-hidden flex flex-col shadow-2xl border border-[#E5E0D4]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-4 pb-3 bg-white border-b border-[#EAE6DC]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#124B38] text-[#A8E870] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#16231B] leading-tight">
                Asystent AI przepisów
              </h2>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#647069]">
                {isOnline ? (
                  <span className="inline-flex items-center gap-1 text-[#155E42]">
                    <Wifi className="w-3 h-3" /> Online
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-700">
                    <CloudOff className="w-3 h-3" /> Offline
                  </span>
                )}
                <span>·</span>
                <span>{hasGeminiKey ? 'Gemini + Offline' : 'Tylko tryb Offline'}</span>
              </div>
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

        {/* Body */}
        <div className="p-4 space-y-3.5 overflow-y-auto">
          {/* Mode selector */}
          <div className="grid grid-cols-3 gap-1.5 bg-[#EAE7DF] p-1 rounded-2xl">
            {(
              [
                ['auto', 'Auto (Hybryda)'],
                ['offline', 'Offline (0 ms)'],
                ['gemini', 'Gemini AI']
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setMode(val)}
                className={`py-1.5 rounded-xl text-[11.5px] font-bold transition ${
                  mode === val ? 'bg-[#124B38] text-white shadow-xs' : 'text-[#354039]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {!hasGeminiKey && (
            <div className="bg-[#FFF8EA] border border-[#F0D9AC] rounded-2xl p-3 flex items-center justify-between gap-2">
              <div className="text-[11.5px] text-[#6B4310] leading-snug">
                <strong>Tryb Offline działa od razu.</strong> Aby przerabiać przepisy swobodnym
                językiem (np. air fryer, nowe dania), dodaj darmowy klucz Gemini w Ustawieniach.
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="shrink-0 px-2.5 py-1.5 rounded-xl bg-[#124B38] text-white text-[11px] font-bold flex items-center gap-1"
              >
                <Settings className="w-3 h-3" /> Klucz
              </button>
            </div>
          )}

          {/* Target recipe selector */}
          <div className="bg-white rounded-2xl p-3.5 border border-[#EAE6DC] space-y-2">
            <label className="block text-[11.5px] font-extrabold text-[#16231B]">
              Przepis do modyfikacji
            </label>
            <select
              value={selectedRecipeId}
              onChange={(e) => {
                setSelectedRecipeId(e.target.value);
                setProposal(null);
              }}
              className="fit-select w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-bold text-[#1A241E]"
            >
              <option value="">✨ Wykryj z treści / utwórz nowy przepis (Gemini)</option>
              {recipes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} · {r.name}
                </option>
              ))}
            </select>

            <label className="block text-[11.5px] font-extrabold text-[#16231B] pt-1">
              Co mam zmienić?
            </label>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Np. „Zamień kurczaka na indyka i zmniejsz ryż do 50 g” lub „Przerób na wersję z air fryera pod 600 kcal”"
              className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2.5 text-xs font-medium text-[#1A241E] placeholder:text-[#8A948E] focus:outline-none focus:border-[#175941] resize-none"
            />

            {/* Quick suggestion chips */}
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {EXAMPLE_PROMPTS.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setPrompt(ex)}
                  className="px-2.5 py-1 rounded-full bg-[#F2EFE8] hover:bg-[#E5E0D5] text-[11px] font-semibold text-[#303B34] transition"
                >
                  {ex}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={loading || !prompt.trim()}
              onClick={() => void executePrompt(prompt)}
              className="w-full py-2.5 rounded-xl bg-[#124B38] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.99] transition"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Przetwarzam prośbę...
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4 text-[#A8E870]" /> Przygotuj podgląd zmian
                </>
              )}
            </button>
          </div>

          {/* Error & Offline queue option */}
          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-3 text-xs space-y-2">
              <div className="font-semibold leading-relaxed">{error}</div>
              {canQueue && prompt.trim() && (
                <button
                  type="button"
                  onClick={handleQueueForWifi}
                  className="w-full py-2 rounded-xl bg-[#124B38] text-white text-[11.5px] font-bold flex items-center justify-center gap-1.5"
                >
                  <Clock className="w-3.5 h-3.5" /> Zapisz prośbę w kolejce na Wi-Fi
                </button>
              )}
            </div>
          )}

          {/* Pending offline queue */}
          {pendingQueue.length > 0 && (
            <div className="bg-white rounded-2xl p-3.5 border border-[#EAE6DC] space-y-2">
              <div className="text-xs font-extrabold text-[#16231B] flex items-center justify-between">
                <span>Kolejka oczekująca na Wi-Fi ({pendingQueue.length})</span>
                {isOnline && hasGeminiKey && (
                  <span className="text-[10.5px] font-bold text-[#155E42] bg-[#DCF4C6] px-2 py-0.5 rounded-full">
                    Gotowe do uruchomienia
                  </span>
                )}
              </div>
              <div className="space-y-1.5">
                {pendingQueue.map((item) => (
                  <div
                    key={item.id}
                    className="bg-[#F6F4EE] rounded-xl p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      {item.recipeLabel && (
                        <div className="text-[10.5px] font-bold text-[#155E42] truncate">
                          {item.recipeLabel}
                        </div>
                      )}
                      <div className="text-xs font-semibold text-[#1E2822] line-clamp-2">
                        {item.prompt}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={!isOnline || !hasGeminiKey || loading}
                        onClick={() => {
                          const target = item.recipeId
                            ? recipes.find((r) => r.id === item.recipeId) ?? null
                            : null;
                          if (target) setSelectedRecipeId(target.id);
                          setPrompt(item.prompt);
                          void executePrompt(item.prompt, target, item.id);
                        }}
                        title="Uruchom z Gemini AI"
                        className="w-7 h-7 rounded-lg bg-[#124B38] disabled:opacity-40 text-white flex items-center justify-center"
                      >
                        <Play className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePendingQueue(pendingQueue.filter((q) => q.id !== item.id))
                        }
                        title="Usuń z kolejki"
                        className="w-7 h-7 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Before / After Preview */}
          {proposal && afterMacros && (
            <div className="bg-white rounded-2xl p-4 border-2 border-[#124B38] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#124B38] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  Podgląd propozycji ({proposal.engine === 'gemini' ? 'Gemini AI' : 'Offline'})
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#DCF4C6] text-[#1A5632] text-[10.5px] font-bold">
                  {proposal.action === 'create_recipe' ? 'Nowy przepis' : proposal.afterRecipe.code}
                </span>
              </div>

              <p className="text-xs font-bold text-[#16231B]">{proposal.summary}</p>

              {/* Changes bullet list */}
              <ul className="space-y-1">
                {proposal.changes.map((c, idx) => (
                  <li key={idx} className="text-[11.5px] text-[#354039] flex items-start gap-1.5">
                    <span className="text-[#175941] font-extrabold">•</span>
                    <span>{c}</span>
                  </li>
                ))}
              </ul>

              {/* Macros preview card */}
              <div className="bg-[#124B38] text-white rounded-xl p-3 grid grid-cols-4 gap-1.5 text-center">
                <div>
                  <div className="text-[10px] text-white/75">Kcal</div>
                  <div className="text-sm font-extrabold">
                    {formatPlNumber(afterMacros.kcal, 0)}
                    {renderDelta(afterMacros.kcal, beforeMacros?.kcal)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#A8E870]">Białko</div>
                  <div className="text-sm font-bold">
                    {formatPlNumber(afterMacros.protein, 0)}g
                    {renderDelta(afterMacros.protein, beforeMacros?.protein)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#F3A867]">Tłuszcze</div>
                  <div className="text-sm font-bold">
                    {formatPlNumber(afterMacros.fat, 0)}g
                    {renderDelta(afterMacros.fat, beforeMacros?.fat)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#B395F6]">Węgle</div>
                  <div className="text-sm font-bold">
                    {formatPlNumber(afterMacros.carbs, 0)}g
                    {renderDelta(afterMacros.carbs, beforeMacros?.carbs)}
                  </div>
                </div>
              </div>

              {/* Updated recipe title & ingredients */}
              <div>
                <div className="text-xs font-extrabold text-[#16231B] mb-1.5">
                  {proposal.afterRecipe.name} ({proposal.afterRecipe.prepMinutes} min)
                </div>
                <ul className="divide-y divide-[#F2EFE7] text-xs">
                  {proposal.afterRecipe.ingredients.map((ing, idx) => {
                    const p = previewProductsMap.get(ing.productId);
                    const isNewProd = proposal.newProducts.some((np) => np.id === ing.productId);
                    return (
                      <li
                        key={`${ing.productId}_${idx}`}
                        className="py-1.5 flex items-center justify-between gap-2"
                      >
                        <span className="font-semibold text-[#1E2822] truncate">
                          {p?.name ?? ing.productId}
                          {isNewProd && (
                            <span className="ml-1.5 text-[10px] font-bold bg-[#E6F2EC] text-[#14533C] px-1.5 py-0.5 rounded-full">
                              nowy
                            </span>
                          )}
                        </span>
                        <span className="font-bold text-[#14533C] shrink-0">
                          {formatPlNumber(ing.grams, 0)} g
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {proposal.afterRecipe.steps.length > 0 && (
                <div className="pt-1 border-t border-[#F0ECE2]">
                  <div className="text-[11px] font-bold text-[#6B746E] mb-1">
                    Kroki przygotowania ({proposal.afterRecipe.steps.length})
                  </div>
                  <ol className="space-y-1 text-[11.5px] text-[#2C3630] list-decimal list-inside">
                    {proposal.afterRecipe.steps.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ol>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setProposal(null)}
                  className="px-4 py-2.5 rounded-xl bg-[#EFECE4] text-[#26302A] text-xs font-bold"
                >
                  Odrzuć
                </button>
                <button
                  type="button"
                  onClick={handleConfirmApply}
                  className="flex-1 py-2.5 rounded-xl bg-[#124B38] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4 text-[#A8E870]" /> Zastosuj zmiany
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
