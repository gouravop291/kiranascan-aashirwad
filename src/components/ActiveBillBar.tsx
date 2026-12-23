import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Minus,
  PauseCircle,
  PlayCircle,
  Plus,
  Scale,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR, roundCurrency } from '../utils/format';
import { getTranslations } from '../utils/i18n';

interface ActiveBillBarProps {
  onOpenCheckout: () => void;
  onOpenLooseItem: () => void;
}

export const ActiveBillBar: React.FC<ActiveBillBarProps> = ({
  onOpenCheckout,
  onOpenLooseItem,
}) => {
  const {
    cart,
    heldBills,
    settings,
    updateCartItemQty,
    removeCartItem,
    clearCart,
    holdCurrentCart,
    restoreHeldBill,
    deleteHeldBill,
  } = useStore();
  const [expanded, setExpanded] = useState(false);
  const t = getTranslations(settings.language);

  const itemCount = useMemo(
    () => cart.reduce((sum, item) => sum + (item.isLoose ? 1 : item.qty), 0),
    [cart]
  );

  const total = useMemo(
    () =>
      roundCurrency(
        cart.reduce((sum, item) => sum + (item.isLoose ? item.price : item.price * item.qty), 0)
      ),
    [cart]
  );

  return (
    <div className="fixed bottom-[60px] left-0 right-0 z-30 px-2 pb-2 pointer-events-none no-print">
      <div className="max-w-lg mx-auto pointer-events-auto">
        {heldBills.length > 0 && !expanded && (
          <div className="mb-1.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {heldBills.map((hold) => {
              const holdTotal = roundCurrency(
                hold.items.reduce(
                  (sum, item) => sum + (item.isLoose ? item.price : item.price * item.qty),
                  0
                )
              );
              return (
                <button
                  key={hold.id}
                  type="button"
                  onClick={() => restoreHeldBill(hold.id)}
                  className="shrink-0 min-h-[36px] px-3 rounded-full bg-amber-100 border border-amber-300 text-amber-950 text-xs font-bold flex items-center gap-1.5 shadow-xs"
                >
                  <PlayCircle className="w-3.5 h-3.5 text-amber-700" />
                  <span>{hold.label}</span>
                  <span className="tabular-nums">({formatINR(holdTotal)})</span>
                </button>
              );
            })}
          </div>
        )}

        {expanded && (
          <div className="mb-2 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
            <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                Active Bill ({itemCount} item{itemCount === 1 ? '' : 's'})
              </span>
              <div className="flex items-center gap-2">
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={clearCart}
                    className="text-xs font-semibold text-rose-600 hover:text-rose-700"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  className="p-1 text-slate-500"
                  aria-label="Collapse cart"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
              {cart.length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-500">
                  Scan a barcode or tap "+ Loose" to start billing.
                </p>
              ) : (
                cart.map((item, idx) => (
                  <div
                    key={`${item.barcode || item.name}-${idx}`}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 truncate">{item.name}</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {item.isLoose && item.weightLabel
                          ? `${item.weightLabel} • ${formatINR(item.price)}`
                          : `${formatINR(item.price)} each`}
                      </p>
                    </div>

                    {item.isLoose ? (
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 tabular-nums">
                          {formatINR(item.price)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeCartItem(idx)}
                          className="min-h-[36px] min-w-[36px] rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateCartItemQty(idx, -1)}
                          className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-100 text-slate-800 flex items-center justify-center"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-7 text-center text-sm font-bold tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartItemQty(idx, 1)}
                          className="min-h-[36px] min-w-[36px] rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {heldBills.length > 0 && (
              <div className="px-3.5 py-2.5 bg-amber-50/70 border-t border-amber-200 space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wide text-amber-900">
                  Parked / Held Bills
                </p>
                {heldBills.map((hold) => {
                  const holdTotal = roundCurrency(
                    hold.items.reduce(
                      (sum, item) => sum + (item.isLoose ? item.price : item.price * item.qty),
                      0
                    )
                  );
                  return (
                    <div
                      key={hold.id}
                      className="flex items-center justify-between gap-2 bg-white border border-amber-200 rounded-xl px-2.5 py-1.5"
                    >
                      <button
                        type="button"
                        onClick={() => restoreHeldBill(hold.id)}
                        className="flex-1 text-left text-xs font-bold text-slate-900 flex items-center gap-1.5"
                      >
                        <PlayCircle className="w-4 h-4 text-emerald-600" />
                        <span>{hold.label}</span>
                        <span className="text-slate-500 font-normal">
                          ({hold.items.length} items • {formatINR(holdTotal)})
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteHeldBill(hold.id)}
                        className="p-1.5 text-rose-500"
                        aria-label="Delete held bill"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="bg-[#0F172A] text-white rounded-2xl shadow-xl border border-slate-700/80 px-2.5 py-2 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="min-h-[44px] flex-1 flex items-center gap-2 px-1.5 text-left min-w-0"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-base font-extrabold tabular-nums">
                  {formatINR(total)}
                </span>
                {expanded ? (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                )}
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                {itemCount} item{itemCount === 1 ? '' : 's'}
                {heldBills.length > 0 ? ` • ${heldBills.length} held` : ''}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenLooseItem}
            className="min-h-[44px] px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-emerald-300 flex items-center gap-1 shrink-0"
          >
            <Scale className="w-3.5 h-3.5" />
            <span>{t.scan.looseItem}</span>
          </button>

          {cart.length > 0 && (
            <button
              type="button"
              onClick={holdCurrentCart}
              className="min-h-[44px] px-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-xs font-bold text-amber-300 flex items-center gap-1 shrink-0"
              title="Hold / Park Current Bill"
            >
              <PauseCircle className="w-3.5 h-3.5" />
              <span>{t.scan.holdBill}</span>
            </button>
          )}

          <button
            type="button"
            disabled={cart.length === 0}
            onClick={onOpenCheckout}
            className="min-h-[44px] px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-xs sm:text-sm shrink-0 transition"
          >
            {t.scan.checkout}
          </button>
        </div>
      </div>
    </div>
  );
};
