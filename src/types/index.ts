export type PaymentMode = 'cash' | 'upi' | 'udhaar';
export type Language = 'hinglish' | 'english';
export type SyncStatus = 'synced' | 'syncing' | 'offline';
export type TabId = 'scan' | 'stock' | 'khata' | 'reports';

export interface Product {
  barcode: string;
  name: string;
  price: number;
  stock: number;
  lowStockAlert: number;
  trackStock: boolean;
  category?: string;
  updatedAt: number;
}

export interface BillItem {
  barcode?: string;
  name: string;
  price: number;
  qty: number;
  isLoose?: boolean;
  weightLabel?: string;
}

export interface Bill {
  id: string;
  items: BillItem[];
  total: number;
  paymentMode: PaymentMode;
  customerId?: string;
  cashReceived?: number;
  changeGiven?: number;
  createdAt: number;
}

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  balance: number;
  createdAt: number;
  updatedAt: number;
}

export interface KhataEntry {
  id: string;
  customerId: string;
  type: 'credit' | 'payment';
  amount: number;
  note: string;
  billId?: string;
  createdAt: number;
}

export interface StockLog {
  id: string;
  barcode: string;
  name: string;
  delta: number;
  reason: 'sale' | 'restock' | 'manual';
  createdAt: number;
}

export interface HeldBill {
  id: string;
  label: string;
  items: BillItem[];
  createdAt: number;
}

export interface ShopSettings {
  shopName: string;
  shopPhone: string;
  upiId: string;
  defaultLowStockAlert: number;
  shopId: string;
  language: Language;
}

export interface ToastMessage {
  id: string;
  message: string;
  variant: 'success' | 'warning' | 'error' | 'info';
}

export interface BackupPayload {
  version: number;
  exportedAt: number;
  products: Product[];
  bills: Bill[];
  customers: Customer[];
  khataEntries: KhataEntry[];
  stockLogs: StockLog[];
  settings: ShopSettings;
}
