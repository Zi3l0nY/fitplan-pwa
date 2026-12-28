import React, { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { Product, ShopCategory, SourceKind } from '../types';
import { makeId, SHOP_CATEGORY_LABELS } from '../utils/nutrition';

interface ProductEditorModalProps {
  initialProduct?: Product | null;
  initialBarcode?: string;
  onClose: () => void;
  onSave: (product: Product) => void;
  onDelete?: (productId: string) => void;
}

export const ProductEditorModal: React.FC<ProductEditorModalProps> = ({
  initialProduct,
  initialBarcode,
  onClose,
  onSave,
  onDelete
}) => {
  const [name, setName] = useState(initialProduct?.name ?? '');
  const [brand, setBrand] = useState(initialProduct?.brand ?? '');
  const [barcode, setBarcode] = useState(initialProduct?.barcode ?? initialBarcode ?? '');
  const [category, setCategory] = useState<ShopCategory>(initialProduct?.category ?? 'dairy');
  const [sourceKind, setSourceKind] = useState<SourceKind>(initialProduct?.sourceKind ?? 'ready');
  const [kcal, setKcal] = useState(String(initialProduct?.kcalPer100g ?? ''));
  const [protein, setProtein] = useState(String(initialProduct?.proteinPer100g ?? ''));
  const [fat, setFat] = useState(String(initialProduct?.fatPer100g ?? ''));
  const [carbs, setCarbs] = useState(String(initialProduct?.carbsPer100g ?? ''));
  const [unitName, setUnitName] = useState(initialProduct?.defaultUnitName ?? 'porcja');
  const [unitGrams, setUnitGrams] = useState(String(initialProduct?.defaultUnitGrams ?? '100'));
  const [incompleteMacros, setIncompleteMacros] = useState(
    Boolean(initialProduct?.incompleteMacros)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const kcalVal = Number(kcal.replace(',', '.')) || 0;
    const pVal = Number(protein.replace(',', '.')) || 0;
    const fVal = Number(fat.replace(',', '.')) || 0;
    const cVal = Number(carbs.replace(',', '.')) || 0;

    onSave({
      id: initialProduct?.id ?? makeId('p'),
      name: name.trim(),
      brand: brand.trim() || undefined,
      barcode: barcode.replace(/\D/g, '').trim() || undefined,
      category,
      sourceKind,
      kcalPer100g: kcalVal,
      proteinPer100g: pVal,
      fatPer100g: fVal,
      carbsPer100g: cVal,
      defaultUnitName: unitName.trim() || undefined,
      defaultUnitGrams: Number(unitGrams) || undefined,
      incompleteMacros: incompleteMacros || kcalVal <= 0
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-[#F6F4EE] w-full max-w-md max-h-[90vh] rounded-t-[28px] sm:rounded-[28px] overflow-hidden flex flex-col shadow-2xl border border-[#E5E0D4]"
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-3 bg-white border-b border-[#EAE6DC]">
          <h2 className="text-base font-extrabold text-[#16231B]">
            {initialProduct ? 'Edytuj produkt' : 'Nowy produkt'}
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
          <div className="bg-white rounded-2xl p-3.5 border border-[#EAE6DC] space-y-2.5">
            <div>
              <label className="block text-xs font-bold text-[#2D3831] mb-1">Nazwa produktu *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="np. Skyr waniliowy Piątnica"
                className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-semibold"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Sklep / Marka</label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="np. Lidl / Biedronka"
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-medium"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Dział zakupów</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ShopCategory)}
                  className="fit-select w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-2.5 py-2 text-xs font-semibold"
                >
                  {Object.entries(SHOP_CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Typ</label>
                <select
                  value={sourceKind}
                  onChange={(e) => setSourceKind(e.target.value as SourceKind)}
                  className="fit-select w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  <option value="homemade">Składnik bazowy / Domowy</option>
                  <option value="ready">Gotowiec / Produkt sklepowy</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B746E] mb-1">
                  Kod kreskowy (opcj.)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="np. 5900..."
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-medium"
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-3.5 border border-[#EAE6DC] space-y-2.5">
            <div className="text-xs font-extrabold text-[#16231B]">Wartości odżywcze w 100 g</div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Kalorie (kcal)</label>
                <input
                  type="number"
                  step="0.1"
                  value={kcal}
                  onChange={(e) => setKcal(e.target.value)}
                  placeholder="np. 120"
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Białko (g)</label>
                <input
                  type="number"
                  step="0.1"
                  value={protein}
                  onChange={(e) => setProtein(e.target.value)}
                  placeholder="np. 18"
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Tłuszcze (g)</label>
                <input
                  type="number"
                  step="0.1"
                  value={fat}
                  onChange={(e) => setFat(e.target.value)}
                  placeholder="np. 2.5"
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B746E] mb-1">Węgle (g)</label>
                <input
                  type="number"
                  step="0.1"
                  value={carbs}
                  onChange={(e) => setCarbs(e.target.value)}
                  placeholder="np. 6"
                  className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-bold"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 pt-1 text-xs text-[#4A544E] font-medium">
              <input
                type="checkbox"
                checked={incompleteMacros}
                onChange={(e) => setIncompleteMacros(e.target.checked)}
                className="rounded border-[#C8C3B6] accent-[#124B38]"
              />
              Oznacz jako „Braki w makro” (do uzupełnienia później)
            </label>
          </div>

          <div className="bg-white rounded-2xl p-3.5 border border-[#EAE6DC] grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-[#6B746E] mb-1">
                Domowa jednostka
              </label>
              <input
                type="text"
                value={unitName}
                onChange={(e) => setUnitName(e.target.value)}
                placeholder="np. szt., kubeczek"
                className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-medium"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#6B746E] mb-1">
                Waga jednostki (g)
              </label>
              <input
                type="number"
                value={unitGrams}
                onChange={(e) => setUnitGrams(e.target.value)}
                placeholder="np. 150"
                className="w-full bg-[#F6F4EE] border border-[#DDD8CC] rounded-xl px-3 py-2 text-xs font-bold"
              />
            </div>
          </div>
        </div>

        <div className="p-4 bg-white border-t border-[#EAE6DC] flex items-center gap-2">
          {initialProduct && onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete(initialProduct.id);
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
            Zapisz produkt
          </button>
        </div>
      </form>
    </div>
  );
};
