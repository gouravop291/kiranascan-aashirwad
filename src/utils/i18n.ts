import { Language } from '../types';

export interface Translations {
  tabs: {
    scan: string;
    stock: string;
    khata: string;
    reports: string;
  };
  cloud: {
    synced: string;
    syncing: string;
    offline: string;
  };
  scan: {
    billingMode: string;
    restockMode: string;
    restockTip: string;
    manualPlaceholder: string;
    addBtn: string;
    checkout: string;
    holdBill: string;
    looseItem: string;
    torchOn: string;
    torchOff: string;
    cameraUnavailable: string;
    retryCamera: string;
  };
  stock: {
    needsRestock: string;
    sendOrder: string;
    totalProducts: string;
    lowStock: string;
    outOfStock: string;
    all: string;
    addItem: string;
    searchPlaceholder: string;
  };
  khata: {
    totalPending: string;
    customersWithDue: string;
    receiveMoney: string;
    remind: string;
    settled: string;
    addOldUdhaar: string;
    newCustomer: string;
    all: string;
    dueOnly: string;
    highestDue: string;
    searchPlaceholder: string;
  };
  reports: {
    totalRevenue: string;
    billsCount: string;
    udhaarCollected: string;
    dailyStockReport: string;
    unitsSold: string;
    stockAdded: string;
    topFastMoving: string;
    shareReport: string;
    printPdf: string;
    pastBills: string;
    backupTitle: string;
    exportJson: string;
    importJson: string;
  };
}

const HINGLISH: Translations = {
  tabs: {
    scan: 'Scan',
    stock: 'Stock',
    khata: 'Khata',
    reports: 'Reports',
  },
  cloud: {
    synced: 'Cloud Synced',
    syncing: 'Syncing...',
    offline: 'Offline — Local Mode',
  },
  scan: {
    billingMode: 'Billing Mode',
    restockMode: 'Stock Check / Restock',
    restockTip: 'Same product shares one barcode — scan once and add the whole box quantity.',
    manualPlaceholder: 'Barcode number type karein...',
    addBtn: 'Go',
    checkout: 'Bill Banayein',
    holdBill: 'Hold',
    looseItem: '+ Loose',
    torchOn: 'Flash On',
    torchOff: 'Flash Off',
    cameraUnavailable: 'Camera permission nahi mili ya camera available nahi hai.',
    retryCamera: 'Camera Dobara Chalu Karein',
  },
  stock: {
    needsRestock: 'Aaj Maal Mangwana Hai (Needs Restock)',
    sendOrder: 'Distributor Order (WhatsApp)',
    totalProducts: 'Total Items',
    lowStock: 'Kam Stock',
    outOfStock: 'Khatam',
    all: 'Sabhi',
    addItem: '+ Naya Item',
    searchPlaceholder: 'Item ya barcode khojein...',
  },
  khata: {
    totalPending: 'Total Market Udhaar Baki',
    customersWithDue: 'Baki Grahak',
    receiveMoney: 'Jama ₹',
    remind: 'Yaad Dilayein',
    settled: 'Clear',
    addOldUdhaar: '+ Purana Udhaar',
    newCustomer: '+ Naya Grahak',
    all: 'Sabhi',
    dueOnly: 'Sirf Baki (> ₹0)',
    highestDue: 'Sabse Zyada Baki',
    searchPlaceholder: 'Grahak ka naam ya phone...',
  },
  reports: {
    totalRevenue: 'Kul Bikri (Revenue)',
    billsCount: 'Total Bills',
    udhaarCollected: 'Udhaar Vasooli',
    dailyStockReport: 'Daily Stock Report',
    unitsSold: 'Aaj Bika (Units)',
    stockAdded: 'Aaj Aaya (Restock)',
    topFastMoving: 'Top 5 Fast-Moving Items',
    shareReport: 'WhatsApp Report Bhejein',
    printPdf: 'Print / Save PDF',
    pastBills: 'Aaj Ke Bills',
    backupTitle: 'Data Backup (JSON)',
    exportJson: 'Export Backup',
    importJson: 'Import Backup',
  },
};

const ENGLISH: Translations = {
  tabs: {
    scan: 'Scan',
    stock: 'Stock',
    khata: 'Khata',
    reports: 'Reports',
  },
  cloud: {
    synced: 'Cloud Synced',
    syncing: 'Syncing...',
    offline: 'Offline — Local Mode',
  },
  scan: {
    billingMode: 'Billing Mode',
    restockMode: 'Stock Check / Restock',
    restockTip: 'Same product shares one barcode — scan once and add the whole box quantity.',
    manualPlaceholder: 'Enter barcode manually...',
    addBtn: 'Go',
    checkout: 'Checkout',
    holdBill: 'Hold',
    looseItem: '+ Loose',
    torchOn: 'Flash On',
    torchOff: 'Flash Off',
    cameraUnavailable: 'Camera permission denied or camera unavailable on this device.',
    retryCamera: 'Retry Camera',
  },
  stock: {
    needsRestock: 'Needs Restock Today',
    sendOrder: 'Send Distributor Order (WhatsApp)',
    totalProducts: 'Total Products',
    lowStock: 'Low Stock',
    outOfStock: 'Out of Stock',
    all: 'All',
    addItem: '+ Add Item',
    searchPlaceholder: 'Search product or barcode...',
  },
  khata: {
    totalPending: 'Total Market Udhaar Pending',
    customersWithDue: 'Customers with Due',
    receiveMoney: 'Receive ₹',
    remind: 'Remind',
    settled: 'Settled',
    addOldUdhaar: '+ Add Old Udhaar',
    newCustomer: '+ New Customer',
    all: 'All',
    dueOnly: 'Due Only (> ₹0)',
    highestDue: 'Highest Due',
    searchPlaceholder: 'Search customer name or phone...',
  },
  reports: {
    totalRevenue: 'Total Revenue',
    billsCount: 'Bill Count',
    udhaarCollected: 'Udhaar Collected',
    dailyStockReport: 'Daily Stock Report',
    unitsSold: 'Units Sold Today',
    stockAdded: 'Stock Added Today',
    topFastMoving: 'Top 5 Fast-Moving Items Today',
    shareReport: 'Share Report on WhatsApp',
    printPdf: 'Print / Save PDF',
    pastBills: 'Bills History',
    backupTitle: 'JSON Backup & Restore',
    exportJson: 'Export JSON',
    importJson: 'Import JSON',
  },
};

export function getTranslations(language: Language): Translations {
  return language === 'hinglish' ? HINGLISH : ENGLISH;
}
