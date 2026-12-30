import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Database,
  FileText,
  ImagePlus,
  Loader2,
  Pencil,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
  X
} from 'lucide-react';
import { AiMealBreakdownItem, MealSlotConfig, PlannedMealEntry, Product } from '../types';
import { compressImageForAi, formatPlNumber, makeId, round2 } from '../utils/nutrition';
import {
  AiMealEstimate,
  analyzeMealWithGemini,
  sumAiBreakdown
} from '../utils/recipeAssistant';
import { NumericInput } from './NumericInput';

interface AiMealLogModalProps {
  date: string;
  initialSlotId?: string;
  initialMode?: 'photo' | 'label' | 'text';
  editingEntry?: PlannedMealEntry | null;
  mealSlots: MealSlotConfig[];
  products: Product[];
  geminiApiKey: string;
  geminiModel: string;
  isOnline: boolean;
  onClose: () => void;
  onSaveEntry: (entry: PlannedMealEntry) => void;
  onSaveProductToCatalog?: (product: Product) => void;
  onOpenSettings: () => void;
}

type InputMode = 'photo' | 'label' | 'text';

const PORTION_SCALES = [0.5, 0.75, 1, 1.25, 1.5];

export const AiMealLogModal: React.FC<AiMealLogModalProps> = ({
  date,
  initialSlotId,
  initialMode,
  editingEntry,
  mealSlots,
  products,
  geminiApiKey,
  geminiModel,
  isOnline,
  onClose,
  onSaveEntry,
  onSaveProductToCatalog,
  onOpenSettings
}) => {
  const enabledSlots = useMemo(() => {
    const active = mealSlots.filter((s) => s.enabled);
    return active.length > 0 ? active : mealSlots;
  }, [mealSlots]);

  const inferSlotByTime = () => {
    if (editingEntry?.slotId) return editingEntry.slotId;
    if (initialSlotId) return initialSlotId;
    const h = new Date().getHours();
    if (h < 11) return enabledSlots.find((s) => s.id === 'breakfast')?.id ?? enabledSlots[0]?.id ?? 'breakfast';
    if (h < 17) return enabledSlots.find((s) => s.id === 'lunch')?.id ?? enabledSlots[0]?.id ?? 'lunch';
    return enabledSlots.find((s) => s.id === 'dinner')?.id ?? enabledSlots[enabledSlots.length - 1]?.id ?? 'dinner';
  };

  const initialEstimateFromEntry: AiMealEstimate | null = useMemo(() => {
    if (!editingEntry?.aiBreakdown || editingEntry.aiBreakdown.length === 0) return null;
    return {
      title: editingEntry.customTitle || 'Posiłek (AI)',
      source: editingEntry.aiSource ?? 'text',
      confidence: editingEntry.aiConfidence ?? 'medium',
      note: editingEntry.aiNote ?? '',
      items: editingEntry.aiBreakdown,
      totals: sumAiBreakdown(editingEntry.aiBreakdown)
    };
  }, [editingEntry]);

  const [mode, setMode] = useState<InputMode>(
    editingEntry?.aiSource ?? initialMode ?? 'photo'
  );
  const [savedToCatalogNotice, setSavedToCatalogNotice] = useState(false);
  const [slotId, setSlotId] = useState<string>(inferSlotByTime);
  const [description, setDescription] = useState('');
  const [conservativeMode, setConservativeMode] = useState(true);

  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>('image/jpeg');
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isCorrecting, setIsCorrecting] = useState(false);
  const [correctionNote, setCorrectionNote] = useState('');
  const [expandedEditItemIdx, setExpandedEditItemIdx] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Result state (editable before saving)
  const [estimate, setEstimate] = useState<AiMealEstimate | null>(initialEstimateFromEntry);
  const [editedTitle, setEditedTitle] = useState(initialEstimateFromEntry?.title ?? '');
  const [editedItems, setEditedItems] = useState<AiMealBreakdownItem[]>(
    initialEstimateFromEntry?.items ?? []
  );
  const [portionScale, setPortionScale] = useState(1);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const hasApiKey = Boolean(geminiApiKey.trim());

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageForAi(file, 1024);
      setImageBase64(compressed.base64);
      setImageMimeType(compressed.mimeType);
      setImagePreview(compressed.previewUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się wczytać zdjęcia.');
    }
  };

  const handleAnalyze = async () => {
    if (!hasApiKey) {
      setError('Dodaj najpierw klucz Gemini API w Ustawieniach.');
      return;
    }
    if (!isOnline) {
      setError('Brak połączenia z internetem — analiza AI wymaga sieci.');
      return;
    }
    if (mode !== 'text' && !imageBase64 && !description.trim()) {
      setError('Zrób zdjęcie posiłku albo wpisz krótki opis.');
      return;
    }
    if (mode === 'text' && !description.trim()) {
      setError('Wpisz co zjadłeś (np. „2 jajka na maśle, 2 kromki chleba z szynką”).');
      return;
    }

    setError(null);
    setIsAnalyzing(true);
    try {
      const result = await analyzeMealWithGemini({
        mode,
        description: description.trim() || undefined,
        imageBase64: mode === 'text' ? undefined : imageBase64 ?? undefined,
        imageMimeType,
        conservativeMode,
        products,
        apiKey: geminiApiKey,
        model: geminiModel
      });
      setEstimate(result);
      setEditedTitle(result.title);
      setEditedItems(result.items);
      setPortionScale(1);
      setExpandedEditItemIdx(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się przeanalizować posiłku.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCorrectWithAi = async () => {
    const note = correctionNote.trim();
    if (!note || !estimate) return;
    if (!hasApiKey) {
      setError('Dodaj najpierw klucz Gemini API w Ustawieniach.');
      return;
    }
    if (!isOnline) {
      setError('Brak połączenia z internetem — poprawka AI wymaga sieci.');
      return;
    }
    setError(null);
    setIsCorrecting(true);
    try {
      const result = await analyzeMealWithGemini({
        mode: estimate.source,
        description: description.trim() || undefined,
        imageBase64: mode === 'text' ? undefined : imageBase64 ?? undefined,
        imageMimeType,
        conservativeMode,
        products,
        previousEstimate: {
          title: editedTitle.trim() || estimate.title,
          items: scaledItems,
          note: estimate.note
        },
        correctionNote: note,
        apiKey: geminiApiKey,
        model: geminiModel
      });
      setEstimate(result);
      setEditedTitle(result.title);
      setEditedItems(result.items);
      setPortionScale(1);
      setCorrectionNote('');
      setExpandedEditItemIdx(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się poprawić wyliczenia.');
    } finally {
      setIsCorrecting(false);
    }
  };

  const scaledItems = useMemo(() => {
    return editedItems.map((it) => ({
      ...it,
      grams: Math.max(1, Math.round(it.grams * portionScale)),
      kcal: Math.max(0, Math.round(it.kcal * portionScale)),
      protein: round2(it.protein * portionScale),
      fat: round2(it.fat * portionScale),
      carbs: round2(it.carbs * portionScale)
    }));
  }, [editedItems, portionScale]);

  const totals = useMemo(() => sumAiBreakdown(scaledItems), [scaledItems]);

  const handleChangeItemGrams = (idx: number, nextGramsRaw: string) => {
    const nextGrams = Math.max(1, Math.round(Number(nextGramsRaw) || 0));
    setEditedItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        const baseGrams = Math.max(1, it.grams);
        const factor = nextGrams / baseGrams;
        return {
          ...it,
          grams: nextGrams,
          kcal: Math.max(0, Math.round(it.kcal * factor)),
          protein: round2(it.protein * factor),
          fat: round2(it.fat * factor),
          carbs: round2(it.carbs * factor)
        };
      })
    );
  };

  const handleChangeItemField = (
    idx: number,
    field: 'kcal' | 'protein' | 'fat' | 'carbs',
    rawVal: string
  ) => {
    const parsed = Math.max(0, Number(rawVal.replace(',', '.')) || 0);
    setEditedItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        if (field === 'kcal') {
          return { ...it, kcal: Math.round(parsed) };
        }
        const updated = { ...it, [field]: round2(parsed) };
        updated.kcal = Math.round(updated.protein * 4 + updated.fat * 9 + updated.carbs * 4);
        return updated;
      })
    );
  };

  const handleRemoveItem = (idx: number) => {
    setEditedItems((prev) => prev.filter((_, i) => i !== idx));
    setExpandedEditItemIdx(null);
  };

  const handleSave = () => {
    if (!estimate || scaledItems.length === 0) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const slotCfg = mealSlots.find((s) => s.id === slotId);

    const entry: PlannedMealEntry = {
      id: editingEntry?.id ?? makeId('entry'),
      date: editingEntry?.date ?? date,
      slotId,
      time: editingEntry?.time || slotCfg?.defaultTime || `${hh}:${mm}`,
      kind: 'quick',
      customTitle: editedTitle.trim() || estimate.title,
      quickMacros: totals,
      servings: 1,
      eaten: editingEntry ? editingEntry.eaten : true,
      aiBreakdown: scaledItems,
      aiConfidence: estimate.confidence,
      aiNote: estimate.note,
      aiSource: estimate.source,
      updatedAt: Date.now()
    };
    onSaveEntry(entry);
    onClose();
  };

  const confidenceBadge = (c: AiMealEstimate['confidence']) => {
    if (c === 'high') {
      return (
        <span className="px-2 py-0.5 rounded-full bg-[#E5F4D8] text-[#1A5632] text-[10.5px] font-bold">
          Wysoka dokładność
        </span>
      );
    }
    if (c === 'medium') {
      return (
        <span className="px-2 py-0.5 rounded-full bg-[#FFF2DC] text-[#9A4E12] text-[10.5px] font-bold">
          Średnia pewność
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10.5px] font-bold">
        Szacunek — sprawdź gramy
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center">
      <div className="bg-[#F6F4EE] w-full max-w-md max-h-[92vh] rounded-t-[28px] sm:rounded-[28px] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 pt-4 pb-3 bg-[#124B38] text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#A8E870]" />
            <div>
              <h2 className="text-[16px] font-extrabold leading-tight">
                {editingEntry ? 'Edycja posiłku AI' : 'Szybki licznik AI'}
              </h2>
              <p className="text-[11px] text-white/75">
                {editingEntry
                  ? 'Popraw gramy, makro lub doprecyzuj produkt przez AI'
                  : 'Zdjęcie, etykieta lub opis → makro bez zapisywania ciężkich zdjęć'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
          {!hasApiKey && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 flex items-center justify-between gap-3">
              <div className="text-xs text-amber-900 leading-snug">
                <strong>Brak klucza Gemini API.</strong> Dodaj go w Ustawieniach, aby liczyć posiłki przez AI.
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="shrink-0 px-3 py-1.5 rounded-xl bg-[#124B38] text-white text-xs font-bold"
              >
                Ustaw
              </button>
            </div>
          )}

          {/* Slot picker */}
          <div className="flex flex-wrap gap-1.5">
            {enabledSlots.map((slot) => (
              <button
                key={slot.id}
                type="button"
                onClick={() => setSlotId(slot.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  slotId === slot.id
                    ? 'bg-[#124B38] text-white'
                    : 'bg-white text-[#39453E] border border-[#E6E1D5]'
                }`}
              >
                {slot.name}
              </button>
            ))}
          </div>

          {/* Mode tabs & capture inputs (shown when creating a new AI meal) */}
          {!editingEntry && (
            <>
          <div className="grid grid-cols-3 gap-1.5 bg-[#EAE6DC] p-1 rounded-2xl">
            {(
              [
                { id: 'photo', label: 'Zdjęcie', Icon: Camera },
                { id: 'label', label: 'Etykieta', Icon: ScanLine },
                { id: 'text', label: 'Sam opis', Icon: FileText }
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setMode(id);
                  setError(null);
                }}
                className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                  mode === id
                    ? 'bg-white text-[#124B38] shadow-sm'
                    : 'text-[#515C55] hover:text-[#16231B]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          {/* Hidden file inputs */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFilePicked}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFilePicked}
          />

          {/* Photo / Label capture box */}
          {mode !== 'text' && (
            <div className="bg-white rounded-[20px] p-3.5 border border-[#EAE6DC] space-y-2.5">
              {imagePreview ? (
                <div className="relative">
                  <img
                    src={imagePreview}
                    alt="Podgląd posiłku"
                    className="w-full max-h-52 object-cover rounded-2xl border border-[#EAE6DC]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setImageBase64(null);
                      setImagePreview(null);
                    }}
                    className="absolute top-2 right-2 px-2.5 py-1 rounded-xl bg-black/65 text-white text-[11px] font-bold flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" /> Zmień
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="py-5 rounded-2xl border-2 border-dashed border-[#C7D8CD] bg-[#F4F9F5] text-[#124B38] flex flex-col items-center justify-center gap-1.5 active:scale-[0.98] transition"
                  >
                    <Camera className="w-6 h-6" />
                    <span className="text-xs font-extrabold">
                      {mode === 'label' ? 'Zrób zdjęcie etykiety' : 'Zrób zdjęcie'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="py-5 rounded-2xl border-2 border-dashed border-[#DFDACE] bg-[#FAF8F3] text-[#3B463F] flex flex-col items-center justify-center gap-1.5 active:scale-[0.98] transition"
                  >
                    <ImagePlus className="w-6 h-6" />
                    <span className="text-xs font-extrabold">Z galerii</span>
                  </button>
                </div>
              )}
              <p className="text-[11px] text-[#6E7771] leading-snug">
                {mode === 'label'
                  ? 'Zrób wyraźne zdjęcie tabeli wartości odżywczych. Dopisz niżej ile zjadłeś (np. „pół opakowania”).'
                  : 'Zdjęcie służy tylko do policzenia makro — nie obciąża bazy ani synchronizacji.'}
              </p>
            </div>
          )}

          {/* Description / Clarification textarea */}
          <div className="bg-white rounded-[20px] p-3.5 border border-[#EAE6DC] space-y-2">
            <label className="text-xs font-extrabold text-[#16231B] block">
              {mode === 'text'
                ? 'Opisz co zjadłeś (możesz podyktować głosowo z klawiatury)'
                : mode === 'label'
                  ? 'Ile zjadłeś? (opcjonalnie)'
                  : 'Doprecyzowanie (opcjonalnie, zwiększa dokładność)'}
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={mode === 'text' ? 3 : 2}
              placeholder={
                mode === 'label'
                  ? 'np. zjadłem całe opakowanie 200 g / pół paczki / 2 sztuki'
                  : mode === 'photo'
                    ? 'np. obiad od mamy: schabowy smażony na oleju, mizeria ze śmietaną 18%'
                    : 'np. 2 jajka na łyżeczce masła, 2 kromki chleba z szynką i pomidorem, kawa z mlekiem'
              }
              className="w-full rounded-xl border border-[#E2DDD1] bg-[#FAF9F5] px-3 py-2 text-sm text-[#16231B] focus:outline-none focus:border-[#175941] resize-none"
            />

            {/* Conservative fat-loss toggle */}
            <label className="flex items-center justify-between gap-2 pt-1 cursor-pointer select-none">
              <span className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#2D3B32]">
                <ShieldCheck className="w-4 h-4 text-[#175941] shrink-0" />
                Tryb bezpieczny na redukcję (dolicza ukryty tłuszcz/sos)
              </span>
              <input
                type="checkbox"
                checked={conservativeMode}
                onChange={(e) => setConservativeMode(e.target.checked)}
                className="w-4 h-4 accent-[#124B38]"
              />
            </label>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl px-3.5 py-2.5 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* Analyze CTA */}
          <button
            type="button"
            disabled={isAnalyzing || !hasApiKey}
            onClick={handleAnalyze}
            className="w-full py-3.5 rounded-2xl bg-[#124B38] text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition disabled:opacity-50"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Liczę kalorie i makro...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-[#A8E870]" />
                {estimate ? 'Przelicz ponownie' : 'Policz kalorie przez AI'}
              </>
            )}
          </button>
            </>
          )}

          {editingEntry && error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl px-3.5 py-2.5 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* Editable AI result card */}
          {estimate && (
            <div className="bg-white rounded-[22px] p-4 border-2 border-[#175941]/25 shadow-sm space-y-3">
              <div className="flex items-start justify-between gap-2">
                <input
                  type="text"
                  value={editedTitle}
                  onChange={(e) => setEditedTitle(e.target.value)}
                  className="flex-1 min-w-0 text-[15px] font-extrabold text-[#16231B] bg-[#FAF9F5] border border-[#E6E1D5] rounded-xl px-2.5 py-1.5 focus:outline-none focus:border-[#175941]"
                />
                {confidenceBadge(estimate.confidence)}
              </div>

              {estimate.note && (
                <p className="text-[11.5px] text-[#4E5A52] bg-[#F6F4EE] rounded-xl px-3 py-2 leading-snug">
                  💡 {estimate.note}
                </p>
              )}

              {/* Totals pill bar */}
              <div className="grid grid-cols-4 gap-1.5 bg-[#124B38] text-white rounded-2xl p-2.5 text-center">
                <div>
                  <div className="text-[16px] font-extrabold text-[#A8E870]">
                    {Math.round(totals.kcal)}
                  </div>
                  <div className="text-[10px] text-white/75 font-semibold">kcal</div>
                </div>
                <div>
                  <div className="text-[14px] font-extrabold">
                    {formatPlNumber(totals.protein, 0)} g
                  </div>
                  <div className="text-[10px] text-[#A8E870] font-semibold">Białko</div>
                </div>
                <div>
                  <div className="text-[14px] font-extrabold">
                    {formatPlNumber(totals.fat, 0)} g
                  </div>
                  <div className="text-[10px] text-[#F3A867] font-semibold">Tłuszcz</div>
                </div>
                <div>
                  <div className="text-[14px] font-extrabold">
                    {formatPlNumber(totals.carbs, 0)} g
                  </div>
                  <div className="text-[10px] text-[#B395F6] font-semibold">Węgle</div>
                </div>
              </div>

              {/* Quick portion scale */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-bold text-[#5C6660]">Skala porcji:</span>
                <div className="flex gap-1">
                  {PORTION_SCALES.map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setPortionScale(sc)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-extrabold transition ${
                        portionScale === sc
                          ? 'bg-[#124B38] text-white'
                          : 'bg-[#F2EFE8] text-[#3B463F]'
                      }`}
                    >
                      {formatPlNumber(sc)}×
                    </button>
                  ))}
                </div>
              </div>

              {/* Breakdown list */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#6E7771]">
                  Rozbicie na składniki (gramy lub ✎ makro)
                </div>
                {editedItems.map((it, idx) => {
                  const shown = scaledItems[idx];
                  const isEditingMacros = expandedEditItemIdx === idx;
                  return (
                    <div
                      key={`${it.name}_${idx}`}
                      className="bg-[#FAF9F5] border border-[#EAE6DC] rounded-xl px-2.5 py-2 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-[#16231B] truncate">{it.name}</div>
                          <div className="text-[11px] text-[#6E7771]">
                            {Math.round(shown.kcal)} kcal · B {formatPlNumber(shown.protein, 0)}g · T{' '}
                            {formatPlNumber(shown.fat, 0)}g · W {formatPlNumber(shown.carbs, 0)}g
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <NumericInput
                            min={1}
                            value={it.grams}
                            onChange={(next) => handleChangeItemGrams(idx, String(next))}
                            aria-label={`Gramatura ${it.name}`}
                            className="w-14 text-right text-xs font-bold bg-white border border-[#DCD6C8] rounded-lg px-1.5 py-1"
                          />
                          <span className="text-[11px] text-[#6E7771] font-semibold">g</span>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedEditItemIdx(isEditingMacros ? null : idx)
                            }
                            aria-label="Edytuj makro składnika"
                            title="Edytuj makro składnika"
                            className={`w-6 h-6 rounded-lg flex items-center justify-center transition ${
                              isEditingMacros
                                ? 'bg-[#124B38] text-white'
                                : 'text-[#4B5650] hover:bg-[#EAE6DC]'
                            }`}
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            aria-label="Usuń składnik"
                            className="w-6 h-6 rounded-lg text-rose-600 hover:bg-rose-50 flex items-center justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isEditingMacros && (
                        <div className="grid grid-cols-4 gap-1.5 pt-1.5 border-t border-[#EAE6DC]">
                          <label className="text-[10px] font-bold text-[#5C6660]">
                            kcal
                            <input
                              type="number"
                              min={0}
                              value={it.kcal}
                              onChange={(e) => handleChangeItemField(idx, 'kcal', e.target.value)}
                              className="mt-0.5 w-full text-xs font-bold text-[#16231B] bg-white border border-[#DCD6C8] rounded-lg px-1.5 py-1"
                            />
                          </label>
                          <label className="text-[10px] font-bold text-[#1A5632]">
                            Białko (g)
                            <input
                              type="number"
                              min={0}
                              step="0.5"
                              value={it.protein}
                              onChange={(e) => handleChangeItemField(idx, 'protein', e.target.value)}
                              className="mt-0.5 w-full text-xs font-bold text-[#16231B] bg-white border border-[#DCD6C8] rounded-lg px-1.5 py-1"
                            />
                          </label>
                          <label className="text-[10px] font-bold text-[#9A4E12]">
                            Tłuszcz (g)
                            <input
                              type="number"
                              min={0}
                              step="0.5"
                              value={it.fat}
                              onChange={(e) => handleChangeItemField(idx, 'fat', e.target.value)}
                              className="mt-0.5 w-full text-xs font-bold text-[#16231B] bg-white border border-[#DCD6C8] rounded-lg px-1.5 py-1"
                            />
                          </label>
                          <label className="text-[10px] font-bold text-[#5C3FA8]">
                            Węgle (g)
                            <input
                              type="number"
                              min={0}
                              step="0.5"
                              value={it.carbs}
                              onChange={(e) => handleChangeItemField(idx, 'carbs', e.target.value)}
                              className="mt-0.5 w-full text-xs font-bold text-[#16231B] bg-white border border-[#DCD6C8] rounded-lg px-1.5 py-1"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Quick AI follow-up correction */}
              <div className="bg-[#F4F9F5] border border-[#D4E6D9] rounded-2xl p-2.5 space-y-1.5">
                <label className="text-[11px] font-extrabold text-[#124B38] flex items-center gap-1">
                  <Wand2 className="w-3.5 h-3.5" /> Coś się nie zgadza? Doprecyzuj przez AI
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={correctionNote}
                    onChange={(e) => setCorrectionNote(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && correctionNote.trim() && !isCorrecting) {
                        e.preventDefault();
                        void handleCorrectWithAi();
                      }
                    }}
                    placeholder="np. kiełbasa to Select z szynki, a ser Pilos High Protein"
                    className="flex-1 min-w-0 bg-white border border-[#D4E6D9] rounded-xl px-2.5 py-1.5 text-xs text-[#16231B] focus:outline-none focus:border-[#175941]"
                  />
                  <button
                    type="button"
                    disabled={isCorrecting || !correctionNote.trim() || !hasApiKey}
                    onClick={() => void handleCorrectWithAi()}
                    className="shrink-0 px-3 py-1.5 rounded-xl bg-[#124B38] text-white text-xs font-extrabold flex items-center gap-1 disabled:opacity-50 active:scale-95 transition"
                  >
                    {isCorrecting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      'Popraw'
                    )}
                  </button>
                </div>
              </div>

              {/* Save CTA */}
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={scaledItems.length === 0}
                  onClick={handleSave}
                  className="w-full py-3 rounded-2xl bg-[#A8E870] text-[#103829] text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition disabled:opacity-50"
                >
                  <Check className="w-4 h-4 stroke-[2.8]" />
                  {editingEntry
                    ? `Zapisz zmiany (${Math.round(totals.kcal)} kcal)`
                    : `Zapisz jako zjedzone (${Math.round(totals.kcal)} kcal)`}
                </button>

                {onSaveProductToCatalog &&
                  scaledItems.length === 1 &&
                  scaledItems[0].grams > 0 && (
                    <button
                      type="button"
                      disabled={savedToCatalogNotice}
                      onClick={() => {
                        const item = scaledItems[0];
                        const factor = 100 / Math.max(1, item.grams);
                        const newProd: Product = {
                          id: makeId('p_lbl'),
                          name: editedTitle.trim() || item.name,
                          category: 'other',
                          kcalPer100g: Math.round(item.kcal * factor),
                          proteinPer100g: round2(item.protein * factor),
                          fatPer100g: round2(item.fat * factor),
                          carbsPer100g: round2(item.carbs * factor),
                          defaultUnitName: 'porcja',
                          defaultUnitGrams: item.grams,
                          sourceKind: 'ready',
                          updatedAt: Date.now()
                        };
                        onSaveProductToCatalog(newProd);
                        setSavedToCatalogNotice(true);
                      }}
                      className="w-full py-2.5 rounded-2xl bg-[#F2EFE8] text-[#124B38] text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-60 active:scale-[0.98] transition"
                    >
                      <Database className="w-3.5 h-3.5" />
                      {savedToCatalogNotice
                        ? 'Zapisano produkt w Twojej bazie ✓'
                        : 'Zapisz ten produkt na stałe do mojej bazy (na 100 g)'}
                    </button>
                  )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
