import React, { useState } from 'react';
import { Cloud, CloudOff, RefreshCw, Save, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { isFirebaseConfigured } from '../services/firebaseSync';
import { DEFAULT_ENV_SHOP_ID } from '../services/storage';
import { Language } from '../types';

interface SettingsModalProps {
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ onClose }) => {
  const { settings, updateSettings, addToast, syncStatus, triggerCloudSync } = useStore();
  const [shopName, setShopName] = useState(settings.shopName);
  const [shopPhone, setShopPhone] = useState(settings.shopPhone);
  const [upiId, setUpiId] = useState(settings.upiId);
  const [defaultLowStockAlert, setDefaultLowStockAlert] = useState(
    String(settings.defaultLowStockAlert)
  );
  const [shopId, setShopId] = useState(settings.shopId);
  const [language, setLanguage] = useState<Language>(settings.language);

  const firebaseReady = isFirebaseConfigured();

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      shopName: shopName.trim() || 'Aashirwad Kirana',
      shopPhone: shopPhone.trim(),
      upiId: upiId.trim(),
      defaultLowStockAlert: Math.max(0, Number(defaultLowStockAlert) || 5),
      shopId: shopId.trim() || DEFAULT_ENV_SHOP_ID,
      language,
    });
    addToast('Shop settings saved', 'success');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-4 py-3.5 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Shop Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-4 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {firebaseReady ? (
                <Cloud className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <CloudOff className="w-5 h-5 text-slate-500 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  {firebaseReady ? 'Firebase Cloud Sync Enabled' : 'Local-Only Mode'}
                </p>
                <p className="text-xs text-slate-500 truncate">
                  {firebaseReady
                    ? `Path: shops/${shopId.trim() || DEFAULT_ENV_SHOP_ID}/... (${syncStatus})`
                    : 'Set VITE_FIREBASE_* in .env to enable cloud sync'}
                </p>
              </div>
            </div>
            {firebaseReady && (
              <button
                type="button"
                onClick={() => void triggerCloudSync()}
                className="min-h-[38px] px-3 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                Sync
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
              Shop Name
            </label>
            <input
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="Aashirwad Kirana"
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 focus:border-emerald-500 focus:outline-none text-sm font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
                Shop Phone
              </label>
              <input
                type="tel"
                value={shopPhone}
                onChange={(e) => setShopPhone(e.target.value)}
                placeholder="98XXXXXXXX"
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 focus:border-emerald-500 focus:outline-none text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
                Default Low-Stock Alert
              </label>
              <input
                type="number"
                min={0}
                value={defaultLowStockAlert}
                onChange={(e) => setDefaultLowStockAlert(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 focus:border-emerald-500 focus:outline-none text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
              UPI ID (Auto-included in WhatsApp Bills & Reminders)
            </label>
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="aashirwadkirana@upi"
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 focus:border-emerald-500 focus:outline-none text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
              Firebase Store / Shop ID
            </label>
            <input
              type="text"
              value={shopId}
              onChange={(e) => setShopId(e.target.value)}
              placeholder={DEFAULT_ENV_SHOP_ID}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 focus:border-emerald-500 focus:outline-none text-sm font-mono"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Pre-loaded from <code className="bg-slate-100 px-1 rounded">VITE_FIREBASE_SHOP_ID</code>. Devices using the same Shop ID sync together.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
              App & WhatsApp Language
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setLanguage('hinglish')}
                className={`min-h-[44px] rounded-xl font-semibold text-sm border transition ${
                  language === 'hinglish'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                Hinglish
              </button>
              <button
                type="button"
                onClick={() => setLanguage('english')}
                className={`min-h-[44px] rounded-xl font-semibold text-sm border transition ${
                  language === 'english'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                English
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-base flex items-center justify-center gap-2 shadow-sm transition"
          >
            <Save className="w-5 h-5" />
            Save Settings
          </button>
        </form>
      </div>
    </div>
  );
};
