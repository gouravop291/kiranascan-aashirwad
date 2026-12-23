import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth, signInAnonymously } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  Firestore,
  getDocs,
  getFirestore,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { Bill, Customer, KhataEntry, Product, StockLog } from '../types';

export interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
}

function getFirebaseConfig(): FirebaseEnvConfig | null {
  const apiKey = (import.meta.env.VITE_FIREBASE_API_KEY || '').trim();
  const authDomain = (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '').trim();
  const projectId = (import.meta.env.VITE_FIREBASE_PROJECT_ID || '').trim();
  const appId = (import.meta.env.VITE_FIREBASE_APP_ID || '').trim();

  if (!apiKey || !authDomain || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    appId,
    storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '').trim() || undefined,
    messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim() || undefined,
    measurementId: (import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || '').trim() || undefined,
  };
}

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let authReadyPromise: Promise<boolean> | null = null;

export function isFirebaseConfigured(): boolean {
  return getFirebaseConfig() !== null;
}

function sanitizeDocId(id: string): string {
  return id.replace(/[\/#?[\]*]/g, '_').trim() || 'item';
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      clean[k] = v;
    }
  }
  return clean;
}

export async function initFirebaseCloud(): Promise<boolean> {
  const config = getFirebaseConfig();
  if (!config) return false;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;

  try {
    if (!appInstance) {
      appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(config);
      dbInstance = getFirestore(appInstance);
      authInstance = getAuth(appInstance);
    }

    if (!authReadyPromise && authInstance) {
      authReadyPromise = (async () => {
        try {
          if (!authInstance?.currentUser) {
            await signInAnonymously(authInstance!);
          }
          return true;
        } catch {
          // Allow Firestore access even if Anonymous Auth is disabled in console
          return true;
        }
      })();
    }

    if (authReadyPromise) {
      await authReadyPromise;
    }

    return dbInstance !== null;
  } catch {
    return false;
  }
}

export interface CloudSnapshot {
  products: Product[];
  bills: Bill[];
  customers: Customer[];
  khataEntries: KhataEntry[];
  stockLogs: StockLog[];
}

export async function pullShopDataFromCloud(shopId: string): Promise<CloudSnapshot | null> {
  const ready = await initFirebaseCloud();
  if (!ready || !dbInstance) return null;

  const safeShopId = sanitizeDocId(shopId);
  try {
    const [prodSnap, billSnap, custSnap, khataSnap, logSnap] = await Promise.all([
      getDocs(collection(dbInstance, 'shops', safeShopId, 'products')),
      getDocs(collection(dbInstance, 'shops', safeShopId, 'bills')),
      getDocs(collection(dbInstance, 'shops', safeShopId, 'customers')),
      getDocs(collection(dbInstance, 'shops', safeShopId, 'khataEntries')),
      getDocs(collection(dbInstance, 'shops', safeShopId, 'stockLogs')),
    ]);

    return {
      products: prodSnap.docs.map((d) => d.data() as Product),
      bills: billSnap.docs.map((d) => d.data() as Bill),
      customers: custSnap.docs.map((d) => d.data() as Customer),
      khataEntries: khataSnap.docs.map((d) => d.data() as KhataEntry),
      stockLogs: logSnap.docs.map((d) => d.data() as StockLog),
    };
  } catch {
    return null;
  }
}

export async function syncProductToCloud(shopId: string, product: Product): Promise<boolean> {
  const ready = await initFirebaseCloud();
  if (!ready || !dbInstance) return false;
  try {
    const ref = doc(
      dbInstance,
      'shops',
      sanitizeDocId(shopId),
      'products',
      sanitizeDocId(product.barcode)
    );
    await setDoc(ref, stripUndefined(product as unknown as Record<string, unknown>), { merge: true });
    return true;
  } catch {
    return false;
  }
}

export async function deleteProductFromCloud(shopId: string, barcode: string): Promise<boolean> {
  const ready = await initFirebaseCloud();
  if (!ready || !dbInstance) return false;
  try {
    const ref = doc(
      dbInstance,
      'shops',
      sanitizeDocId(shopId),
      'products',
      sanitizeDocId(barcode)
    );
    await deleteDoc(ref);
    return true;
  } catch {
    return false;
  }
}

export async function syncBillToCloud(shopId: string, bill: Bill): Promise<boolean> {
  const ready = await initFirebaseCloud();
  if (!ready || !dbInstance) return false;
  try {
    const ref = doc(dbInstance, 'shops', sanitizeDocId(shopId), 'bills', sanitizeDocId(bill.id));
    await setDoc(ref, stripUndefined(bill as unknown as Record<string, unknown>), { merge: true });
    return true;
  } catch {
    return false;
  }
}

export async function syncCustomerToCloud(shopId: string, customer: Customer): Promise<boolean> {
  const ready = await initFirebaseCloud();
  if (!ready || !dbInstance) return false;
  try {
    const ref = doc(
      dbInstance,
      'shops',
      sanitizeDocId(shopId),
      'customers',
      sanitizeDocId(customer.id)
    );
    await setDoc(ref, stripUndefined(customer as unknown as Record<string, unknown>), {
      merge: true,
    });
    return true;
  } catch {
    return false;
  }
}

export async function deleteCustomerFromCloud(shopId: string, customerId: string): Promise<boolean> {
  const ready = await initFirebaseCloud();
  if (!ready || !dbInstance) return false;
  try {
    const ref = doc(
      dbInstance,
      'shops',
      sanitizeDocId(shopId),
      'customers',
      sanitizeDocId(customerId)
    );
    await deleteDoc(ref);
    return true;
  } catch {
    return false;
  }
}

export async function syncKhataEntryToCloud(shopId: string, entry: KhataEntry): Promise<boolean> {
  const ready = await initFirebaseCloud();
  if (!ready || !dbInstance) return false;
  try {
    const ref = doc(
      dbInstance,
      'shops',
      sanitizeDocId(shopId),
      'khataEntries',
      sanitizeDocId(entry.id)
    );
    await setDoc(ref, stripUndefined(entry as unknown as Record<string, unknown>), { merge: true });
    return true;
  } catch {
    return false;
  }
}

export async function syncStockLogToCloud(shopId: string, log: StockLog): Promise<boolean> {
  const ready = await initFirebaseCloud();
  if (!ready || !dbInstance) return false;
  try {
    const ref = doc(
      dbInstance,
      'shops',
      sanitizeDocId(shopId),
      'stockLogs',
      sanitizeDocId(log.id)
    );
    await setDoc(ref, stripUndefined(log as unknown as Record<string, unknown>), { merge: true });
    return true;
  } catch {
    return false;
  }
}

export async function pushAllToCloud(shopId: string, snapshot: CloudSnapshot): Promise<boolean> {
  const ready = await initFirebaseCloud();
  if (!ready || !dbInstance) return false;

  const safeShopId = sanitizeDocId(shopId);
  try {
    const operations: Array<{ col: string; id: string; data: Record<string, unknown> }> = [
      ...snapshot.products.map((p) => ({
        col: 'products',
        id: sanitizeDocId(p.barcode),
        data: stripUndefined(p as unknown as Record<string, unknown>),
      })),
      ...snapshot.bills.map((b) => ({
        col: 'bills',
        id: sanitizeDocId(b.id),
        data: stripUndefined(b as unknown as Record<string, unknown>),
      })),
      ...snapshot.customers.map((c) => ({
        col: 'customers',
        id: sanitizeDocId(c.id),
        data: stripUndefined(c as unknown as Record<string, unknown>),
      })),
      ...snapshot.khataEntries.map((k) => ({
        col: 'khataEntries',
        id: sanitizeDocId(k.id),
        data: stripUndefined(k as unknown as Record<string, unknown>),
      })),
      ...snapshot.stockLogs.map((l) => ({
        col: 'stockLogs',
        id: sanitizeDocId(l.id),
        data: stripUndefined(l as unknown as Record<string, unknown>),
      })),
    ];

    const chunkSize = 400;
    for (let i = 0; i < operations.length; i += chunkSize) {
      const batch = writeBatch(dbInstance);
      const chunk = operations.slice(i, i + chunkSize);
      for (const op of chunk) {
        const ref = doc(dbInstance, 'shops', safeShopId, op.col, op.id);
        batch.set(ref, op.data, { merge: true });
      }
      await batch.commit();
    }
    return true;
  } catch {
    return false;
  }
}
