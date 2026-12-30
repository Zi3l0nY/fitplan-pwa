import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Database,
  ImagePlus,
  Keyboard,
  Loader2,
  Pencil,
  ScanBarcode,
  ScanLine,
  Search,
  X
} from 'lucide-react';
import { MealSlotConfig, PlannedMealEntry, Product, ShopCategory } from '../types';
import {
  calcProductMacros,
  formatPlNumber,
  makeId,
  round2,
  SHOP_CATEGORY_LABELS
} from '../utils/nutrition';
import {
  buildProductFromOff,
  lookupBarcodeOpenFoodFacts,
  normalizeBarcode
} from '../utils/openFoodFacts';
import { NumericInput } from './NumericInput';

interface BarcodeScannerModalProps {
  date: string;
  initialSlotId?: string;
  mealSlots: MealSlotConfig[];
  products: Product[];
  isOnline: boolean;
  /** 'log_meal' logs eaten meal, 'add_product_only' saves to catalog, 'add_to_fridge' adds scanned product to fridge */
  mode?: 'log_meal' | 'add_product_only' | 'add_to_fridge';
  onClose: () => void;
  onSaveProduct: (product: Product) => void;
  onSaveMealAndOptionalProduct: (entry: PlannedMealEntry, newProduct?: Product) => void;
  onAddProductToFridge?: (product: Product, grams: number, shouldSaveProduct: boolean) => void;
  onFallbackToAiLabel?: () => void;
  onFallbackToManualProduct?: (barcode: string) => void;
}

const SCANNER_ELEMENT_ID = 'fitplan-barcode-reader';

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  date,
  initialSlotId,
  mealSlots,
  products,
  isOnline,
  mode = 'log_meal',
  onClose,
  onSaveProduct,
  onSaveMealAndOptionalProduct,
  onAddProductToFridge,
  onFallbackToAiLabel,
  onFallbackToManualProduct
}) => {
  const enabledSlots = useMemo(() => {
    const active = mealSlots.filter((s) => s.enabled);
    return active.length > 0 ? active : mealSlots;
  }, [mealSlots]);

  const inferSlotByTime = () => {
    if (initialSlotId) return initialSlotId;
    const h = new Date().getHours();
    if (h < 11) return enabledSlots.find((s) => s.id === 'breakfast')?.id ?? enabledSlots[0]?.id ?? 'breakfast';
    if (h < 17) return enabledSlots.find((s) => s.id === 'lunch')?.id ?? enabledSlots[0]?.id ?? 'lunch';
    return enabledSlots.find((s) => s.id === 'dinner')?.id ?? enabledSlots[enabledSlots.length - 1]?.id ?? 'dinner';
  };

  const [slotId, setSlotId] = useState<string>(inferSlotByTime);
  const [cameraActive, setCameraActive] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [notFoundBarcode, setNotFoundBarcode] = useState<string | null>(null);

  // Resolved product state
  const [matchedLocalProduct, setMatchedLocalProduct] = useState<Product | null>(null);
  const [draftProduct, setDraftProduct] = useState<Product | null>(null);
  const [productImageUrl, setProductImageUrl] = useState<string | undefined>(undefined);
  const [saveToCatalog, setSaveToCatalog] = useState(true);
  const [editingMacros, setEditingMacros] = useState(false);
  const [grams, setGrams] = useState<number>(100);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const scannerRef = useRef<any>(null);
  const isStoppingRef = useRef(false);
  const lastScannedRef = useRef<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    if (!instance || isStoppingRef.current) return;
    isStoppingRef.current = true;
    try {
      const state = typeof instance.getState === 'function' ? instance.getState() : 2;
      // Html5QrcodeScannerState.SCANNING === 2, PAUSED === 3
      if (state === 2 || state === 3) {
        await instance.stop();
      }
      if (typeof instance.clear === 'function') {
        await instance.clear();
      }
    } catch {
      // Ignore cleanup errors when modal unmounts
    } finally {
      scannerRef.current = null;
      isStoppingRef.current = false;
    }
  }, []);

  const handleLookupBarcode = useCallback(
    async (rawCode: string) => {
      const code = normalizeBarcode(rawCode);
      if (code.length < 6) {
        setLookupError('Wpisz poprawny kod kreskowy (min. 6 cyfr).');
        return;
      }

      setLookupError(null);
      setNotFoundBarcode(null);
      setManualCode(code);
      setCameraActive(false);
      void stopCamera();

      // 1. Instant offline lookup in user's local product catalog
      const localMatch = products.find((p) => p.barcode && normalizeBarcode(p.barcode) === code);
      if (localMatch) {
        setMatchedLocalProduct(localMatch);
        setDraftProduct({ ...localMatch });
        setProductImageUrl(undefined);
        setGrams(
          mode === 'add_to_fridge'
            ? localMatch.packGrams ?? localMatch.defaultUnitGrams ?? 100
            : localMatch.defaultUnitGrams ?? localMatch.packGrams ?? 100
        );
        setSaveToCatalog(false);
        setEditingMacros(false);
        return;
      }

      // 2. Online lookup in Open Food Facts (free, no API key)
      if (!isOnline) {
        setLookupError(
          `Brak internetu — kodu ${code} nie ma jeszcze w Twojej bazie offline. Połącz się z siecią lub dodaj produkt ręcznie.`
        );
        setNotFoundBarcode(code);
        return;
      }

      setIsLookingUp(true);
      try {
        const off = await lookupBarcodeOpenFoodFacts(code);
        if (!off) {
          setNotFoundBarcode(code);
          return;
        }
        const built = buildProductFromOff(off);
        setMatchedLocalProduct(null);
        setDraftProduct(built);
        setProductImageUrl(off.imageUrl);
        setGrams(
          mode === 'add_to_fridge'
            ? off.packGrams ?? off.servingGrams ?? 100
            : off.servingGrams ?? off.packGrams ?? 100
        );
        setSaveToCatalog(true);
        setEditingMacros(off.incompleteMacros);
      } catch (err) {
        setLookupError(
          err instanceof Error ? err.message : 'Nie udało się pobrać danych produktu.'
        );
      } finally {
        setIsLookingUp(false);
      }
    },
    [isOnline, mode, products, stopCamera]
  );

  // Start / stop live camera scanner
  useEffect(() => {
    if (!cameraActive || draftProduct) return;
    let cancelled = false;
    setCameraError(null);
    lastScannedRef.current = '';

    const start = async () => {
      try {
        const mod = await import('html5-qrcode');
        if (cancelled) return;
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = mod;

        const el = document.getElementById(SCANNER_ELEMENT_ID);
        if (!el) return;

        const scanner = new Html5Qrcode(SCANNER_ELEMENT_ID, {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128
          ],
          experimentalFeatures: {
            useBarCodeDetectorIfSupported: true
          },
          verbose: false
        });
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: { width: 260, height: 130 },
            aspectRatio: 1.5
          },
          (decodedText: string) => {
            const norm = normalizeBarcode(decodedText);
            if (norm.length >= 6 && norm !== lastScannedRef.current) {
              lastScannedRef.current = norm;
              void handleLookupBarcode(norm);
            }
          },
          () => {
            // Ignore per-frame decode misses
          }
        );
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : '';
        if (/permission|notallowed|denied/i.test(msg)) {
          setCameraError(
            'Brak dostępu do aparatu. Zezwól przeglądarce na kamerę albo wpisz kod ręcznie poniżej.'
          );
        } else {
          setCameraError(
            'Nie udało się uruchomić aparatu na tym urządzeniu. Możesz wpisać kod ręcznie lub zeskanować go ze zdjęcia.'
          );
        }
      }
    };

    void start();
    return () => {
      cancelled = true;
      void stopCamera();
    };
  }, [cameraActive, draftProduct, handleLookupBarcode, stopCamera]);

  const handleScanFromPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLookupError(null);
    await stopCamera();
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const tempId = 'fitplan-barcode-file-tmp';
      let hidden = document.getElementById(tempId);
      if (!hidden) {
        hidden = document.createElement('div');
        hidden.id = tempId;
        hidden.style.display = 'none';
        document.body.appendChild(hidden);
      }
      const reader = new Html5Qrcode(tempId, { verbose: false });
      const decoded = await reader.scanFile(file, false);
      reader.clear();
      await handleLookupBarcode(decoded);
    } catch {
      setLookupError('Nie udało się odczytać kodu kreskowego ze zdjęcia. Wpisz cyfry ręcznie poniżej.');
    }
  };

  const portionMacros = useMemo(() => {
    if (!draftProduct) return { kcal: 0, protein: 0, fat: 0, carbs: 0 };
    return calcProductMacros(draftProduct, Math.max(1, grams));
  }, [draftProduct, grams]);

  const handleConfirmLogMeal = () => {
    if (!draftProduct) return;
    const finalProduct: Product = {
      ...draftProduct,
      name: draftProduct.name.trim() || `Produkt ${draftProduct.barcode || ''}`.trim(),
      incompleteMacros:
        draftProduct.kcalPer100g <= 0 &&
        draftProduct.proteinPer100g <= 0 &&
        draftProduct.fatPer100g <= 0 &&
        draftProduct.carbsPer100g <= 0,
      updatedAt: Date.now()
    };

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const slotCfg = mealSlots.find((s) => s.id === slotId);
    const safeGrams = Math.max(1, Math.round(grams));

    const shouldPersistProduct = matchedLocalProduct
      ? editingMacros
      : saveToCatalog;

    if (shouldPersistProduct || matchedLocalProduct) {
      const entry: PlannedMealEntry = {
        id: makeId('entry'),
        date,
        slotId,
        time: slotCfg?.defaultTime || `${hh}:${mm}`,
        kind: 'product',
        productId: finalProduct.id,
        grams: safeGrams,
        servings: 1,
        eaten: true,
        updatedAt: Date.now()
      };
      onSaveMealAndOptionalProduct(entry, shouldPersistProduct ? finalProduct : undefined);
    } else {
      // User explicitly unchecked "Save to catalog" -> log as one-off quick entry
      const entry: PlannedMealEntry = {
        id: makeId('entry'),
        date,
        slotId,
        time: slotCfg?.defaultTime || `${hh}:${mm}`,
        kind: 'quick',
        customTitle: `${finalProduct.name} (${safeGrams} g)`,
        quickMacros: calcProductMacros(finalProduct, safeGrams),
        servings: 1,
        eaten: true,
        updatedAt: Date.now()
      };
      onSaveMealAndOptionalProduct(entry);
    }
    onClose();
  };

  const handleSaveCatalogOnly = () => {
    if (!draftProduct) return;
    onSaveProduct({
      ...draftProduct,
      name: draftProduct.name.trim() || `Produkt ${draftProduct.barcode || ''}`.trim(),
      updatedAt: Date.now()
    });
    onClose();
  };

  const handleConfirmAddToFridge = (scanNext: boolean) => {
    if (!draftProduct || !onAddProductToFridge) return;
    const finalProduct: Product = {
      ...draftProduct,
      name: draftProduct.name.trim() || `Produkt ${draftProduct.barcode || ''}`.trim(),
      updatedAt: Date.now()
    };
    const safeGrams = Math.max(10, Math.round(grams));
    const shouldPersist = !matchedLocalProduct || editingMacros;
    onAddProductToFridge(finalProduct, safeGrams, shouldPersist);
    if (scanNext) {
      handleResetScan();
    } else {
      onClose();
    }
  };

  const handleResetScan = () => {
    setDraftProduct(null);
    setMatchedLocalProduct(null);
    setProductImageUrl(undefined);
    setNotFoundBarcode(null);
    setLookupError(null);
    setManualCode('');
    setCameraActive(true);
  };

  const quickGramButtons = useMemo(() => {
    if (!draftProduct) return [] as Array<{ label: string; grams: number }>;
    const items: Array<{ label: string; grams: number }> = [
      { label: '50 g', grams: 50 },
      { label: '100 g', grams: 100 }
    ];
    if (
      draftProduct.defaultUnitGrams &&
      draftProduct.defaultUnitGrams !== 50 &&
      draftProduct.defaultUnitGrams !== 100 &&
      draftProduct.defaultUnitGrams !== draftProduct.packGrams
    ) {
      items.push({
        label: `Porcja (${draftProduct.defaultUnitGrams} g)`,
        grams: draftProduct.defaultUnitGrams
      });
    }
    if (
      draftProduct.packGrams &&
      draftProduct.packGrams !== 50 &&
      draftProduct.packGrams !== 100
    ) {
      items.push({
        label: `Opak. (${draftProduct.packGrams} g)`,
        grams: draftProduct.packGrams
      });
    }
    return items;
  }, [draftProduct]);

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center">
      <div className="bg-[#F6F4EE] w-full max-w-md max-h-[92vh] rounded-t-[28px] sm:rounded-[28px] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 pt-4 pb-3 bg-[#124B38] text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <ScanBarcode className="w-5 h-5 text-[#A8E870]" />
            <div>
              <h2 className="text-[16px] font-extrabold leading-tight">
                {mode === 'add_to_fridge' ? 'Skanuj do lodówki' : 'Skaner kodu kreskowego'}
              </h2>
              <p className="text-[11px] text-white/75">
                {mode === 'add_to_fridge'
                  ? 'Zeskanuj produkty z zakupów prosto do swojej lodówki'
                  : 'Biedronka, Lidl i inne (Open Food Facts + Twoja baza offline)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void stopCamera();
              onClose();
            }}
            aria-label="Zamknij"
            className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
          {/* Hidden file input for photo barcode scan */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleScanFromPhoto}
          />

          {/* Live scanner & manual barcode entry */}
          {!draftProduct && (
            <>
              <div className="bg-white rounded-[22px] p-3.5 border border-[#EAE6DC] space-y-2.5">
                {cameraActive && !cameraError ? (
                  <div className="space-y-2">
                    <div className="relative rounded-2xl overflow-hidden bg-black min-h-[210px] flex items-center justify-center">
                      <div id={SCANNER_ELEMENT_ID} className="w-full" />
                    </div>
                    <p className="text-[11px] text-[#6E7771] text-center">
                      Skieruj aparat na kod kreskowy z opakowania (EAN-13 / EAN-8).
                    </p>
                  </div>
                ) : (
                  <div className="bg-[#FAF8F3] border border-[#E5E0D4] rounded-2xl p-3.5 text-center space-y-2">
                    <p className="text-xs text-[#4B5650] font-semibold leading-snug">
                      {cameraError || 'Aparat jest wstrzymany.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setCameraError(null);
                        setCameraActive(true);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#124B38] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      <Camera className="w-3.5 h-3.5" /> Włącz aparat ponownie
                    </button>
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 py-2 rounded-xl bg-[#F4F9F5] border border-[#D4E6D9] text-[#124B38] text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <ImagePlus className="w-3.5 h-3.5" /> Zeskanuj ze zdjęcia
                  </button>
                </div>
              </div>

              {/* Manual EAN input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleLookupBarcode(manualCode);
                }}
                className="bg-white rounded-[20px] p-3.5 border border-[#EAE6DC] space-y-2"
              >
                <label className="text-xs font-extrabold text-[#16231B] flex items-center gap-1.5">
                  <Keyboard className="w-3.5 h-3.5 text-[#175941]" /> Lub wpisz kod kreskowy ręcznie
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    placeholder="np. 5900783006051"
                    className="flex-1 min-w-0 bg-[#FAF9F5] border border-[#E2DDD1] rounded-xl px-3 py-2 text-sm font-bold text-[#16231B] focus:outline-none focus:border-[#175941]"
                  />
                  <button
                    type="submit"
                    disabled={isLookingUp || normalizeBarcode(manualCode).length < 6}
                    className="shrink-0 px-4 py-2 rounded-xl bg-[#124B38] text-white text-xs font-extrabold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isLookingUp ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <Search className="w-3.5 h-3.5" /> Szukaj
                      </>
                    )}
                  </button>
                </div>
              </form>
            </>
          )}

          {isLookingUp && (
            <div className="bg-white rounded-2xl p-5 border border-[#EAE6DC] flex flex-col items-center gap-2 text-center">
              <Loader2 className="w-6 h-6 text-[#124B38] animate-spin" />
              <div className="text-xs font-extrabold text-[#16231B]">
                Szukam kodu {manualCode} w bazie Open Food Facts...
              </div>
            </div>
          )}

          {lookupError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl px-3.5 py-2.5 text-xs font-semibold">
              {lookupError}
            </div>
          )}

          {/* Not found fallback */}
          {notFoundBarcode && !isLookingUp && !draftProduct && (
            <div className="bg-amber-50 border border-amber-200 rounded-[22px] p-4 space-y-3">
              <div className="text-xs text-amber-950 leading-snug">
                <strong>Nie znaleziono kodu {notFoundBarcode}</strong> w bazie Open Food Facts.
                Możesz błyskawicznie odczytać etykietę aparatem (AI) albo wpisać makro ręcznie:
              </div>
              <div className="grid grid-cols-1 gap-2">
                {onFallbackToAiLabel && (
                  <button
                    type="button"
                    onClick={() => {
                      void stopCamera();
                      onClose();
                      onFallbackToAiLabel();
                    }}
                    className="w-full py-2.5 rounded-xl bg-[#124B38] text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
                  >
                    <ScanLine className="w-4 h-4 text-[#A8E870]" /> Zrób zdjęcie etykiety (AI)
                  </button>
                )}
                {onFallbackToManualProduct && (
                  <button
                    type="button"
                    onClick={() => {
                      void stopCamera();
                      onClose();
                      onFallbackToManualProduct(notFoundBarcode);
                    }}
                    className="w-full py-2.5 rounded-xl bg-white border border-amber-300 text-amber-950 text-xs font-extrabold flex items-center justify-center gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Dodaj produkt ręcznie z kodem {notFoundBarcode}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Found product card */}
          {draftProduct && (
            <div className="bg-white rounded-[22px] p-4 border-2 border-[#175941]/25 shadow-sm space-y-3.5">
              <div className="flex items-start gap-3">
                {productImageUrl && (
                  <img
                    src={productImageUrl}
                    alt={draftProduct.name}
                    className="w-14 h-14 rounded-xl object-contain bg-[#FAF9F5] border border-[#EAE6DC] shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    {matchedLocalProduct ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#E5F4D8] text-[#1A5632] text-[10px] font-extrabold inline-flex items-center gap-1">
                        <Database className="w-3 h-3" /> Z Twojej bazy (offline)
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-[#E5F4D8] text-[#1A5632] text-[10px] font-extrabold">
                        Open Food Facts · EAN {draftProduct.barcode}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={draftProduct.name}
                    onChange={(e) =>
                      setDraftProduct((prev) => (prev ? { ...prev, name: e.target.value } : prev))
                    }
                    className="w-full text-[14.5px] font-extrabold text-[#16231B] bg-[#FAF9F5] border border-[#E6E1D5] rounded-xl px-2.5 py-1.5 focus:outline-none focus:border-[#175941]"
                  />
                </div>
              </div>

              {/* Per 100g summary + toggle edit */}
              <div className="bg-[#FAF9F5] border border-[#EAE6DC] rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#5C6660]">
                    Wartości na 100 g:
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingMacros((v) => !v)}
                    className="text-[11px] font-extrabold text-[#124B38] inline-flex items-center gap-1"
                  >
                    <Pencil className="w-3 h-3" /> {editingMacros ? 'Gotowe' : 'Popraw etykietę'}
                  </button>
                </div>

                {!editingMacros ? (
                  <div className="text-xs font-extrabold text-[#16231B]">
                    {Math.round(draftProduct.kcalPer100g)} kcal · B{' '}
                    {formatPlNumber(draftProduct.proteinPer100g, 1)} g · T{' '}
                    {formatPlNumber(draftProduct.fatPer100g, 1)} g · W{' '}
                    {formatPlNumber(draftProduct.carbsPer100g, 1)} g
                  </div>
                ) : (
                  <div className="space-y-2 pt-1">
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { key: 'kcalPer100g', label: 'kcal' },
                          { key: 'proteinPer100g', label: 'B (g)' },
                          { key: 'fatPer100g', label: 'T (g)' },
                          { key: 'carbsPer100g', label: 'W (g)' }
                        ] as const
                      ).map(({ key, label }) => (
                        <label key={key} className="text-[10px] font-bold text-[#5C6660]">
                          {label}
                          <input
                            type="number"
                            min={0}
                            step="0.1"
                            value={draftProduct[key]}
                            onChange={(e) => {
                              const val = Math.max(0, round2(Number(e.target.value) || 0));
                              setDraftProduct((prev) =>
                                prev ? { ...prev, [key]: val } : prev
                              );
                            }}
                            className="mt-0.5 w-full text-xs font-bold text-[#16231B] bg-white border border-[#DCD6C8] rounded-lg px-1.5 py-1"
                          />
                        </label>
                      ))}
                    </div>
                    <label className="block text-[10px] font-bold text-[#5C6660]">
                      Dział zakupów
                      <select
                        value={draftProduct.category}
                        onChange={(e) =>
                          setDraftProduct((prev) =>
                            prev ? { ...prev, category: e.target.value as ShopCategory } : prev
                          )
                        }
                        className="mt-0.5 w-full text-xs font-semibold text-[#16231B] bg-white border border-[#DCD6C8] rounded-lg px-2 py-1.5"
                      >
                        {Object.entries(SHOP_CATEGORY_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}
              </div>

              {mode === 'log_meal' && (
                <>
                  {/* Slot picker */}
                  <div className="flex flex-wrap gap-1.5">
                    {enabledSlots.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setSlotId(slot.id)}
                        className={`px-2.5 py-1 rounded-xl text-[11.5px] font-bold transition ${
                          slotId === slot.id
                            ? 'bg-[#124B38] text-white'
                            : 'bg-[#F2EFE8] text-[#39453E]'
                        }`}
                      >
                        {slot.name}
                      </button>
                    ))}
                  </div>

                  {/* Portion grams selector */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-extrabold text-[#16231B]">
                        Ile zjadłeś (g)?
                      </label>
                      <div className="flex items-center gap-1.5">
                        <NumericInput
                          min={1}
                          value={grams}
                          onChange={(next) => setGrams(next)}
                          aria-label="Ile zjadłeś w gramach"
                          className="w-20 text-right text-sm font-extrabold text-[#16231B] bg-[#FAF9F5] border border-[#DCD6C8] rounded-xl px-2.5 py-1.5"
                        />
                        <span className="text-xs font-bold text-[#5C6660]">g</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {quickGramButtons.map((btn) => (
                        <button
                          key={btn.label}
                          type="button"
                          onClick={() => setGrams(btn.grams)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                            grams === btn.grams
                              ? 'bg-[#124B38] text-white'
                              : 'bg-[#F2EFE8] text-[#3B463F]'
                          }`}
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Calculated portion totals */}
                  <div className="grid grid-cols-4 gap-1.5 bg-[#124B38] text-white rounded-2xl p-2.5 text-center">
                    <div>
                      <div className="text-[16px] font-extrabold text-[#A8E870]">
                        {Math.round(portionMacros.kcal)}
                      </div>
                      <div className="text-[10px] text-white/75 font-semibold">kcal</div>
                    </div>
                    <div>
                      <div className="text-[14px] font-extrabold">
                        {formatPlNumber(portionMacros.protein, 0)} g
                      </div>
                      <div className="text-[10px] text-[#A8E870] font-semibold">Białko</div>
                    </div>
                    <div>
                      <div className="text-[14px] font-extrabold">
                        {formatPlNumber(portionMacros.fat, 0)} g
                      </div>
                      <div className="text-[10px] text-[#F3A867] font-semibold">Tłuszcz</div>
                    </div>
                    <div>
                      <div className="text-[14px] font-extrabold">
                        {formatPlNumber(portionMacros.carbs, 0)} g
                      </div>
                      <div className="text-[10px] text-[#B395F6] font-semibold">Węgle</div>
                    </div>
                  </div>

                  {/* Save to local DB checkbox */}
                  {!matchedLocalProduct && (
                    <label className="flex items-center justify-between gap-2 cursor-pointer select-none px-1">
                      <span className="text-[11.5px] font-bold text-[#2D3B32]">
                        Zapisz produkt w mojej bazie (na przyszłość offline)
                      </span>
                      <input
                        type="checkbox"
                        checked={saveToCatalog}
                        onChange={(e) => setSaveToCatalog(e.target.checked)}
                        className="w-4 h-4 accent-[#124B38]"
                      />
                    </label>
                  )}

                  {/* Action CTAs */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={handleConfirmLogMeal}
                      className="w-full py-3 rounded-2xl bg-[#A8E870] text-[#103829] text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition"
                    >
                      <Check className="w-4 h-4 stroke-[2.8]" />
                      Dodaj jako zjedzone ({Math.round(portionMacros.kcal)} kcal)
                    </button>
                    {!matchedLocalProduct && (
                      <button
                        type="button"
                        onClick={handleSaveCatalogOnly}
                        className="w-full py-2.5 rounded-2xl bg-[#F2EFE8] text-[#16231B] text-xs font-extrabold active:scale-[0.98] transition"
                      >
                        Tylko zapisz produkt do bazy
                      </button>
                    )}
                  </div>
                </>
              )}

              {mode === 'add_product_only' && (
                <button
                  type="button"
                  onClick={handleSaveCatalogOnly}
                  className="w-full py-3 rounded-2xl bg-[#A8E870] text-[#103829] text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition"
                >
                  <Check className="w-4 h-4 stroke-[2.8]" />
                  Zapisz produkt do bazy
                </button>
              )}

              {mode === 'add_to_fridge' && (
                <div className="space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-extrabold text-[#16231B]">
                        Ile wkładasz do lodówki (g)?
                      </label>
                      <div className="flex items-center gap-1.5">
                        <NumericInput
                          min={10}
                          value={grams}
                          onChange={(next) => setGrams(next)}
                          aria-label="Ile wkładasz do lodówki w gramach"
                          className="w-20 text-right text-sm font-extrabold text-[#16231B] bg-[#FAF9F5] border border-[#DCD6C8] rounded-xl px-2.5 py-1.5"
                        />
                        <span className="text-xs font-bold text-[#5C6660]">g</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        ...(draftProduct.packGrams
                          ? [
                              {
                                label: `1 opak. (${draftProduct.packGrams} g)`,
                                grams: draftProduct.packGrams
                              },
                              {
                                label: `2 opak. (${draftProduct.packGrams * 2} g)`,
                                grams: draftProduct.packGrams * 2
                              }
                            ]
                          : []),
                        { label: '100 g', grams: 100 },
                        { label: '250 g', grams: 250 },
                        { label: '500 g', grams: 500 }
                      ]
                        .filter(
                          (item, idx, arr) =>
                            arr.findIndex((x) => x.grams === item.grams) === idx
                        )
                        .map((btn) => (
                          <button
                            key={btn.label}
                            type="button"
                            onClick={() => setGrams(btn.grams)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                              grams === btn.grams
                                ? 'bg-[#124B38] text-white'
                                : 'bg-[#F2EFE8] text-[#3B463F]'
                            }`}
                          >
                            {btn.label}
                          </button>
                        ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => handleConfirmAddToFridge(false)}
                      className="w-full py-3 rounded-2xl bg-[#A8E870] text-[#103829] text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition"
                    >
                      <Check className="w-4 h-4 stroke-[2.8]" />
                      Dodaj do lodówki ({Math.max(10, Math.round(grams))} g)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmAddToFridge(true)}
                      className="w-full py-2.5 rounded-2xl bg-[#124B38] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                    >
                      <ScanBarcode className="w-3.5 h-3.5 text-[#A8E870]" />
                      Dodaj i skanuj kolejny produkt
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleResetScan}
                className="w-full py-2 text-xs font-bold text-[#5C6660] hover:text-[#124B38]"
              >
                ← Skanuj inny kod
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
