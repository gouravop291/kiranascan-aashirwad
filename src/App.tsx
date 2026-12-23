import React, { useState } from 'react';
import { ActiveBillBar } from './components/ActiveBillBar';
import { BottomNav } from './components/BottomNav';
import { CheckoutModal } from './components/CheckoutModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { KhataTab } from './components/KhataTab';
import { LooseItemModal } from './components/LooseItemModal';
import { ReportsTab } from './components/ReportsTab';
import { ScanTab } from './components/ScanTab';
import { SettingsModal } from './components/SettingsModal';
import { StockTab } from './components/StockTab';
import { ToastContainer } from './components/ToastContainer';
import { StoreProvider } from './context/StoreContext';
import { TabId } from './types';

const KiranaScanShell: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('scan');
  const [showSettings, setShowSettings] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [showLooseModal, setShowLooseModal] = useState(false);

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      <Header onOpenSettings={() => setShowSettings(true)} />
      <ToastContainer />

      <main className="flex-1 w-full max-w-lg mx-auto px-3 pt-3">
        {activeTab === 'scan' && <ScanTab />}
        {activeTab === 'stock' && <StockTab />}
        {activeTab === 'khata' && <KhataTab />}
        {activeTab === 'reports' && <ReportsTab />}
      </main>

      <ActiveBillBar
        onOpenCheckout={() => setShowCheckout(true)}
        onOpenLooseItem={() => setShowLooseModal(true)}
      />

      <BottomNav activeTab={activeTab} onChangeTab={setActiveTab} />

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
      {showLooseModal && <LooseItemModal onClose={() => setShowLooseModal(false)} />}
      {showCheckout && <CheckoutModal onClose={() => setShowCheckout(false)} />}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <KiranaScanShell />
      </StoreProvider>
    </ErrorBoundary>
  );
};

export default App;
