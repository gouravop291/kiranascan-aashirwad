import React from 'react';
import { Cloud, CloudOff, Languages, RefreshCw, Settings, Store } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getTranslations } from '../utils/i18n';

interface HeaderProps {
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenSettings }) => {
  const { settings, syncStatus, toggleLanguage, triggerCloudSync } = useStore();
  const t = getTranslations(settings.language);

  const pillClasses =
    syncStatus === 'synced'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      : syncStatus === 'syncing'
        ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
        : 'bg-slate-700/80 text-slate-300 border-slate-600';

  const statusText =
    syncStatus === 'synced'
      ? t.cloud.synced
      : syncStatus === 'syncing'
        ? t.cloud.syncing
        : t.cloud.offline;

  return (
    <header className="sticky top-0 z-40 bg-[#0F172A] text-white shadow-md no-print">
      <div className="max-w-lg mx-auto px-3 py-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Store className="w-4 h-4 text-emerald-400 shrink-0" />
            <h1 className="text-base font-bold tracking-tight truncate">
              {settings.shopName || 'Aashirwad Kirana'}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => void triggerCloudSync()}
            className={`mt-1 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border ${pillClasses}`}
          >
            {syncStatus === 'synced' && <Cloud className="w-3 h-3" />}
            {syncStatus === 'syncing' && <RefreshCw className="w-3 h-3 animate-spin" />}
            {syncStatus === 'offline' && <CloudOff className="w-3 h-3" />}
            <span>{statusText}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleLanguage}
            className="min-h-[40px] px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1 transition"
            title="Switch Language"
          >
            <Languages className="w-3.5 h-3.5 text-emerald-400" />
            <span>{settings.language === 'hinglish' ? 'HI/EN' : 'EN'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center justify-center transition"
            aria-label="Shop Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
};
