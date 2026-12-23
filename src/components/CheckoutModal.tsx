import React, { useMemo, useState } from 'react';
import {
  Banknote,
  BookOpen,
  CheckCircle2,
  MessageCircle,
  Search,
  Smartphone,
  UserPlus,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Bill, PaymentMode } from '../types';
import { formatINR, roundCurrency } from '../utils/format';
import { buildBillWhatsAppUrl } from '../utils/whatsapp';

interface CheckoutModalProps {
  onClose: () => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({ onClose }) => {
  const { cart, customers, settings, addCustomer, completeCheckout, addToast } = useStore();
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('cash');
  const [cashReceived, setCashReceived] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [showNewCustomerForm, setShowNewCustomerForm] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [completedBill, setCompletedBill] = useState<Bill | null>(null);

  const total = useMemo(
    () =>
      roundCurrency(
        cart.reduce((sum, item) => sum + (item.isLoose ? item.price : item.price * item.qty), 0)
      ),
    [cart]
  );

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) => c.name.toLowerCase().includes(q) || (c.phone || '').includes(q)
    );
  }, [customerSearch, customers]);

  const parsedCash = Number(cashReceived) || 0;
  const changeToReturn = parsedCash > 0 ? roundCurrency(parsedCash - total) : 0;

  const handleCreateInlineCustomer = () => {
    if (!newCustomerName.trim()) {
      addToast('Enter customer name', 'error');
      return;
    }
    const created = addCustomer(newCustomerName.trim(), newCustomerPhone.trim());
    setSelectedCustomerId(created.id);
    setShowNewCustomerForm(false);
    setNewCustomerName('');
    setNewCustomerPhone('');
    addToast(`Customer "${created.name}" added`, 'success');
  };

  const handleConfirm = () => {
    if (cart.length === 0) return;
    if (paymentMode === 'udhaar' && !selectedCustomerId) {
      addToast('Select or add a customer for Udhaar', 'error');
      return;
    }

    const bill = completeCheckout({
      paymentMode,
      customerId: paymentMode === 'udhaar' ? selectedCustomerId : undefined,
      cashReceived: paymentMode === 'cash' && parsedCash > 0 ? parsedCash : undefined,
    });
    setCompletedBill(bill);
  };

  if (completedBill) {
    const customer = completedBill.customerId
      ? customers.find((c) => c.id === completedBill.customerId)
      : undefined;
    const whatsappUrl = buildBillWhatsAppUrl(completedBill, settings, customer);

    return (
      <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
        <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 space-y-4">
          <div className="text-center space-y-2">
            <div className="mx-auto w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">Bill Saved!</h2>
            <p className="text-2xl font-extrabold text-emerald-600 tabular-nums">
              {formatINR(completedBill.total)}
            </p>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Mode: {completedBill.paymentMode}
              {customer ? ` • ${customer.name}` : ''}
            </p>
            {completedBill.paymentMode === 'cash' &&
              completedBill.changeGiven !== undefined &&
              completedBill.changeGiven > 0 && (
                <div className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-sm font-bold tabular-nums">
                  Change Returned: {formatINR(completedBill.changeGiven)}
                </div>
              )}
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 max-h-44 overflow-y-auto divide-y divide-slate-200 text-sm">
            {completedBill.items.map((item, idx) => (
              <div key={`${item.name}-${idx}`} className="py-1.5 flex justify-between gap-2">
                <span className="text-slate-700 truncate">
                  {item.name}{' '}
                  <span className="text-slate-500 text-xs">
                    {item.isLoose && item.weightLabel ? `(${item.weightLabel})` : `×${item.qty}`}
                  </span>
                </span>
                <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                  {formatINR(item.isLoose ? item.price : item.price * item.qty)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-2.5">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-2 transition"
            >
              <MessageCircle className="w-5 h-5" />
              Share Bill on WhatsApp
            </a>
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[46px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold transition"
            >
              Done — Next Customer
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-4 py-3.5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Checkout Bill</h2>
            <p className="text-xs text-slate-500">
              {cart.length} line item{cart.length === 1 ? '' : 's'}
            </p>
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

        <div className="p-4 space-y-4">
          <div className="rounded-2xl bg-[#0F172A] text-white p-4 flex items-center justify-between">
            <span className="text-sm text-slate-300 font-medium">Grand Total</span>
            <span className="text-3xl font-extrabold text-emerald-400 tabular-nums">
              {formatINR(total)}
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
              Payment Mode
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'cash' as PaymentMode, label: 'Cash', icon: Banknote },
                { id: 'upi' as PaymentMode, label: 'UPI', icon: Smartphone },
                { id: 'udhaar' as PaymentMode, label: 'Udhaar', icon: BookOpen },
              ].map((m) => {
                const Icon = m.icon;
                const active = paymentMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMode(m.id)}
                    className={`min-h-[52px] rounded-xl border font-bold text-sm flex flex-col items-center justify-center gap-1 transition ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {paymentMode === 'cash' && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Cash Received (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  placeholder={String(Math.ceil(total))}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-slate-300 focus:border-emerald-500 focus:outline-none text-base font-bold tabular-nums"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[Math.ceil(total), 50, 100, 200, 500].map((val, i) => (
                  <button
                    key={`${val}-${i}`}
                    type="button"
                    onClick={() => setCashReceived(String(val))}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 tabular-nums hover:border-emerald-500"
                  >
                    {i === 0 ? `Exact (₹${val})` : `₹${val}`}
                  </button>
                ))}
              </div>

              {parsedCash > 0 && (
                <div
                  className={`rounded-xl px-3.5 py-2.5 flex items-center justify-between font-bold text-sm tabular-nums ${
                    changeToReturn >= 0
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-rose-100 text-rose-900'
                  }`}
                >
                  <span>{changeToReturn >= 0 ? 'Change to Return' : 'Short by'}</span>
                  <span className="text-base">{formatINR(Math.abs(changeToReturn))}</span>
                </div>
              )}
            </div>
          )}

          {paymentMode === 'upi' && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                Shop UPI ID
              </p>
              <p className="text-base font-bold text-slate-900">
                {settings.upiId.trim() || 'Not set yet (add in Settings)'}
              </p>
              <p className="text-xs text-emerald-700">
                Confirm UPI receipt of {formatINR(total)} on your phone before completing.
              </p>
            </div>
          )}

          {paymentMode === 'udhaar' && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Select Customer
                </span>
                <button
                  type="button"
                  onClick={() => setShowNewCustomerForm((v) => !v)}
                  className="text-xs font-bold text-emerald-700 flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {showNewCustomerForm ? 'Cancel' : '+ New Customer'}
                </button>
              </div>

              {showNewCustomerForm && (
                <div className="bg-white border border-emerald-200 rounded-xl p-3 space-y-2.5">
                  <input
                    type="text"
                    value={newCustomerName}
                    onChange={(e) => setNewCustomerName(e.target.value)}
                    placeholder="Customer Name (e.g. Ramesh Sharma)"
                    className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 text-sm"
                  />
                  <input
                    type="tel"
                    value={newCustomerPhone}
                    onChange={(e) => setNewCustomerPhone(e.target.value)}
                    placeholder="10-digit Phone (optional)"
                    className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleCreateInlineCustomer}
                    className="w-full min-h-[42px] rounded-lg bg-emerald-600 text-white text-sm font-bold"
                  >
                    Save & Select Customer
                  </button>
                </div>
              )}

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Search customer..."
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-white border border-slate-300 text-sm"
                />
              </div>

              <div className="max-h-40 overflow-y-auto space-y-1.5">
                {filteredCustomers.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-3">
                    No customers found. Tap "+ New Customer" above.
                  </p>
                ) : (
                  filteredCustomers.map((c) => {
                    const selected = selectedCustomerId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedCustomerId(c.id)}
                        className={`w-full min-h-[46px] px-3 py-2 rounded-xl border text-left flex items-center justify-between transition ${
                          selected
                            ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">{c.name}</p>
                          {c.phone && <p className="text-xs text-slate-500">{c.phone}</p>}
                        </div>
                        <span className="text-xs font-bold text-rose-600 tabular-nums shrink-0">
                          Due: {formatINR(c.balance)}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleConfirm}
            className="w-full min-h-[52px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-base shadow-md transition"
          >
            Confirm Bill • {formatINR(total)}
          </button>
        </div>
      </div>
    </div>
  );
};
