import React, { useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Download,
  FileText,
  MessageCircle,
  Printer,
  Receipt,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BackupPayload, Bill } from '../types';
import {
  formatDateDisplay,
  formatDateTime,
  formatINR,
  formatTime,
  getTodayDateKey,
  roundCurrency,
  toLocalDateKey,
} from '../utils/format';
import { getTranslations } from '../utils/i18n';
import { buildBillWhatsAppUrl, buildDailyReportWhatsAppUrl } from '../utils/whatsapp';

export const ReportsTab: React.FC = () => {
  const {
    bills,
    products,
    customers,
    khataEntries,
    stockLogs,
    settings,
    exportBackup,
    importBackup,
    addToast,
  } = useStore();
  const t = getTranslations(settings.language);

  const [selectedDate, setSelectedDate] = useState(getTodayDateKey());
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const dayData = useMemo(() => {
    const dayBills = bills.filter((b) => toLocalDateKey(b.createdAt) === selectedDate);
    const revenue = roundCurrency(dayBills.reduce((sum, b) => sum + b.total, 0));
    const cashTotal = roundCurrency(
      dayBills.filter((b) => b.paymentMode === 'cash').reduce((sum, b) => sum + b.total, 0)
    );
    const upiTotal = roundCurrency(
      dayBills.filter((b) => b.paymentMode === 'upi').reduce((sum, b) => sum + b.total, 0)
    );
    const udhaarTotal = roundCurrency(
      dayBills.filter((b) => b.paymentMode === 'udhaar').reduce((sum, b) => sum + b.total, 0)
    );

    const udhaarCollected = roundCurrency(
      khataEntries
        .filter((e) => e.type === 'payment' && toLocalDateKey(e.createdAt) === selectedDate)
        .reduce((sum, e) => sum + e.amount, 0)
    );

    const itemCountMap = new Map<string, number>();
    let unitsSold = 0;
    for (const bill of dayBills) {
      for (const item of bill.items) {
        const count = item.isLoose ? 1 : item.qty;
        unitsSold += count;
        itemCountMap.set(item.name, (itemCountMap.get(item.name) ?? 0) + count);
      }
    }

    const topItems = Array.from(itemCountMap.entries())
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    const stockAdded = stockLogs
      .filter(
        (l) =>
          l.reason === 'restock' && l.delta > 0 && toLocalDateKey(l.createdAt) === selectedDate
      )
      .reduce((sum, l) => sum + l.delta, 0);

    const lowStockItems = products.filter(
      (p) => p.trackStock && p.stock > 0 && p.stock <= p.lowStockAlert
    );
    const outOfStockItems = products.filter((p) => p.trackStock && p.stock === 0);

    return {
      dayBills,
      revenue,
      billCount: dayBills.length,
      cashTotal,
      upiTotal,
      udhaarTotal,
      udhaarCollected,
      unitsSold,
      stockAdded,
      topItems,
      lowStockItems,
      outOfStockItems,
    };
  }, [bills, khataEntries, products, selectedDate, stockLogs]);

  const whatsappReportUrl = useMemo(
    () =>
      buildDailyReportWhatsAppUrl(
        {
          dateKey: selectedDate,
          revenue: dayData.revenue,
          billCount: dayData.billCount,
          cashTotal: dayData.cashTotal,
          upiTotal: dayData.upiTotal,
          udhaarTotal: dayData.udhaarTotal,
          udhaarCollected: dayData.udhaarCollected,
          unitsSold: dayData.unitsSold,
          stockAdded: dayData.stockAdded,
          topItems: dayData.topItems,
          lowStockCount: dayData.lowStockItems.length,
          outOfStockCount: dayData.outOfStockItems.length,
        },
        settings
      ),
    [dayData, selectedDate, settings]
  );

  const handleExportJson = () => {
    const payload = exportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kiranascan-backup-${selectedDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addToast('JSON Backup downloaded', 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.products)) {
        addToast('Invalid backup JSON file', 'error');
        return;
      }
      importBackup(parsed);
    } catch {
      addToast('Could not read backup file', 'error');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="space-y-3 pb-36">
      {/* Print Header */}
      <div className="hidden print-only border-b border-slate-300 pb-3 mb-3">
        <h1 className="text-xl font-bold">{settings.shopName || 'Aashirwad Kirana'}</h1>
        <p className="text-sm text-slate-600">
          Daily Sales & Stock Report — {formatDateDisplay(selectedDate)}
        </p>
      </div>

      {/* Date Picker */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 flex items-center justify-between gap-2 no-print">
        <div className="flex items-center gap-2 text-slate-700">
          <Calendar className="w-4 h-4 text-emerald-600" />
          <span className="text-xs font-bold uppercase tracking-wide">Report Date</span>
        </div>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="min-h-[40px] px-3 rounded-xl bg-slate-50 border border-slate-300 text-sm font-bold text-slate-900"
        />
      </div>

      {/* Sales Summary Card */}
      <div className="bg-[#0F172A] text-white rounded-2xl p-4 space-y-3 print-card">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-slate-300">{t.reports.totalRevenue}</p>
            <p className="text-3xl font-extrabold text-emerald-400 tabular-nums mt-0.5">
              {formatINR(dayData.revenue)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-400">{t.reports.billsCount}</p>
            <p className="text-xl font-extrabold tabular-nums">{dayData.billCount}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800">
          <div className="bg-slate-800/80 rounded-xl p-2 text-center">
            <p className="text-[10px] uppercase text-slate-400 font-semibold">Cash</p>
            <p className="text-sm font-bold tabular-nums">{formatINR(dayData.cashTotal)}</p>
          </div>
          <div className="bg-slate-800/80 rounded-xl p-2 text-center">
            <p className="text-[10px] uppercase text-slate-400 font-semibold">UPI</p>
            <p className="text-sm font-bold tabular-nums">{formatINR(dayData.upiTotal)}</p>
          </div>
          <div className="bg-slate-800/80 rounded-xl p-2 text-center">
            <p className="text-[10px] uppercase text-slate-400 font-semibold">Udhaar</p>
            <p className="text-sm font-bold text-amber-300 tabular-nums">
              {formatINR(dayData.udhaarTotal)}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs bg-emerald-500/15 border border-emerald-500/30 rounded-xl px-3 py-2">
          <span className="text-emerald-200 font-semibold">{t.reports.udhaarCollected}</span>
          <span className="font-extrabold text-emerald-300 tabular-nums">
            {formatINR(dayData.udhaarCollected)}
          </span>
        </div>
      </div>

      {/* Daily Stock Report Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3.5 shadow-xs print-card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900">{t.reports.dailyStockReport}</h2>
          </div>
          <span className="text-xs font-semibold text-slate-500">
            {formatDateDisplay(selectedDate)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <p className="text-[11px] font-semibold text-slate-500">{t.reports.unitsSold}</p>
            <p className="text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
              {dayData.unitsSold}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
            <p className="text-[11px] font-semibold text-emerald-800">{t.reports.stockAdded}</p>
            <p className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-0.5">
              +{dayData.stockAdded}
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
            {t.reports.topFastMoving}
          </p>
          {dayData.topItems.length === 0 ? (
            <p className="text-xs text-slate-500 py-1">No sales recorded on this date.</p>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {dayData.topItems.map((item, idx) => (
                <div
                  key={item.name}
                  className="px-3 py-2 flex items-center justify-between text-xs bg-white"
                >
                  <span className="font-semibold text-slate-800 truncate">
                    {idx + 1}. {item.name}
                  </span>
                  <span className="font-extrabold text-emerald-700 tabular-nums shrink-0 ml-2">
                    {item.qty} sold
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5">
            <p className="font-bold text-amber-900">
              Low Stock ({dayData.lowStockItems.length})
            </p>
            <p className="text-amber-800 mt-1 line-clamp-2">
              {dayData.lowStockItems.length > 0
                ? dayData.lowStockItems.map((p) => `${p.name} (${p.stock})`).join(', ')
                : 'All stocked'}
            </p>
          </div>
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5">
            <p className="font-bold text-rose-900">
              Out of Stock ({dayData.outOfStockItems.length})
            </p>
            <p className="text-rose-800 mt-1 line-clamp-2">
              {dayData.outOfStockItems.length > 0
                ? dayData.outOfStockItems.map((p) => p.name).join(', ')
                : 'None'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 no-print">
          <a
            href={whatsappReportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{t.reports.shareReport}</span>
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            <span>{t.reports.printPdf}</span>
          </button>
        </div>
      </div>

      {/* Past Bills List */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs print-card">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-slate-600" />
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
              {t.reports.pastBills} ({dayData.dayBills.length})
            </h3>
          </div>
        </div>

        {dayData.dayBills.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">
            No bills generated on {formatDateDisplay(selectedDate)}.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {dayData.dayBills.map((bill) => {
              const cust = bill.customerId
                ? customers.find((c) => c.id === bill.customerId)
                : undefined;
              return (
                <button
                  key={bill.id}
                  type="button"
                  onClick={() => setSelectedBill(bill)}
                  className="w-full px-4 py-3 text-left flex items-center justify-between gap-2 hover:bg-slate-50 transition"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900">
                      {formatTime(bill.createdAt)} •{' '}
                      <span className="uppercase text-xs text-slate-600">{bill.paymentMode}</span>
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {bill.items.length} item{bill.items.length === 1 ? '' : 's'}
                      {cust ? ` • ${cust.name}` : ''}
                    </p>
                  </div>
                  <span className="text-base font-extrabold text-emerald-700 tabular-nums shrink-0">
                    {formatINR(bill.total)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 1-Tap JSON Backup Export / Import */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 no-print">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-slate-600" />
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
            {t.reports.backupTitle}
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-xs flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            <span>{t.reports.exportJson}</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-xs flex items-center justify-center gap-1.5"
          >
            <Upload className="w-4 h-4 text-sky-600" />
            <span>{t.reports.importJson}</span>
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          onChange={(e) => void handleImportFile(e)}
          className="hidden"
        />
      </div>

      {/* Bill Detail & Resend Receipt Modal */}
      {selectedBill && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 no-print">
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Bill Receipt</h3>
                <p className="text-xs text-slate-500">{formatDateTime(selectedBill.createdAt)}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBill(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 divide-y divide-slate-200 max-h-56 overflow-y-auto text-sm">
              {selectedBill.items.map((item, idx) => (
                <div key={`${item.name}-${idx}`} className="py-1.5 flex justify-between gap-2">
                  <span className="text-slate-700 truncate">
                    {item.name}{' '}
                    <span className="text-xs text-slate-500">
                      {item.isLoose && item.weightLabel ? `(${item.weightLabel})` : `×${item.qty}`}
                    </span>
                  </span>
                  <span className="font-bold tabular-nums shrink-0">
                    {formatINR(item.isLoose ? item.price : item.price * item.qty)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between px-1">
              <span className="text-sm font-semibold text-slate-600 uppercase">
                Total ({selectedBill.paymentMode})
              </span>
              <span className="text-xl font-extrabold text-emerald-700 tabular-nums">
                {formatINR(selectedBill.total)}
              </span>
            </div>

            <a
              href={buildBillWhatsAppUrl(
                selectedBill,
                settings,
                selectedBill.customerId
                  ? customers.find((c) => c.id === selectedBill.customerId)
                  : undefined
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-5 h-5" />
              Resend Receipt on WhatsApp
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
