import React, { useMemo, useState } from 'react';
import { Plus, Scale, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR, roundCurrency } from '../utils/format';

interface LooseItemModalProps {
  onClose: () => void;
}

const PRESETS = [
  { name: 'Chini (Sugar)', rate: 46 },
  { name: 'Chawal (Rice)', rate: 60 },
  { name: 'Toor Dal', rate: 145 },
  { name: 'Chakki Atta', rate: 42 },
  { name: 'Loose Milk', rate: 64 },
  { name: 'Poha', rate: 56 },
];

export const LooseItemModal: React.FC<LooseItemModalProps> = ({ onClose }) => {
  const { addToCart, addToast } = useStore();
  const [name, setName] = useState('Chini (Sugar)');
  const [pricePerKg, setPricePerKg] = useState('46');
  const [mode, setMode] = useState<'weight' | 'rupees'>('weight');
  const [grams, setGrams] = useState('500');
  const [rupeeAmount, setRupeeAmount] = useState('20');

  const parsedRate = Math.max(0, Number(pricePerKg) || 0);

  const calculated = useMemo(() => {
    if (parsedRate <= 0) {
      return { price: 0, weightLabel: '0g' };
    }
    if (mode === 'weight') {
      const g = Math.max(0, Number(grams) || 0);
      const price = roundCurrency((parsedRate * g) / 1000);
      const weightLabel = g >= 1000 ? `${(g / 1000).toFixed(g % 1000 === 0 ? 0 : 2)} kg` : `${g}g`;
      return { price, weightLabel };
    }
    const rs = Math.max(0, Number(rupeeAmount) || 0);
    const calcGrams = Math.round((rs / parsedRate) * 1000);
    const weightLabel =
      calcGrams >= 1000
        ? `${(calcGrams / 1000).toFixed(2)} kg`
        : `${calcGrams}g`;
    return { price: roundCurrency(rs), weightLabel };
  }, [grams, mode, parsedRate, rupeeAmount]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || calculated.price <= 0) {
      addToast('Enter valid item name and rate', 'error');
      return;
    }

    addToCart({
      name: name.trim(),
      price: calculated.price,
      qty: 1,
      isLoose: true,
      weightLabel: calculated.weightLabel,
    });
    addToast(`Added ${name.trim()} (${calculated.weightLabel})`, 'success');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scale className="w-5 h-5 text-emerald-600" />
            <h2 className="text-lg font-bold text-slate-900">Loose-Item Calculator</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => {
                  setName(preset.name);
                  setPricePerKg(String(preset.rate));
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                  name === preset.name
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                }`}
              >
                {preset.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
                Item Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Sugar / Rice / Dal"
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 focus:border-emerald-500 focus:outline-none text-sm font-medium"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
                Price per kg / L (₹)
              </label>
              <input
                type="number"
                step="0.5"
                min="1"
                value={pricePerKg}
                onChange={(e) => setPricePerKg(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 focus:border-emerald-500 focus:outline-none text-sm font-semibold tabular-nums"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setMode('weight')}
              className={`min-h-[42px] rounded-lg text-sm font-semibold transition ${
                mode === 'weight' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              By Weight (g/kg)
            </button>
            <button
              type="button"
              onClick={() => setMode('rupees')}
              className={`min-h-[42px] rounded-lg text-sm font-semibold transition ${
                mode === 'rupees' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              By Rupees (₹)
            </button>
          </div>

          {mode === 'weight' ? (
            <div className="space-y-2.5">
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: '250g', value: '250' },
                  { label: '500g', value: '500' },
                  { label: '1 kg', value: '1000' },
                  { label: '2 kg', value: '2000' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setGrams(opt.value)}
                    className={`min-h-[44px] rounded-xl font-bold text-sm border transition ${
                      grams === opt.value
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-800 border-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Custom Weight (grams)
                </label>
                <input
                  type="number"
                  min="10"
                  step="10"
                  value={grams}
                  onChange={(e) => setGrams(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 focus:border-emerald-500 focus:outline-none text-sm tabular-nums"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="grid grid-cols-4 gap-2">
                {['10', '20', '50', '100'].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setRupeeAmount(amt)}
                    className={`min-h-[44px] rounded-xl font-bold text-sm border tabular-nums transition ${
                      rupeeAmount === amt
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-800 border-slate-300'
                    }`}
                  >
                    ₹{amt}
                  </button>
                ))}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Enter Rupee Amount (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={rupeeAmount}
                  onChange={(e) => setRupeeAmount(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 focus:border-emerald-500 focus:outline-none text-sm tabular-nums"
                />
              </div>
            </div>
          )}

          <div className="rounded-xl bg-slate-900 text-white p-3.5 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400">Auto-Calculated Weight</p>
              <p className="text-base font-bold text-emerald-400 tabular-nums">
                {calculated.weightLabel}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-400">Item Total</p>
              <p className="text-xl font-extrabold tabular-nums">
                {formatINR(calculated.price)}
              </p>
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-base flex items-center justify-center gap-2 transition"
          >
            <Plus className="w-5 h-5" />
            Add to Bill
          </button>
        </form>
      </div>
    </div>
  );
};
