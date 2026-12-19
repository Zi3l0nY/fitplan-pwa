import React, { useMemo, useState } from 'react';
import { Check, Copy, Plus, RotateCcw, ShoppingBag, Trash2 } from 'lucide-react';
import {
  CustomShoppingItem,
  PlannedMealEntry,
  Product,
  Recipe,
  ShopCategory
} from '../types';
import {
  addDaysISO,
  formatPlNumber,
  formatPolishLongDate,
  isRecipeBatchCookable,
  makeId,
  resolveRecipeBatchIngredients,
  round2,
  SHOP_CATEGORY_LABELS
} from '../utils/nutrition';

interface ShoppingViewProps {
  todayIso: string;
  entries: PlannedMealEntry[];
  recipesMap: Map<string, Recipe>;
  productsMap: Map<string, Product>;
  checkedKeys: Record<string, boolean>;
  customItems: CustomShoppingItem[];
  onToggleCheckedKey: (key: string) => void;
  onResetChecked: () => void;
  onAddCustomItem: (item: CustomShoppingItem) => void;
  onToggleCustomItem: (id: string) => void;
  onDeleteCustomItem: (id: string) => void;
}

interface AggregatedProductItem {
  key: string;
  product: Product;
  totalGrams: number;
  checked: boolean;
}

const CATEGORY_ORDER: ShopCategory[] = [
  'produce',
  'meat',
  'dairy',
  'grains',
  'fats_spices',
  'sweets_snacks',
  'other'
];

export const ShoppingView: React.FC<ShoppingViewProps> = ({
  todayIso,
  entries,
  recipesMap,
  productsMap,
  checkedKeys,
  customItems,
  onToggleCheckedKey,
  onResetChecked,
  onAddCustomItem,
  onToggleCustomItem,
  onDeleteCustomItem
}) => {
  const [rangePreset, setRangePreset] = useState<2 | 3 | 7>(3);
  const [startDate, setStartDate] = useState(todayIso);
  const [skipEaten, setSkipEaten] = useState(true);
  const [newItemName, setNewItemName] = useState('');
  const [newItemAmount, setNewItemAmount] = useState('');
  const [copied, setCopied] = useState(false);

  const endDate = useMemo(() => addDaysISO(startDate, rangePreset - 1), [startDate, rangePreset]);

  const aggregated = useMemo(() => {
    const sums = new Map<string, number>();

    for (const entry of entries) {
      if (entry.date < startDate || entry.date > endDate) continue;
      if (skipEaten && entry.eaten) continue;

      const mult = entry.servings > 0 ? entry.servings : 1;
      if (entry.kind === 'recipe' && entry.recipeId) {
        const recipe = recipesMap.get(entry.recipeId);
        if (!recipe) continue;
        const batchDays =
          isRecipeBatchCookable(recipe) && entry.batchTotalDays && entry.batchTotalDays > 1
            ? entry.batchTotalDays
            : 1;
        const snap = entry.snapToPacks !== false;
        const resolved = resolveRecipeBatchIngredients(recipe, productsMap, mult, batchDays, snap);
        for (const ing of resolved) {
          sums.set(ing.productId, (sums.get(ing.productId) ?? 0) + ing.perDayGrams);
        }
      } else if (entry.kind === 'product' && entry.productId) {
        sums.set(
          entry.productId,
          (sums.get(entry.productId) ?? 0) + (entry.grams ?? 100) * mult
        );
      }
    }

    const list: AggregatedProductItem[] = [];
    sums.forEach((grams, productId) => {
      const prod = productsMap.get(productId);
      if (!prod || grams <= 0) return;
      const key = `${productId}`;
      list.push({
        key,
        product: prod,
        totalGrams: round2(grams),
        checked: Boolean(checkedKeys[key])
      });
    });

    return list.sort((a, b) => a.product.name.localeCompare(b.product.name, 'pl'));
  }, [entries, startDate, endDate, skipEaten, recipesMap, productsMap, checkedKeys]);

  const totalCount = aggregated.length + customItems.length;
  const checkedCount =
    aggregated.filter((i) => i.checked).length + customItems.filter((i) => i.checked).length;

  const pluralizeUnit = (amount: number, unit: string): string => {
    const u = unit.trim().toLowerCase();
    if (u.endsWith('.')) return unit; // e.g. "szt."
    const forms: Record<string, [string, string, string, string]> = {
      // [1, 2-4, 5+, fraction]
      plaster: ['plaster', 'plastry', 'plastrów', 'plastra'],
      kubeczek: ['kubeczek', 'kubeczki', 'kubeczków', 'kubeczka'],
      kubek: ['kubek', 'kubki', 'kubków', 'kubka'],
      garść: ['garść', 'garście', 'garści', 'garści'],
      porcja: ['porcja', 'porcje', 'porcji', 'porcji'],
      kromka: ['kromka', 'kromki', 'kromek', 'kromki'],
      kulka: ['kulka', 'kulki', 'kulek', 'kulki'],
      kostka: ['kostka', 'kostki', 'kostek', 'kostki'],
      miarka: ['miarka', 'miarki', 'miarek', 'miarki'],
      woreczek: ['woreczek', 'woreczki', 'woreczków', 'woreczka'],
      szklanka: ['szklanka', 'szklanki', 'szklanek', 'szklanki'],
      opakowanie: ['opakowanie', 'opakowania', 'opakowań', 'opakowania'],
      placek: ['placek', 'placki', 'placków', 'placka'],
      puszka: ['puszka', 'puszki', 'puszek', 'puszki'],
      paczka: ['paczka', 'paczki', 'paczek', 'paczki'],
      tacka: ['tacka', 'tacki', 'tacek', 'tacki'],
      pęczek: ['pęczek', 'pęczki', 'pęczków', 'pęczka'],
      główka: ['główka', 'główki', 'główek', 'główki'],
      łyżka: ['łyżka', 'łyżki', 'łyżek', 'łyżki'],
      łyżeczka: ['łyżeczka', 'łyżeczki', 'łyżeczek', 'łyżeczki']
    };
    const entry = forms[u];
    if (!entry) return unit;
    if (!Number.isInteger(amount)) return entry[3];
    if (amount === 1) return entry[0];
    const mod10 = amount % 10;
    const mod100 = amount % 100;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return entry[1];
    return entry[2];
  };

  const formatWeight = (grams: number): string => {
    if (grams >= 1000) {
      const kg = Math.round((grams / 1000) * 10) / 10;
      return `${formatPlNumber(kg, 1)} kg`;
    }
    const rounded5 = grams >= 30 ? Math.round(grams / 5) * 5 : Math.round(grams);
    return `${formatPlNumber(rounded5, 0)} g`;
  };

  // Kitchen-only units that make no sense on a grocery shopping list
  const NON_GROCERY_UNITS = new Set([
    'porcja',
    'garść',
    'garstka',
    'łyżka',
    'łyżeczka',
    'miarka',
    'szklanka'
  ]);

  const formatQuantityHint = (prod: Product, grams: number): string => {
    const weightStr = formatWeight(grams);

    // 1. Store-packaged products: always recommend WHOLE packages to buy
    if (prod.packGrams && prod.packGrams > 0) {
      const rawPacks = grams / prod.packGrams;
      const floored = Math.floor(rawPacks);
      // If slightly over N whole packs (<= +15% for 1 pack, <= +12% for 2+), don't force an extra pack
      let wholePacks: number;
      if (floored === 0) {
        wholePacks = 1;
      } else if (floored === 1 && rawPacks <= 1.15) {
        wholePacks = 1;
      } else if (rawPacks <= floored * 1.12) {
        wholePacks = floored;
      } else {
        wholePacks = Math.ceil(rawPacks);
      }

      const label = prod.packName || `opak. ${prod.packGrams} g`;
      const packTotalGrams = wholePacks * prod.packGrams;
      const diff = Math.abs(packTotalGrams - grams);
      if (diff <= Math.max(15, prod.packGrams * 0.06)) {
        return `${wholePacks} × ${label}`;
      }
      return `${wholePacks} × ${label} (w przepisach ${weightStr})`;
    }

    // 2. Countable grocery items (eggs, rolls, tortillas, slices, bell peppers, cucumbers, etc.)
    const unitRaw = prod.defaultUnitName?.trim().toLowerCase() ?? '';
    const isCompoundFraction = unitRaw.includes('/') || unitRaw.startsWith('pół');
    if (
      unitRaw &&
      !isCompoundFraction &&
      !NON_GROCERY_UNITS.has(unitRaw) &&
      prod.defaultUnitGrams &&
      prod.defaultUnitGrams > 0
    ) {
      const rawUnits = grams / prod.defaultUnitGrams;
      // For large head vegetables (cabbage/lettuce), if < 0.45 head just show clean weight
      if (unitRaw === 'główka' && rawUnits < 0.45) {
        return `ok. ${weightStr}`;
      }
      const wholeUnits = Math.max(1, Math.ceil(rawUnits - 0.12));
      const unitText = `${wholeUnits} ${pluralizeUnit(wholeUnits, prod.defaultUnitName!)}`;
      // For deli/cheese slices, weight is the primary store measure
      if (unitRaw === 'plaster') {
        return `${weightStr} (ok. ${unitText})`;
      }
      return `${unitText} (ok. ${weightStr})`;
    }

    // 3. Weight-only products (potatoes, chicken breast, oats, oils, etc.)
    return weightStr;
  };

  const handleCopyList = async () => {
    const lines: string[] = [
      `🛒 Lista zakupów (${formatPolishLongDate(startDate)} – ${formatPolishLongDate(endDate)}):`
    ];

    for (const cat of CATEGORY_ORDER) {
      const catItems = aggregated.filter((i) => i.product.category === cat && !i.checked);
      const catCustom = customItems.filter((c) => c.category === cat && !c.checked);
      if (catItems.length === 0 && catCustom.length === 0) continue;

      lines.push(`\n[${SHOP_CATEGORY_LABELS[cat]}]`);
      catItems.forEach((i) =>
        lines.push(`- ${i.product.name}: ${formatQuantityHint(i.product, i.totalGrams)}`)
      );
      catCustom.forEach((c) =>
        lines.push(`- ${c.name}${c.amountText ? `: ${c.amountText}` : ''}`)
      );
    }

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleAddExtra = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    onAddCustomItem({
      id: makeId('shop'),
      name: newItemName.trim(),
      amountText: newItemAmount.trim() || undefined,
      category: 'other',
      checked: false
    });
    setNewItemName('');
    setNewItemAmount('');
  };

  return (
    <div className="px-4 pb-6 space-y-4">
      <div className="flex items-center justify-between pt-1">
        <h1 className="text-[28px] font-extrabold tracking-tight text-[#16231B] leading-none">
          Zakupy
        </h1>
        <div className="flex items-center gap-1.5">
          {checkedCount > 0 && (
            <button
              type="button"
              onClick={onResetChecked}
              title="Odznacz wszystkie kupione"
              className="px-3 py-2 rounded-full border border-[#CFCAC0] bg-white text-xs font-bold text-[#354039] flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Odznacz
            </button>
          )}
          <button
            type="button"
            onClick={handleCopyList}
            className="px-3.5 py-2 rounded-full bg-[#124B38] text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5 text-[#A8E870]" />
            {copied ? 'Skopiowano!' : 'Kopiuj listę'}
          </button>
        </div>
      </div>

      {/* Date range selector */}
      <div className="bg-white rounded-[22px] p-3.5 border border-[#EAE6DC] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {([2, 3, 7] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setRangePreset(d)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  rangePreset === d
                    ? 'bg-[#124B38] text-white'
                    : 'bg-[#F2EFE8] text-[#354039]'
                }`}
              >
                {d === 2 ? '2 dni' : d === 3 ? '3 dni' : '7 dni'}
              </button>
            ))}
          </div>

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-2.5 py-1.5 text-xs font-bold"
          />
        </div>

        <div className="flex items-center justify-between text-xs text-[#5E6862]">
          <span>
            Od <strong>{formatPolishLongDate(startDate)}</strong> ({rangePreset} dni)
          </span>
          <label className="flex items-center gap-1.5 font-semibold text-[#2A342E] cursor-pointer">
            <input
              type="checkbox"
              checked={skipEaten}
              onChange={(e) => setSkipEaten(e.target.checked)}
              className="accent-[#124B38]"
            />
            Pomiń zjedzone
          </label>
        </div>
      </div>

      {/* Progress banner */}
      <div className="bg-[#124B38] text-white rounded-2xl p-3.5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <ShoppingBag className="w-5 h-5 text-[#A8E870]" />
          <div>
            <div className="text-xs font-extrabold">
              Kupiono {checkedCount} z {totalCount} pozycji
            </div>
            <div className="text-[11px] text-white/75">
              Składniki zsumowane automatycznie z Twojego planu
            </div>
          </div>
        </div>
        <span className="text-sm font-extrabold text-[#A8E870]">
          {totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0}%
        </span>
      </div>

      {/* Quick custom item adder */}
      <form onSubmit={handleAddExtra} className="flex items-center gap-2">
        <input
          type="text"
          value={newItemName}
          onChange={(e) => setNewItemName(e.target.value)}
          placeholder="Dopisz własny produkt (np. kawa, przyprawy)..."
          className="flex-1 bg-white border border-[#E2DDD1] rounded-2xl px-3.5 py-2.5 text-xs font-semibold"
        />
        <input
          type="text"
          value={newItemAmount}
          onChange={(e) => setNewItemAmount(e.target.value)}
          placeholder="Ilość"
          className="w-20 bg-white border border-[#E2DDD1] rounded-2xl px-3 py-2.5 text-xs font-semibold"
        />
        <button
          type="submit"
          aria-label="Dodaj do zakupów"
          className="w-10 h-10 rounded-2xl bg-[#124B38] text-white flex items-center justify-center shrink-0"
        >
          <Plus className="w-4 h-4" />
        </button>
      </form>

      {/* Grouped Shopping List */}
      {totalCount === 0 ? (
        <div className="bg-white rounded-[22px] p-6 border border-[#EAE6DC] text-center text-xs text-[#6B746E]">
          Brak niezjedzonych posiłków w wybranym zakresie dni. Zaplanuj dania w zakładce{' '}
          <strong>Plan</strong> lub dopisz własne zakupy powyżej.
        </div>
      ) : (
        <div className="space-y-3">
          {CATEGORY_ORDER.map((cat) => {
            const catProducts = aggregated.filter((i) => i.product.category === cat);
            const catCustom = customItems.filter((c) => c.category === cat);
            if (catProducts.length === 0 && catCustom.length === 0) return null;

            return (
              <div
                key={cat}
                className="bg-white rounded-[22px] p-3.5 border border-[#EAE6DC] space-y-1.5"
              >
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#175941] px-1 pb-1">
                  {SHOP_CATEGORY_LABELS[cat]}
                </h2>
                <ul className="divide-y divide-[#F3F0E8]">
                  {catProducts.map((item) => (
                    <li key={item.key}>
                      <button
                        type="button"
                        onClick={() => onToggleCheckedKey(item.key)}
                        className="w-full py-2 px-1 flex items-center justify-between gap-3 text-left"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition ${
                              item.checked
                                ? 'bg-[#196A48] text-white'
                                : 'border-[1.8px] border-[#8A938D] bg-white'
                            }`}
                          >
                            {item.checked && <Check className="w-3.5 h-3.5 stroke-[2.8]" />}
                          </span>
                          <div className="min-w-0">
                            <div
                              className={`text-[13.5px] font-bold leading-snug break-words ${
                                item.checked
                                  ? 'line-through text-[#8D9690]'
                                  : 'text-[#18221C]'
                              }`}
                            >
                              {item.product.name}
                            </div>
                            <div className="text-[11.5px] text-[#6E7771]">
                              {formatQuantityHint(item.product, item.totalGrams)}
                            </div>
                          </div>
                        </div>
                      </button>
                    </li>
                  ))}

                  {catCustom.map((c) => (
                    <li key={c.id} className="py-2 px-1 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleCustomItem(c.id)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left"
                      >
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                            c.checked
                              ? 'bg-[#196A48] text-white'
                              : 'border-[1.8px] border-[#8A938D] bg-white'
                          }`}
                        >
                          {c.checked && <Check className="w-3.5 h-3.5 stroke-[2.8]" />}
                        </span>
                        <div className="min-w-0">
                          <div
                            className={`text-[13.5px] font-bold truncate ${
                              c.checked ? 'line-through text-[#8D9690]' : 'text-[#18221C]'
                            }`}
                          >
                            {c.name}
                          </div>
                          {c.amountText && (
                            <div className="text-[11.5px] text-[#6E7771]">{c.amountText}</div>
                          )}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCustomItem(c.id)}
                        className="p-1.5 text-[#8A938D] hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
