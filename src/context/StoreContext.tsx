import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  BackupPayload,
  Bill,
  BillItem,
  Customer,
  HeldBill,
  KhataEntry,
  PaymentMode,
  Product,
  ShopSettings,
  StockLog,
  SyncStatus,
  ToastMessage,
} from '../types';
import {
  deleteCustomerFromCloud,
  deleteProductFromCloud,
  isFirebaseConfigured,
  pullShopDataFromCloud,
  pushAllToCloud,
  syncBillToCloud,
  syncCustomerToCloud,
  syncKhataEntryToCloud,
  syncProductToCloud,
  syncStockLogToCloud,
} from '../services/firebaseSync';
import {
  DEFAULT_ENV_SHOP_ID,
  DEFAULT_SETTINGS,
  loadCoreData,
  loadKhataData,
  saveCoreData,
  saveKhataData,
} from '../services/storage';
import { generateId, roundCurrency } from '../utils/format';

interface CheckoutParams {
  paymentMode: PaymentMode;
  customerId?: string;
  cashReceived?: number;
}

interface StoreContextValue {
  products: Product[];
  bills: Bill[];
  customers: Customer[];
  khataEntries: KhataEntry[];
  stockLogs: StockLog[];
  settings: ShopSettings;
  cart: BillItem[];
  heldBills: HeldBill[];
  syncStatus: SyncStatus;
  toasts: ToastMessage[];
  lowStockCount: number;
  totalPendingUdhaar: number;
  addToast: (message: string, variant?: ToastMessage['variant']) => void;
  dismissToast: (id: string) => void;
  updateSettings: (patch: Partial<ShopSettings>) => void;
  toggleLanguage: () => void;
  upsertProduct: (product: Omit<Product, 'updatedAt'>) => Product;
  deleteProduct: (barcode: string) => void;
  adjustStock: (
    barcode: string,
    delta: number,
    reason: 'restock' | 'manual'
  ) => Product | undefined;
  setExactStock: (
    barcode: string,
    exactCount: number,
    reason: 'restock' | 'manual'
  ) => Product | undefined;
  addToCart: (item: BillItem) => void;
  updateCartItemQty: (index: number, delta: number) => void;
  removeCartItem: (index: number) => void;
  clearCart: () => void;
  holdCurrentCart: () => void;
  restoreHeldBill: (holdId: string) => void;
  deleteHeldBill: (holdId: string) => void;
  completeCheckout: (params: CheckoutParams) => Bill;
  addCustomer: (name: string, phone?: string, initialBalance?: number) => Customer;
  updateCustomer: (id: string, patch: { name?: string; phone?: string }) => void;
  deleteCustomer: (id: string) => void;
  recordKhataPayment: (
    customerId: string,
    amount: number,
    mode: 'cash' | 'upi',
    note?: string
  ) => void;
  addOldUdhaar: (customerId: string, amount: number, note?: string) => void;
  exportBackup: () => BackupPayload;
  importBackup: (payload: BackupPayload) => void;
  triggerCloudSync: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function mergeByKey<T>(
  localList: T[],
  remoteList: T[],
  getKey: (item: T) => string,
  getTimestamp: (item: T) => number
): T[] {
  const map = new Map<string, T>();
  for (const item of localList) {
    map.set(getKey(item), item);
  }
  for (const remote of remoteList) {
    const key = getKey(remote);
    const existing = map.get(key);
    if (!existing || getTimestamp(remote) > getTimestamp(existing)) {
      map.set(key, remote);
    }
  }
  return Array.from(map.values());
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialCore = useMemo(() => loadCoreData(), []);
  const initialKhata = useMemo(() => loadKhataData(), []);

  const [products, setProducts] = useState<Product[]>(initialCore.products);
  const [bills, setBills] = useState<Bill[]>(initialCore.bills);
  const [stockLogs, setStockLogs] = useState<StockLog[]>(initialCore.stockLogs);
  const [settings, setSettings] = useState<ShopSettings>(initialCore.settings);
  const [heldBills, setHeldBills] = useState<HeldBill[]>(initialCore.heldBills);
  const [customers, setCustomers] = useState<Customer[]>(initialKhata.customers);
  const [khataEntries, setKhataEntries] = useState<KhataEntry[]>(initialKhata.khataEntries);
  const [cart, setCart] = useState<BillItem[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('offline');

  const addToast = useCallback((message: string, variant: ToastMessage['variant'] = 'info') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    saveCoreData({ products, bills, stockLogs, settings, heldBills });
  }, [products, bills, stockLogs, settings, heldBills]);

  useEffect(() => {
    saveKhataData({ customers, khataEntries });
  }, [customers, khataEntries]);

  const runCloudOp = useCallback(
    async (op: () => Promise<boolean>) => {
      if (!isFirebaseConfigured() || (typeof navigator !== 'undefined' && !navigator.onLine)) {
        setSyncStatus('offline');
        return;
      }
      setSyncStatus('syncing');
      const ok = await op();
      setSyncStatus(ok ? 'synced' : 'offline');
    },
    []
  );

  const triggerCloudSync = useCallback(async () => {
    if (!isFirebaseConfigured() || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      setSyncStatus('offline');
      return;
    }

    setSyncStatus('syncing');
    const shopId = settings.shopId || DEFAULT_ENV_SHOP_ID;
    const remote = await pullShopDataFromCloud(shopId);
    if (!remote) {
      setSyncStatus('offline');
      return;
    }

    const mergedProducts = mergeByKey(
      products,
      remote.products,
      (p) => p.barcode,
      (p) => p.updatedAt
    );
    const mergedBills = mergeByKey(
      bills,
      remote.bills,
      (b) => b.id,
      (b) => b.createdAt
    ).sort((a, b) => b.createdAt - a.createdAt);
    const mergedCustomers = mergeByKey(
      customers,
      remote.customers,
      (c) => c.id,
      (c) => c.updatedAt
    );
    const mergedEntries = mergeByKey(
      khataEntries,
      remote.khataEntries,
      (k) => k.id,
      (k) => k.createdAt
    ).sort((a, b) => b.createdAt - a.createdAt);
    const mergedLogs = mergeByKey(
      stockLogs,
      remote.stockLogs,
      (l) => l.id,
      (l) => l.createdAt
    ).sort((a, b) => b.createdAt - a.createdAt);

    setProducts(mergedProducts);
    setBills(mergedBills);
    setCustomers(mergedCustomers);
    setKhataEntries(mergedEntries);
    setStockLogs(mergedLogs);

    const pushed = await pushAllToCloud(shopId, {
      products: mergedProducts,
      bills: mergedBills,
      customers: mergedCustomers,
      khataEntries: mergedEntries,
      stockLogs: mergedLogs,
    });
    setSyncStatus(pushed ? 'synced' : 'offline');
  }, [bills, customers, khataEntries, products, settings.shopId, stockLogs]);

  useEffect(() => {
    void triggerCloudSync();

    const handleOnline = () => {
      void triggerCloudSync();
    };
    const handleOffline = () => {
      setSyncStatus('offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
    // Initial mount and shopId change sync only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.shopId]);

  const updateSettings = useCallback((patch: Partial<ShopSettings>) => {
    setSettings((prev) => ({
      ...prev,
      ...patch,
      shopId:
        patch.shopId !== undefined
          ? patch.shopId.trim() || DEFAULT_ENV_SHOP_ID
          : prev.shopId,
    }));
  }, []);

  const toggleLanguage = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      language: prev.language === 'hinglish' ? 'english' : 'hinglish',
    }));
  }, []);

  const upsertProduct = useCallback(
    (input: Omit<Product, 'updatedAt'>): Product => {
      const updated: Product = {
        ...input,
        barcode: input.barcode.trim(),
        name: input.name.trim(),
        price: roundCurrency(Math.max(0, input.price)),
        stock: Math.max(0, Math.round(input.stock)),
        lowStockAlert: Math.max(0, Math.round(input.lowStockAlert)),
        updatedAt: Date.now(),
      };

      setProducts((prev) => {
        const idx = prev.findIndex((p) => p.barcode === updated.barcode);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = updated;
          return next;
        }
        return [updated, ...prev];
      });

      void runCloudOp(() => syncProductToCloud(settings.shopId, updated));
      return updated;
    },
    [runCloudOp, settings.shopId]
  );

  const deleteProduct = useCallback(
    (barcode: string) => {
      setProducts((prev) => prev.filter((p) => p.barcode !== barcode));
      void runCloudOp(() => deleteProductFromCloud(settings.shopId, barcode));
    },
    [runCloudOp, settings.shopId]
  );

  const adjustStock = useCallback(
    (barcode: string, delta: number, reason: 'restock' | 'manual'): Product | undefined => {
      if (delta === 0) return undefined;
      const existing = products.find((p) => p.barcode === barcode);
      if (!existing) return undefined;

      const nextStock = Math.max(0, existing.stock + delta);
      const actualDelta = nextStock - existing.stock;
      const updated: Product = {
        ...existing,
        stock: nextStock,
        updatedAt: Date.now(),
      };

      const log: StockLog = {
        id: generateId('log'),
        barcode: existing.barcode,
        name: existing.name,
        delta: actualDelta,
        reason,
        createdAt: Date.now(),
      };

      setProducts((prev) => prev.map((p) => (p.barcode === barcode ? updated : p)));
      setStockLogs((prev) => [log, ...prev]);

      void runCloudOp(async () => {
        const a = await syncProductToCloud(settings.shopId, updated);
        const b = await syncStockLogToCloud(settings.shopId, log);
        return a && b;
      });

      return updated;
    },
    [products, runCloudOp, settings.shopId]
  );

  const setExactStock = useCallback(
    (barcode: string, exactCount: number, reason: 'restock' | 'manual'): Product | undefined => {
      const existing = products.find((p) => p.barcode === barcode);
      if (!existing) return undefined;
      const safeCount = Math.max(0, Math.round(exactCount));
      const delta = safeCount - existing.stock;
      const updated: Product = {
        ...existing,
        stock: safeCount,
        updatedAt: Date.now(),
      };
      const log: StockLog = {
        id: generateId('log'),
        barcode: existing.barcode,
        name: existing.name,
        delta,
        reason,
        createdAt: Date.now(),
      };

      setProducts((prev) => prev.map((p) => (p.barcode === barcode ? updated : p)));
      setStockLogs((prev) => [log, ...prev]);

      void runCloudOp(async () => {
        const a = await syncProductToCloud(settings.shopId, updated);
        const b = await syncStockLogToCloud(settings.shopId, log);
        return a && b;
      });

      return updated;
    },
    [products, runCloudOp, settings.shopId]
  );

  const addToCart = useCallback((item: BillItem) => {
    setCart((prev) => {
      if (!item.isLoose && item.barcode) {
        const idx = prev.findIndex((c) => !c.isLoose && c.barcode === item.barcode);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], qty: next[idx].qty + item.qty };
          return next;
        }
      }
      return [...prev, item];
    });
  }, []);

  const updateCartItemQty = useCallback((index: number, delta: number) => {
    setCart((prev) => {
      const target = prev[index];
      if (!target) return prev;
      const nextQty = target.qty + delta;
      if (nextQty <= 0) {
        return prev.filter((_, i) => i !== index);
      }
      const next = [...prev];
      next[index] = { ...target, qty: nextQty };
      return next;
    });
  }, []);

  const removeCartItem = useCallback((index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const holdCurrentCart = useCallback(() => {
    if (cart.length === 0) return;
    setHeldBills((prev) => {
      const nextNum = prev.length + 1;
      const newHold: HeldBill = {
        id: generateId('hold'),
        label: `Hold #${nextNum}`,
        items: cart,
        createdAt: Date.now(),
      };
      return [...prev, newHold];
    });
    setCart([]);
    addToast('Bill parked on Hold', 'info');
  }, [addToast, cart]);

  const restoreHeldBill = useCallback(
    (holdId: string) => {
      const found = heldBills.find((h) => h.id === holdId);
      if (!found) return;
      setHeldBills((prev) => {
        const remaining = prev.filter((h) => h.id !== holdId);
        if (cart.length > 0) {
          const parked: HeldBill = {
            id: generateId('hold'),
            label: `Hold #${remaining.length + 1}`,
            items: cart,
            createdAt: Date.now(),
          };
          return [...remaining, parked];
        }
        return remaining;
      });
      setCart(found.items);
      addToast(`Restored ${found.label}`, 'success');
    },
    [addToast, cart, heldBills]
  );

  const deleteHeldBill = useCallback((holdId: string) => {
    setHeldBills((prev) => prev.filter((h) => h.id !== holdId));
  }, []);

  const addCustomer = useCallback(
    (name: string, phone?: string, initialBalance = 0): Customer => {
      const now = Date.now();
      const safeBal = roundCurrency(Math.max(0, initialBalance));
      const customer: Customer = {
        id: generateId('cust'),
        name: name.trim(),
        phone: phone?.trim() || undefined,
        balance: safeBal,
        createdAt: now,
        updatedAt: now,
      };
      setCustomers((prev) => [customer, ...prev]);

      let initialEntry: KhataEntry | null = null;
      if (safeBal > 0) {
        initialEntry = {
          id: generateId('khata'),
          customerId: customer.id,
          type: 'credit',
          amount: safeBal,
          note: 'Opening Udhaar Balance',
          createdAt: now,
        };
        setKhataEntries((prev) => [initialEntry!, ...prev]);
      }

      void runCloudOp(async () => {
        const a = await syncCustomerToCloud(settings.shopId, customer);
        const b = initialEntry ? await syncKhataEntryToCloud(settings.shopId, initialEntry) : true;
        return a && b;
      });

      return customer;
    },
    [runCloudOp, settings.shopId]
  );

  const updateCustomer = useCallback(
    (id: string, patch: { name?: string; phone?: string }) => {
      const existing = customers.find((c) => c.id === id);
      if (!existing) return;
      const updated: Customer = {
        ...existing,
        name: patch.name !== undefined ? patch.name.trim() || existing.name : existing.name,
        phone: patch.phone !== undefined ? patch.phone.trim() || undefined : existing.phone,
        updatedAt: Date.now(),
      };
      setCustomers((prev) => prev.map((c) => (c.id === id ? updated : c)));
      void runCloudOp(() => syncCustomerToCloud(settings.shopId, updated));
    },
    [customers, runCloudOp, settings.shopId]
  );

  const deleteCustomer = useCallback(
    (id: string) => {
      setCustomers((prev) => prev.filter((c) => c.id !== id));
      setKhataEntries((prev) => prev.filter((k) => k.customerId !== id));
      void runCloudOp(() => deleteCustomerFromCloud(settings.shopId, id));
    },
    [runCloudOp, settings.shopId]
  );

  const recordKhataPayment = useCallback(
    (customerId: string, amount: number, mode: 'cash' | 'upi', note?: string) => {
      const safeAmount = roundCurrency(Math.max(0, amount));
      if (safeAmount <= 0) return;
      const existing = customers.find((c) => c.id === customerId);
      if (!existing) return;

      const now = Date.now();
      const nextBalance = roundCurrency(Math.max(0, existing.balance - safeAmount));
      const updatedCustomer: Customer = {
        ...existing,
        balance: nextBalance,
        updatedAt: now,
      };
      const entry: KhataEntry = {
        id: generateId('khata'),
        customerId,
        type: 'payment',
        amount: safeAmount,
        note: note?.trim() ? `${note.trim()} (${mode.toUpperCase()})` : `Payment via ${mode.toUpperCase()}`,
        createdAt: now,
      };

      setCustomers((prev) => prev.map((c) => (c.id === customerId ? updatedCustomer : c)));
      setKhataEntries((prev) => [entry, ...prev]);

      void runCloudOp(async () => {
        const a = await syncCustomerToCloud(settings.shopId, updatedCustomer);
        const b = await syncKhataEntryToCloud(settings.shopId, entry);
        return a && b;
      });
    },
    [customers, runCloudOp, settings.shopId]
  );

  const addOldUdhaar = useCallback(
    (customerId: string, amount: number, note?: string) => {
      const safeAmount = roundCurrency(Math.max(0, amount));
      if (safeAmount <= 0) return;
      const existing = customers.find((c) => c.id === customerId);
      if (!existing) return;

      const now = Date.now();
      const updatedCustomer: Customer = {
        ...existing,
        balance: roundCurrency(existing.balance + safeAmount),
        updatedAt: now,
      };
      const entry: KhataEntry = {
        id: generateId('khata'),
        customerId,
        type: 'credit',
        amount: safeAmount,
        note: note?.trim() || 'Old Udhaar Entry',
        createdAt: now,
      };

      setCustomers((prev) => prev.map((c) => (c.id === customerId ? updatedCustomer : c)));
      setKhataEntries((prev) => [entry, ...prev]);

      void runCloudOp(async () => {
        const a = await syncCustomerToCloud(settings.shopId, updatedCustomer);
        const b = await syncKhataEntryToCloud(settings.shopId, entry);
        return a && b;
      });
    },
    [customers, runCloudOp, settings.shopId]
  );

  const completeCheckout = useCallback(
    (params: CheckoutParams): Bill => {
      const now = Date.now();
      const total = roundCurrency(
        cart.reduce((sum, item) => sum + (item.isLoose ? item.price : item.price * item.qty), 0)
      );

      const changeGiven =
        params.paymentMode === 'cash' && params.cashReceived !== undefined
          ? roundCurrency(Math.max(0, params.cashReceived - total))
          : undefined;

      const newBill: Bill = {
        id: generateId('bill'),
        items: cart,
        total,
        paymentMode: params.paymentMode,
        customerId: params.customerId,
        cashReceived: params.paymentMode === 'cash' ? params.cashReceived : undefined,
        changeGiven,
        createdAt: now,
      };

      // Auto-deduct stock (never blocks billing during rush hours)
      const qtyByBarcode = new Map<string, number>();
      for (const item of cart) {
        if (item.barcode && !item.isLoose) {
          qtyByBarcode.set(item.barcode, (qtyByBarcode.get(item.barcode) ?? 0) + item.qty);
        }
      }

      const updatedProducts: Product[] = [];
      const newLogs: StockLog[] = [];
      const lowStockTriggered: string[] = [];

      const nextProducts = products.map((product) => {
        const soldQty = qtyByBarcode.get(product.barcode);
        if (!soldQty) return product;
        const nextStock = Math.max(0, product.stock - soldQty);
        const updated: Product = {
          ...product,
          stock: nextStock,
          updatedAt: now,
        };
        updatedProducts.push(updated);
        newLogs.push({
          id: generateId('log'),
          barcode: product.barcode,
          name: product.name,
          delta: -soldQty,
          reason: 'sale',
          createdAt: now,
        });
        if (product.trackStock && nextStock <= product.lowStockAlert) {
          lowStockTriggered.push(`${product.name} (${nextStock} left)`);
        }
        return updated;
      });

      setProducts(nextProducts);
      if (newLogs.length > 0) {
        setStockLogs((prev) => [...newLogs, ...prev]);
      }

      let updatedCustomer: Customer | null = null;
      let newKhataEntry: KhataEntry | null = null;

      if (params.paymentMode === 'udhaar' && params.customerId) {
        const target = customers.find((c) => c.id === params.customerId);
        if (target) {
          updatedCustomer = {
            ...target,
            balance: roundCurrency(target.balance + total),
            updatedAt: now,
          };
          newKhataEntry = {
            id: generateId('khata'),
            customerId: target.id,
            type: 'credit',
            amount: total,
            note: `Bill (${cart.length} item${cart.length === 1 ? '' : 's'})`,
            billId: newBill.id,
            createdAt: now,
          };
          setCustomers((prev) =>
            prev.map((c) => (c.id === target.id ? updatedCustomer! : c))
          );
          setKhataEntries((prev) => [newKhataEntry!, ...prev]);
        }
      }

      setBills((prev) => [newBill, ...prev]);
      setCart([]);

      if (lowStockTriggered.length > 0) {
        addToast(
          `Low Stock Alert: ${lowStockTriggered.slice(0, 2).join(', ')}${lowStockTriggered.length > 2 ? ` +${lowStockTriggered.length - 2} more` : ''}`,
          'warning'
        );
      }

      void runCloudOp(async () => {
        const results = await Promise.all([
          syncBillToCloud(settings.shopId, newBill),
          ...updatedProducts.map((p) => syncProductToCloud(settings.shopId, p)),
          ...newLogs.map((l) => syncStockLogToCloud(settings.shopId, l)),
          updatedCustomer ? syncCustomerToCloud(settings.shopId, updatedCustomer) : Promise.resolve(true),
          newKhataEntry ? syncKhataEntryToCloud(settings.shopId, newKhataEntry) : Promise.resolve(true),
        ]);
        return results.every(Boolean);
      });

      return newBill;
    },
    [addToast, cart, customers, products, runCloudOp, settings.shopId]
  );

  const exportBackup = useCallback((): BackupPayload => {
    return {
      version: 1,
      exportedAt: Date.now(),
      products,
      bills,
      customers,
      khataEntries,
      stockLogs,
      settings,
    };
  }, [bills, customers, khataEntries, products, settings, stockLogs]);

  const importBackup = useCallback(
    (payload: BackupPayload) => {
      const nextProducts = Array.isArray(payload.products) ? payload.products : [];
      const nextBills = Array.isArray(payload.bills) ? payload.bills : [];
      const nextCustomers = Array.isArray(payload.customers) ? payload.customers : [];
      const nextKhata = Array.isArray(payload.khataEntries) ? payload.khataEntries : [];
      const nextLogs = Array.isArray(payload.stockLogs) ? payload.stockLogs : [];
      const nextSettings: ShopSettings = {
        ...DEFAULT_SETTINGS,
        ...(payload.settings ?? {}),
        shopId: (payload.settings?.shopId || '').trim() || DEFAULT_ENV_SHOP_ID,
      };

      setProducts(nextProducts);
      setBills(nextBills);
      setCustomers(nextCustomers);
      setKhataEntries(nextKhata);
      setStockLogs(nextLogs);
      setSettings(nextSettings);

      addToast('Backup imported successfully', 'success');

      void runCloudOp(() =>
        pushAllToCloud(nextSettings.shopId, {
          products: nextProducts,
          bills: nextBills,
          customers: nextCustomers,
          khataEntries: nextKhata,
          stockLogs: nextLogs,
        })
      );
    },
    [addToast, runCloudOp]
  );

  const lowStockCount = useMemo(
    () => products.filter((p) => p.trackStock && p.stock <= p.lowStockAlert).length,
    [products]
  );

  const totalPendingUdhaar = useMemo(
    () => roundCurrency(customers.reduce((sum, c) => sum + Math.max(0, c.balance), 0)),
    [customers]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      products,
      bills,
      customers,
      khataEntries,
      stockLogs,
      settings,
      cart,
      heldBills,
      syncStatus,
      toasts,
      lowStockCount,
      totalPendingUdhaar,
      addToast,
      dismissToast,
      updateSettings,
      toggleLanguage,
      upsertProduct,
      deleteProduct,
      adjustStock,
      setExactStock,
      addToCart,
      updateCartItemQty,
      removeCartItem,
      clearCart,
      holdCurrentCart,
      restoreHeldBill,
      deleteHeldBill,
      completeCheckout,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      recordKhataPayment,
      addOldUdhaar,
      exportBackup,
      importBackup,
      triggerCloudSync,
    }),
    [
      products,
      bills,
      customers,
      khataEntries,
      stockLogs,
      settings,
      cart,
      heldBills,
      syncStatus,
      toasts,
      lowStockCount,
      totalPendingUdhaar,
      addToast,
      dismissToast,
      updateSettings,
      toggleLanguage,
      upsertProduct,
      deleteProduct,
      adjustStock,
      setExactStock,
      addToCart,
      updateCartItemQty,
      removeCartItem,
      clearCart,
      holdCurrentCart,
      restoreHeldBill,
      deleteHeldBill,
      completeCheckout,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      recordKhataPayment,
      addOldUdhaar,
      exportBackup,
      importBackup,
      triggerCloudSync,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
