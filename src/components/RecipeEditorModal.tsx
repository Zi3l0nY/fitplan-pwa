import React, { useMemo, useState } from 'react';
import { Camera, Plus, Trash2, X } from 'lucide-react';
import {
  MealSlotConfig,
  Product,
  Recipe,
  RecipeGroup,
  RecipeIngredient,
  SourceKind
} from '../types';
import {
  calcProductMacros,
  compressImageFile,
  formatPlNumber,
  makeId,
  RECIPE_GROUP_LABELS,
  round2
} from '../utils/nutrition';
import { FoodAvatar } from './FoodAvatar';
import { NumericInput } from './NumericInput';

interface RecipeEditorModalProps {
  initialRecipe?: Recipe | null;
  existingRecipes: Recipe[];
  products: Product[];
  productsMap: Map<string, Product>;
  mealSlots: MealSlotConfig[];
  onClose: () => void;
  onSave: (recipe: Recipe) => void;
  onDelete?: (recipeId: string) => void;
  onQuickCreateProduct: () => void;
}

export const RecipeEditorModal: React.FC<RecipeEditorModalProps> = ({
  initialRecipe,
  existingRecipes,
  products,
  productsMap,
  mealSlots,
  onClose,
  onSave,
  onDelete,
  onQuickCreateProduct
}) => {
  const suggestCode = (slotId: string) => {
    const prefix = mealSlots.find((s) => s.id === slotId)?.codePrefix || 'R';
    const nums = existingRecipes
      .filter((r) => r.code.toUpperCase().startsWith(prefix))
      .map((r) => parseInt(r.code.slice(prefix.length), 10))
      .filter((n) => !Number.isNaN(n));
    const next = (nums.length > 0 ? Math.max(...nums) : 0) + 1;
    return `${prefix}${String(next).padStart(2, '0')}`;
  };

  const [name, setName] = useState(initialRecipe?.name ?? '');
  const [mealTypes, setMealTypes] = useState<string[]>(
    initialRecipe?.mealTypes?.length ? initialRecipe.mealTypes : ['breakfast']
  );
  const [code, setCode] = useState(initialRecipe?.code ?? suggestCode('breakfast'));
  const [group, setGroup] = useState<RecipeGroup>(initialRecipe?.group ?? 'kanapki_tortille');
  const [prepMinutes, setPrepMinutes] = useState(String(initialRecipe?.prepMinutes ?? 10));
  const [defaultBatchDays, setDefaultBatchDays] = useState(
    initialRecipe?.defaultBatchDays ?? 1
  );
  const [sourceKind, setSourceKind] = useState<SourceKind>(
    initialRecipe?.sourceKind ?? 'homemade'
  );
  const [inPlanner, setInPlanner] = useState(initialRecipe?.inPlanner ?? true);
  const [image, setImage] = useState(initialRecipe?.image ?? '');
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>(
    initialRecipe?.ingredients ?? []
  );
  const [stepsText, setStepsText] = useState((initialRecipe?.steps ?? []).join('\n'));
  const [useManualMacros, setUseManualMacros] = useState(
    Boolean(initialRecipe?.manualMacros && (initialRecipe?.ingredients.length ?? 0) === 0)
  );
  const [manKcal, setManKcal] = useState(String(initialRecipe?.manualMacros?.kcal ?? ''));
  const [manP, setManP] = useState(String(initialRecipe?.manualMacros?.protein ?? ''));
  const [manF, setManF] = useState(String(initialRecipe?.manualMacros?.fat ?? ''));
  const [manC, setManC] = useState(String(initialRecipe?.manualMacros?.carbs ?? ''));

  // Ingredient picker state
  const [pickProductId, setPickProductId] = useState(products[0]?.id ?? '');
  const [pickGrams, setPickGrams] = useState('100');
  const [pickUnitLabel, setPickUnitLabel] = useState('');

  const liveMacros = useMemo(() => {
    if (useManualMacros) {
      return {
        kcal: Number(manKcal) || 0,
        protein: Number(manP) || 0,
        fat: Number(manF) || 0,
        carbs: Number(manC) || 0
      };
    }
    let kcal = 0;
    let protein = 0;
    let fat = 0;
    let carbs = 0;
    for (const ing of ingredients) {
      const p = productsMap.get(ing.productId);
      if (!p) continue;
      const m = calcProductMacros(p, ing.grams);
      kcal += m.kcal;
      protein += m.protein;
      fat += m.fat;
      carbs += m.carbs;
    }
    return {
      kcal: round2(kcal),
      protein: round2(protein),
      fat: round2(fat),
      carbs: round2(carbs)
    };
  }, [useManualMacros, manKcal, manP, manF, manC, ingredients, productsMap]);

  const toggleMealType = (slotId: string) => {
    setMealTypes((prev) => {
      const exists = prev.includes(slotId);
      const next = exists ? prev.filter((x) => x !== slotId) : [...prev, slotId];
      if (!initialRecipe && next.length === 1 && !exists) {
        setCode(suggestCode(next[0]));
      }
      return next.length > 0 ? next : prev;
    });
  };

  const handleAddIngredient = () => {
    const g = Number(pickGrams);
    if (!pickProductId || g <= 0) return;
    setIngredients((prev) => [
      ...prev,
      {
        productId: pickProductId,
        grams: g,
        unitLabel: pickUnitLabel.trim() || undefined
      }
    ]);
    setPickUnitLabel('');
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 280);
      setImage(dataUrl);
    } catch {
      // ignore
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const steps = stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    onSave({
      id: initialRecipe?.id ?? makeId('r'),
      code: code.trim() || 'R01',
      name: name.trim(),
      mealTypes,
      group,
      prepMinutes: Math.max(1, Number(prepMinutes) || 10),
      reheatMinutes: 4,
      defaultBatchDays,
      sourceKind,
      inPlanner,
      image: image.trim() || undefined,
      ingredients: useManualMacros ? [] : ingredients,
      manualMacros: useManualMacros
        ? {
            kcal: Number(manKcal) || 0,
            protein: Number(manP) || 0,
            fat: Number(manF) || 0,
            carbs: Number(manC) || 0
          }
        : undefined,
      incompleteMacros: liveMacros.kcal <= 0,
      steps
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-[#F6F4EE] w-full max-w-md max-h-[92vh] rounded-t-[28px] sm:rounded-[28px] overflow-hidden flex flex-col shadow-2xl border border-[#E5E0D4]"
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-3 bg-white border-b border-[#EAE6DC]">
          <h2 className="text-base font-extrabold text-[#16231B]">
            {initialRecipe ? `Edytuj przepis (${initialRecipe.code})` : 'Nowy przepis'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F2EFE8] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto">
          {/* Photo & Basic info */}
          <div className="bg-white rounded-2xl p-3.5 border border-[#EAE6DC] space-y-3">
            <div className="flex items-center gap-3">
              <div className="relative">
                <FoodAvatar src={image} alt={name || 'Przepis'} group={group} sizeClass="w-16 h-16" />
                <label className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#124B38] text-white flex items-center justify-center cursor-pointer shadow">
                  <Camera className="w-3.5 h-3.5" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="flex-1 space-y-2">
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nazwa przepisu *"
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-bold"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="Kod np. S06"
                    className="bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-1.5 text-xs font-bold"
                  />
                  <div className="flex items-center gap-1 bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-2.5 py-1.5">
                    <input
                      type="number"
                      min={1}
                      value={prepMinutes}
                      onChange={(e) => setPrepMinutes(e.target.value)}
                      className="w-full text-xs font-bold bg-transparent focus:outline-none"
                    />
                    <span className="text-[11px] text-[#6B746E]">min</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Meal types */}
            <div>
              <label className="block text-[11px] font-bold text-[#6B746E] mb-1.5">
                Pasuje na posiłki
              </label>
              <div className="flex flex-wrap gap-1.5">
                {mealSlots.map((s) => {
                  const active = mealTypes.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleMealType(s.id)}
                      className={`px-2.5 py-1 rounded-full text-xs font-bold transition ${
                        active
                          ? 'bg-[#124B38] text-white'
                          : 'bg-[#F2EFE8] text-[#49534D]'
                      }`}
                    >
                      {s.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Grupa dań</label>
                <select
                  value={group}
                  onChange={(e) => setGroup(e.target.value as RecipeGroup)}
                  className="fit-select w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-2.5 py-2 text-xs font-semibold"
                >
                  {Object.entries(RECIPE_GROUP_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Źródło</label>
                <select
                  value={sourceKind}
                  onChange={(e) => setSourceKind(e.target.value as SourceKind)}
                  className="fit-select w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="homemade">Domowe</option>
                  <option value="ready">Gotowiec / Szybkie</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-xs font-semibold text-[#2C3630]">
                <input
                  type="checkbox"
                  checked={inPlanner}
                  onChange={(e) => setInPlanner(e.target.checked)}
                  className="accent-[#124B38]"
                />
                Dostępny w automatycznym planerze
              </label>

              <div className="flex items-center gap-1 text-xs">
                <span className="text-[#6B746E] font-medium">Domyślnie na:</span>
                <select
                  value={defaultBatchDays}
                  onChange={(e) => setDefaultBatchDays(Number(e.target.value))}
                  className="bg-[#F6F4EE] border border-[#DDD8CC] rounded-lg px-2 py-0.5 text-xs font-bold"
                >
                  <option value={1}>1 dzień</option>
                  <option value={2}>2 dni</option>
                  <option value={3}>3 dni</option>
                  <option value={4}>4 dni</option>
                </select>
              </div>
            </div>
          </div>

          {/* Live Macros Banner */}
          <div className="bg-[#124B38] text-white rounded-2xl p-3 flex items-center justify-between text-xs">
            <span className="font-bold">Wyliczone na 1 porcję:</span>
            <span className="font-extrabold text-[#A8E870]">
              {formatPlNumber(liveMacros.kcal)} kcal · B {formatPlNumber(liveMacros.protein, 1)}g · T{' '}
              {formatPlNumber(liveMacros.fat, 1)}g · W {formatPlNumber(liveMacros.carbs, 1)}g
            </span>
          </div>

          {/* Ingredients vs Manual Macros */}
          <div className="bg-white rounded-2xl p-3.5 border border-[#EAE6DC] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#16231B]">Składniki i makro</span>
              <button
                type="button"
                onClick={() => setUseManualMacros((v) => !v)}
                className="text-[11px] font-bold text-[#155E42] underline"
              >
                {useManualMacros ? 'Przelicz ze składników' : 'Wpisz samo makro ręcznie'}
              </button>
            </div>

            {useManualMacros ? (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Kcal</label>
                  <input
                    type="number"
                    value={manKcal}
                    onChange={(e) => setManKcal(e.target.value)}
                    className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Białko (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={manP}
                    onChange={(e) => setManP(e.target.value)}
                    className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Tłuszcze (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={manF}
                    onChange={(e) => setManF(e.target.value)}
                    className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Węgle (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={manC}
                    onChange={(e) => setManC(e.target.value)}
                    className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-bold"
                  />
                </div>
              </div>
            ) : (
              <>
                {ingredients.length > 0 && (
                  <ul className="divide-y divide-[#F2EFE8]">
                    {ingredients.map((ing, idx) => {
                      const p = productsMap.get(ing.productId);
                      return (
                        <li key={idx} className="py-1.5 flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#1D2721] truncate flex-1">
                            {p?.name ?? ing.productId}
                          </span>
                          <NumericInput
                            min={1}
                            value={ing.grams}
                            onChange={(val) => {
                              setIngredients((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, grams: val } : item))
                              );
                            }}
                            aria-label={`Gramatura ${p?.name ?? ing.productId}`}
                            className="w-16 bg-[#F6F4EE] border border-[#DDD8CC] rounded-lg px-2 py-1 text-right font-bold"
                          />
                          <span className="text-[#6B746E]">g</span>
                          <button
                            type="button"
                            onClick={() =>
                              setIngredients((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-rose-600 p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                <div className="bg-[#F6F4EE] rounded-xl p-2.5 space-y-2 border border-[#E5E1D6]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#4D5751]">Dodaj składnik</span>
                    <button
                      type="button"
                      onClick={onQuickCreateProduct}
                      className="text-[11px] font-bold text-[#155E42]"
                    >
                      + Nowy produkt w bazie
                    </button>
                  </div>
                  <select
                    value={pickProductId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setPickProductId(id);
                      const p = productsMap.get(id);
                      if (p?.defaultUnitGrams) {
                        setPickGrams(String(p.defaultUnitGrams));
                        setPickUnitLabel(p.defaultUnitName ? `1 ${p.defaultUnitName}` : '');
                      }
                    }}
                    className="fit-select w-full bg-white border border-[#DDD8CC] rounded-xl px-2.5 py-2 text-xs font-semibold"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.kcalPer100g} kcal/100g)
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      value={pickGrams}
                      onChange={(e) => setPickGrams(e.target.value)}
                      placeholder="Gramy"
                      className="w-24 bg-white border border-[#DDD8CC] rounded-xl px-2.5 py-1.5 text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={pickUnitLabel}
                      onChange={(e) => setPickUnitLabel(e.target.value)}
                      placeholder="Opis np. 2 szt."
                      className="flex-1 bg-white border border-[#DDD8CC] rounded-xl px-2.5 py-1.5 text-xs font-medium"
                    />
                    <button
                      type="button"
                      onClick={handleAddIngredient}
                      className="px-3 py-1.5 rounded-xl bg-[#124B38] text-white text-xs font-bold flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Dodaj
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Preparation steps */}
          <div className="bg-white rounded-2xl p-3.5 border border-[#EAE6DC]">
            <label className="block text-xs font-extrabold text-[#16231B] mb-1.5">
              Instrukcja przygotowania (każdy krok w nowej linii)
            </label>
            <textarea
              rows={3}
              value={stepsText}
              onChange={(e) => setStepsText(e.target.value)}
              placeholder="1. Pokrój składniki...&#10;2. Podsmaż na patelni..."
              className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl p-2.5 text-xs font-medium"
            />
          </div>
        </div>

        <div className="p-4 bg-white border-t border-[#EAE6DC] flex items-center gap-2">
          {initialRecipe && onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete(initialRecipe.id);
                onClose();
              }}
              className="px-3.5 py-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold flex items-center gap-1"
            >
              <Trash2 className="w-4 h-4" /> Usuń
            </button>
          )}
          <button
            type="submit"
            className="flex-1 py-2.5 rounded-xl bg-[#124B38] text-white text-xs font-bold"
          >
            Zapisz przepis
          </button>
        </div>
      </form>
    </div>
  );
};
