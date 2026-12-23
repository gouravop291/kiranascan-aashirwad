import { createSeedProducts } from '../data/seedProducts';
import {
  Bill,
  Customer,
  HeldBill,
  KhataEntry,
  Product,
  ShopSettings,
  StockLog,
} from '../types';

export const CORE_STORAGE_KEY = 'kiranascan_v1';
export const KHATA_STORAGE_KEY = 'kiranascan_khata_v1';

export const DEFAULT_ENV_SHOP_ID =
  (import.meta.env.VITE_FIREBASE_SHOP_ID || '').trim() || 'aashirwad-kirana';

export const DEFAULT_SETTINGS: ShopSettings = {
  shopName: 'Aashirwad Kirana',
  shopPhone: '',
  upiId: '',
  defaultLowStockAlert: 5,
  shopId: DEFAULT_ENV_SHOP_ID,
  language: 'hinglish',
};

export interface CoreStorageData {
  products: Product[];
  bills: Bill[];
  stockLogs: StockLog[];
  settings: ShopSettings;
  heldBills: HeldBill[];
}

export interface KhataStorageData {
  customers: Customer[];
  khataEntries: KhataEntry[];
}

export function loadCoreData(): CoreStorageData {
  try {
    const raw = localStorage.getItem(CORE_STORAGE_KEY);
    if (!raw) {
      const initial: CoreStorageData = {
        products: createSeedProducts(),
        bills: [],
        stockLogs: [],
        settings: { ...DEFAULT_SETTINGS },
        heldBills: [],
      };
      saveCoreData(initial);
      return initial;
    }

    const parsed = JSON.parse(raw) as Partial<CoreStorageData>;
    const savedSettings: Partial<ShopSettings> = parsed.settings ?? {};
    const mergedSettings: ShopSettings = {
      ...DEFAULT_SETTINGS,
      ...savedSettings,
      shopId: (savedSettings.shopId || '').trim() || DEFAULT_ENV_SHOP_ID,
    };

    return {
      products: Array.isArray(parsed.products) ? parsed.products : createSeedProducts(),
      bills: Array.isArray(parsed.bills) ? parsed.bills : [],
      stockLogs: Array.isArray(parsed.stockLogs) ? parsed.stockLogs : [],
      settings: mergedSettings,
      heldBills: Array.isArray(parsed.heldBills) ? parsed.heldBills : [],
    };
  } catch {
    return {
      products: createSeedProducts(),
      bills: [],
      stockLogs: [],
      settings: { ...DEFAULT_SETTINGS },
      heldBills: [],
    };
  }
}

export function saveCoreData(data: CoreStorageData): void {
  try {
    localStorage.setItem(CORE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function loadKhataData(): KhataStorageData {
  try {
    const raw = localStorage.getItem(KHATA_STORAGE_KEY);
    if (!raw) {
      return { customers: [], khataEntries: [] };
    }
    const parsed = JSON.parse(raw) as Partial<KhataStorageData>;
    return {
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      khataEntries: Array.isArray(parsed.khataEntries) ? parsed.khataEntries : [],
    };
  } catch {
    return { customers: [], khataEntries: [] };
  }
}

export function saveKhataData(data: KhataStorageData): void {
  try {
    localStorage.setItem(KHATA_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}
