# KiranaScan — Aashirwad Kirana

Offline-first Progressive Web App (PWA) for **Aashirwad Kirana** turning an Android phone's rear camera into a barcode scanner, billing counter, stock checker, and customer Udhaar (Khata) ledger—with optional zero-cost Firebase Firestore cloud sync.

## Quick Setup

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Firebase Cloud Sync (`.env`)

The `.env` file is pre-configured with your Firebase project and `VITE_FIREBASE_SHOP_ID`. If deploying to Vercel or Netlify, add these environment variables in your project settings:

```env
VITE_FIREBASE_API_KEY=AIzaSyDB0kt1_IuErqezWhcAMoLRJ5zMpqQRyHg
VITE_FIREBASE_AUTH_DOMAIN=kirnaa.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=kirnaa
VITE_FIREBASE_APP_ID=1:214611321540:web:73766553cee424e2f51f91
VITE_FIREBASE_SHOP_ID=aashirwad-kirana
```

> **Firestore Setup Note:** In Firebase Console, enable **Firestore Database** and **Authentication → Anonymous Sign-In**. Data is stored as lightweight JSON under `shops/{shopId}/products`, `bills`, `customers`, `khataEntries`, and `stockLogs`. If offline or env vars are missing, the app runs seamlessly in Local Mode using `localStorage`.

## Core Features

- **ScanTab:** Rear-camera EAN-13/EAN-8/UPC-A/Code-128 scanner with Billing Mode & Stock Check/Restock Mode, torch toggle, beep + vibrate, 1.2s duplicate cooldown, and manual barcode entry.
- **Billing & Checkout:** Sticky cart bar, Hold Bill (park & restore carts), Loose-Item Calculator (by weight or ₹), Cash/UPI/Udhaar checkout, auto stock deduction, and branded WhatsApp bills.
- **StockTab:** Low-stock & out-of-stock alerts, 1-tap WhatsApp Distributor Order, quick `- / +` adjustments, and 6 pre-seeded Indian kirana items.
- **KhataTab:** Customer Udhaar ledger with Receive ₹ payments, WhatsApp payment reminders with UPI ID, passbook timeline, and Add Old Udhaar.
- **ReportsTab:** Daily sales & stock report, Top 5 fast-moving items, WhatsApp daily summary, Print/Save PDF (`@media print`), and 1-tap JSON Backup Export/Import.
