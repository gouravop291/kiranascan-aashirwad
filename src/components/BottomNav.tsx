import React from 'react';
import { BarChart3, BookOpen, Package, ScanBarcode } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { TabId } from '../types';
import { getTranslations } from '../utils/i18n';

interface BottomNavProps {
  activeTab: TabId;
  onChangeTab: (tab: TabId) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChangeTab }) => {
  const { settings, lowStockCount, totalPendingUdhaar } = useStore();
  const t = getTranslations(settings.language);

  const items: Array<{
    id: TabId;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: string;
    badgeTone?: 'amber' | 'rose';
  }> = [
    { id: 'scan', label: t.tabs.scan, icon: ScanBarcode },
    {
      id: 'stock',
      label: t.tabs.stock,
      icon: Package,
      badge: lowStockCount > 0 ? String(lowStockCount) : undefined,
      badgeTone: 'amber',
    },
    {
      id: 'khata',
      label: t.tabs.khata,
      icon: BookOpen,
      badge:
        totalPendingUdhaar > 0
          ? `₹${totalPendingUdhaar >= 1000 ? `${(totalPendingUdhaar / 1000).toFixed(1)}k` : Math.round(totalPendingUdhaar)}`
          : undefined,
      badgeTone: 'rose',
    },
    { id: 'reports', label: t.tabs.reports, icon: BarChart3 },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] no-print">
      <div className="max-w-lg mx-auto grid grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              className={`relative min-h-[60px] py-2 flex flex-col items-center justify-center gap-1 transition ${
                isActive ? 'text-emerald-600' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {isActive && (
                <span className="absolute top-0 left-3 right-3 h-0.5 bg-emerald-500 rounded-b-full" />
              )}
              <div className="relative">
                <Icon className="w-5 h-5" />
                {item.badge && (
                  <span
                    className={`absolute -top-2 -right-4 px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none tabular-nums ${
                      item.badgeTone === 'amber'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-rose-600 text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-semibold">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
