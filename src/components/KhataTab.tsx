import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Edit3,
  IndianRupee,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Customer } from '../types';
import { formatDateTime, formatINR, roundCurrency } from '../utils/format';
import { getTranslations } from '../utils/i18n';
import { buildUdhaarReminderWhatsAppUrl } from '../utils/whatsapp';

type KhataFilter = 'all' | 'due' | 'highest';

export const KhataTab: React.FC = () => {
  const {
    customers,
    khataEntries,
    settings,
    totalPendingUdhaar,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    recordKhataPayment,
    addOldUdhaar,
    addToast,
  } = useStore();
  const t = getTranslations(settings.language);

  const [filter, setFilter] = useState<KhataFilter>('all');
  const [search, setSearch] = useState('');
  const [activeCustomerId, setActiveCustomerId] = useState<string | null>(null);

  // Add / Edit Customer modal
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custOpeningBal, setCustOpeningBal] = useState('');

  // Receive Payment sheet
  const [receiveTarget, setReceiveTarget] = useState<Customer | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'cash' | 'upi'>('cash');
  const [payNote, setPayNote] = useState('');

  // Add Old Udhaar sheet
  const [showOldUdhaarModal, setShowOldUdhaarModal] = useState(false);
  const [oldUdhaarAmount, setOldUdhaarAmount] = useState('');
  const [oldUdhaarNote, setOldUdhaarNote] = useState('');

  const customersWithDueCount = useMemo(
    () => customers.filter((c) => c.balance > 0).length,
    [customers]
  );

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = customers
      .filter((c) => (filter === 'due' ? c.balance > 0 : true))
      .filter(
        (c) =>
          !q || c.name.toLowerCase().includes(q) || (c.phone || '').toLowerCase().includes(q)
      );

    if (filter === 'highest') {
      return [...list].sort((a, b) => b.balance - a.balance);
    }
    return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
  }, [customers, filter, search]);

  const activeCustomer = activeCustomerId
    ? customers.find((c) => c.id === activeCustomerId) || null
    : null;

  const passbookRows = useMemo(() => {
    if (!activeCustomer) return [];
    const chronological = khataEntries
      .filter((e) => e.customerId === activeCustomer.id)
      .sort((a, b) => a.createdAt - b.createdAt);

    let running = 0;
    const withRunning = chronological.map((entry) => {
      running =
        entry.type === 'credit'
          ? roundCurrency(running + entry.amount)
          : roundCurrency(Math.max(0, running - entry.amount));
      return { ...entry, runningBalance: running };
    });

    return withRunning.reverse();
  }, [activeCustomer, khataEntries]);

  const openNewCustomer = () => {
    setEditingCustomer(null);
    setCustName('');
    setCustPhone('');
    setCustOpeningBal('');
    setShowCustomerModal(true);
  };

  const openEditCustomer = (c: Customer) => {
    setEditingCustomer(c);
    setCustName(c.name);
    setCustPhone(c.phone || '');
    setCustOpeningBal('');
    setShowCustomerModal(true);
  };

  const handleSaveCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim()) {
      addToast('Enter customer name', 'error');
      return;
    }
    if (editingCustomer) {
      updateCustomer(editingCustomer.id, { name: custName.trim(), phone: custPhone.trim() });
      addToast('Customer details updated', 'success');
    } else {
      addCustomer(custName.trim(), custPhone.trim(), Number(custOpeningBal) || 0);
      addToast('Customer added to Khata', 'success');
    }
    setShowCustomerModal(false);
  };

  const openReceiveSheet = (c: Customer) => {
    setReceiveTarget(c);
    setPayAmount(c.balance > 0 ? String(c.balance) : '');
    setPayMode('cash');
    setPayNote('');
  };

  const handleReceiveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiveTarget) return;
    const amt = Number(payAmount) || 0;
    if (amt <= 0) {
      addToast('Enter a valid payment amount', 'error');
      return;
    }
    recordKhataPayment(receiveTarget.id, amt, payMode, payNote);
    addToast(`Received ${formatINR(amt)} from ${receiveTarget.name}`, 'success');
    setReceiveTarget(null);
  };

  const handleOldUdhaarSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCustomer) return;
    const amt = Number(oldUdhaarAmount) || 0;
    if (amt <= 0) {
      addToast('Enter a valid Udhaar amount', 'error');
      return;
    }
    addOldUdhaar(activeCustomer.id, amt, oldUdhaarNote);
    addToast(`Added ${formatINR(amt)} Udhaar to ${activeCustomer.name}`, 'info');
    setOldUdhaarAmount('');
    setOldUdhaarNote('');
    setShowOldUdhaarModal(false);
  };

  const handleDeleteCustomer = (c: Customer) => {
    if (window.confirm(`Delete "${c.name}" and their Khata history?`)) {
      deleteCustomer(c.id);
      setActiveCustomerId(null);
      addToast(`Deleted ${c.name}`, 'info');
    }
  };

  // Passbook Detail View
  if (activeCustomer) {
    const remindUrl = buildUdhaarReminderWhatsAppUrl(activeCustomer, settings);
    return (
      <div className="space-y-3 pb-36">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setActiveCustomerId(null)}
            className="min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            All Customers
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openEditCustomer(activeCustomer)}
              className="min-h-[40px] px-3 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => handleDeleteCustomer(activeCustomer)}
              className="min-h-[40px] min-w-[40px] rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center"
              aria-label="Delete customer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0F172A] text-white p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold">{activeCustomer.name}</h2>
              {activeCustomer.phone && (
                <p className="text-xs text-slate-300 flex items-center gap-1 mt-0.5">
                  <Phone className="w-3.5 h-3.5" />
                  {activeCustomer.phone}
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Current Due</p>
              <p
                className={`text-2xl font-extrabold tabular-nums ${
                  activeCustomer.balance > 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {activeCustomer.balance > 0 ? formatINR(activeCustomer.balance) : t.khata.settled}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => openReceiveSheet(activeCustomer)}
              className="min-h-[44px] rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-1"
            >
              <IndianRupee className="w-3.5 h-3.5" />
              {t.khata.receiveMoney}
            </button>
            <button
              type="button"
              onClick={() => setShowOldUdhaarModal(true)}
              className="min-h-[44px] rounded-xl bg-slate-800 border border-slate-700 text-amber-300 font-bold text-xs flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Old Udhaar
            </button>
            <a
              href={remindUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] rounded-xl bg-emerald-600/25 border border-emerald-500/40 text-emerald-300 font-bold text-xs flex items-center justify-center gap-1"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              {t.khata.remind}
            </a>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Passbook Timeline ({passbookRows.length})
            </h3>
          </div>

          {passbookRows.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-500">No transactions yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {passbookRows.map((entry) => {
                const isCredit = entry.type === 'credit';
                return (
                  <div key={entry.id} className="px-4 py-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{entry.note}</p>
                      <p className="text-[11px] text-slate-500">{formatDateTime(entry.createdAt)}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`text-sm font-extrabold tabular-nums ${
                          isCredit ? 'text-rose-600' : 'text-emerald-600'
                        }`}
                      >
                        {isCredit ? '+' : '-'}
                        {formatINR(entry.amount)}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        Bal: {formatINR(entry.runningBalance)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Add Old Udhaar Modal */}
        {showOldUdhaarModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">
                  Add Old Udhaar — {activeCustomer.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowOldUdhaarModal(false)}
                  className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleOldUdhaarSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    autoFocus
                    value={oldUdhaarAmount}
                    onChange={(e) => setOldUdhaarAmount(e.target.value)}
                    placeholder="e.g. 250"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-base font-bold tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Note (optional)
                  </label>
                  <input
                    type="text"
                    value={oldUdhaarNote}
                    onChange={(e) => setOldUdhaarNote(e.target.value)}
                    placeholder="e.g. Last week ration / Diary balance"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold"
                >
                  Add to Udhaar
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Receive Payment Modal */}
        {receiveTarget && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Receive Payment</h3>
                  <p className="text-xs text-slate-500">
                    {receiveTarget.name} • Due: {formatINR(receiveTarget.balance)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReceiveTarget(null)}
                  className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleReceiveSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Amount Received (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    autoFocus
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-base font-bold tabular-nums"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPayMode('cash')}
                    className={`min-h-[44px] rounded-xl font-bold text-sm border ${
                      payMode === 'cash'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-700 border-slate-300'
                    }`}
                  >
                    Cash
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayMode('upi')}
                    className={`min-h-[44px] rounded-xl font-bold text-sm border ${
                      payMode === 'upi'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-700 border-slate-300'
                    }`}
                  >
                    UPI
                  </button>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Note (optional)
                  </label>
                  <input
                    type="text"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    placeholder="e.g. Partial payment"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                >
                  Confirm Payment
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Edit Customer Modal */}
        {showCustomerModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">Edit Customer</h3>
                <button
                  type="button"
                  onClick={() => setShowCustomerModal(false)}
                  className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSaveCustomer} className="space-y-3">
                <input
                  type="text"
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  placeholder="Customer Name"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm font-medium"
                  required
                />
                <input
                  type="tel"
                  value={custPhone}
                  onChange={(e) => setCustPhone(e.target.value)}
                  placeholder="10-digit Phone (optional)"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm"
                />
                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-xl bg-emerald-600 text-white font-bold"
                >
                  Save Changes
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-36">
      {/* Top Udhaar Summary Card */}
      <div className="rounded-2xl bg-[#0F172A] text-white p-4 flex items-center justify-between gap-3 shadow-sm">
        <div>
          <p className="text-xs text-slate-300 font-medium">{t.khata.totalPending}</p>
          <p className="text-2xl font-extrabold text-rose-400 tabular-nums mt-0.5">
            {formatINR(totalPendingUdhaar)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-400">{t.khata.customersWithDue}</p>
          <p className="text-xl font-extrabold text-white tabular-nums">{customersWithDueCount}</p>
        </div>
      </div>

      {/* Search + Add Customer */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.khata.searchPlaceholder}
            className="w-full min-h-[46px] pl-9 pr-3 rounded-xl bg-white border border-slate-300 focus:border-emerald-500 focus:outline-none text-sm"
          />
        </div>
        <button
          type="button"
          onClick={openNewCustomer}
          className="min-h-[46px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          <span>Add</span>
        </button>
      </div>

      {/* Filter Chips */}
      <div className="flex gap-2 overflow-x-auto pb-0.5">
        {(
          [
            { id: 'all', label: t.khata.all },
            { id: 'due', label: t.khata.dueOnly },
            { id: 'highest', label: t.khata.highestDue },
          ] as Array<{ id: KhataFilter; label: string }>
        ).map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setFilter(chip.id)}
            className={`min-h-[38px] px-3.5 rounded-full text-xs font-bold border shrink-0 transition ${
              filter === chip.id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Customer Rows */}
      <div className="space-y-2">
        {filteredCustomers.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
            <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-600">No customers in Khata yet.</p>
            <p className="text-xs text-slate-500">
              Add a customer here or select "Udhaar" during checkout.
            </p>
          </div>
        ) : (
          filteredCustomers.map((customer) => {
            const hasDue = customer.balance > 0;
            const remindUrl = buildUdhaarReminderWhatsAppUrl(customer, settings);
            return (
              <div
                key={customer.id}
                className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2.5 shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => setActiveCustomerId(customer.id)}
                  className="w-full text-left flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-900 truncate">{customer.name}</h3>
                    <p className="text-xs text-slate-500">
                      {customer.phone || 'No phone saved'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    {hasDue ? (
                      <p className="text-lg font-extrabold text-rose-600 tabular-nums">
                        {formatINR(customer.balance)}
                      </p>
                    ) : (
                      <span className="inline-block px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                        {t.khata.settled}
                      </span>
                    )}
                  </div>
                </button>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => openReceiveSheet(customer)}
                    className="min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <IndianRupee className="w-3.5 h-3.5" />
                    <span>{t.khata.receiveMoney}</span>
                  </button>
                  <a
                    href={remindUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{t.khata.remind}</span>
                  </a>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Customer Modal */}
      {showCustomerModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">New Khata Customer</h3>
              <button
                type="button"
                onClick={() => setShowCustomerModal(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveCustomer} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Customer Name
                </label>
                <input
                  type="text"
                  autoFocus
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  placeholder="e.g. Suresh Verma"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm font-medium"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  10-Digit Phone (optional, for WhatsApp reminders)
                </label>
                <input
                  type="tel"
                  value={custPhone}
                  onChange={(e) => setCustPhone(e.target.value)}
                  placeholder="98XXXXXXXX"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Opening Old Udhaar ₹ (optional)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={custOpeningBal}
                  onChange={(e) => setCustOpeningBal(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-emerald-600 text-white font-bold"
              >
                Save Customer
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Receive Payment Bottom Sheet */}
      {receiveTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Receive Payment</h3>
                <p className="text-xs text-slate-500">
                  {receiveTarget.name} • Due: {formatINR(receiveTarget.balance)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceiveTarget(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleReceiveSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Amount Received (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  autoFocus
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-base font-bold tabular-nums"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPayMode('cash')}
                  className={`min-h-[44px] rounded-xl font-bold text-sm border ${
                    payMode === 'cash'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-700 border-slate-300'
                  }`}
                >
                  Cash
                </button>
                <button
                  type="button"
                  onClick={() => setPayMode('upi')}
                  className={`min-h-[44px] rounded-xl font-bold text-sm border ${
                    payMode === 'upi'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-700 border-slate-300'
                  }`}
                >
                  UPI
                </button>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Note (optional)
                </label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="e.g. Cash received at counter"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
              >
                Confirm Payment
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
