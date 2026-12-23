import { Bill, Customer, Product, ShopSettings } from '../types';
import { formatDateDisplay, formatDateTime, formatINR, normalizeIndianPhone } from './format';

function buildWhatsAppUrl(text: string, phone?: string): string {
  const normalized = normalizeIndianPhone(phone);
  const encoded = encodeURIComponent(text);
  return normalized ? `https://wa.me/${normalized}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildBillWhatsAppUrl(
  bill: Bill,
  settings: ShopSettings,
  customer?: Customer
): string {
  const isHinglish = settings.language === 'hinglish';
  const shop = settings.shopName || 'Aashirwad Kirana';

  const statusText =
    bill.paymentMode === 'cash'
      ? isHinglish
        ? 'Paid (Cash)'
        : 'Paid via Cash'
      : bill.paymentMode === 'upi'
        ? isHinglish
          ? 'Paid (UPI)'
          : 'Paid via UPI'
        : isHinglish
          ? 'Udhaar / Khata mein joda gaya'
          : 'Added to Udhaar / Khata';

  const itemLines = bill.items.map((item, idx) => {
    const qtyLabel = item.isLoose && item.weightLabel ? ` (${item.weightLabel})` : ` x${item.qty}`;
    const lineTotal = item.isLoose ? item.price : item.price * item.qty;
    return `${idx + 1}. ${item.name}${qtyLabel} — ${formatINR(lineTotal)}`;
  });

  const lines: string[] = [
    `Namaste from *${shop}* 🙏`,
    `Date: ${formatDateTime(bill.createdAt)}`,
    customer ? `Customer: ${customer.name}` : '',
    '------------------------',
    ...itemLines,
    '------------------------',
    `*Total: ${formatINR(bill.total)}*`,
    `Status: ${statusText}`,
  ].filter(Boolean);

  if (settings.upiId.trim()) {
    lines.push(
      isHinglish
        ? `UPI Payment ID: ${settings.upiId.trim()}`
        : `Pay via UPI: ${settings.upiId.trim()}`
    );
  }

  lines.push(
    isHinglish
      ? `Dhanyavaad! Dobara padharein — ${shop}`
      : `Thank you for shopping with ${shop}!`
  );

  return buildWhatsAppUrl(lines.join('\n'), customer?.phone);
}

export function buildDistributorOrderWhatsAppUrl(
  lowStockProducts: Product[],
  settings: ShopSettings
): string {
  const isHinglish = settings.language === 'hinglish';
  const shop = settings.shopName || 'Aashirwad Kirana';

  const header = isHinglish
    ? `Namaste, *${shop}* ke liye yeh maal chahiye:`
    : `Hello, please send the following restock items for *${shop}*:`;

  const items = lowStockProducts.map((p) =>
    isHinglish ? `- ${p.name} (Baki: ${p.stock})` : `- ${p.name} (Left: ${p.stock})`
  );

  const footer = settings.shopPhone.trim()
    ? `\nContact: ${settings.shopPhone.trim()}`
    : '';

  return buildWhatsAppUrl(`${header}\n${items.join('\n')}${footer}`);
}

export function buildUdhaarReminderWhatsAppUrl(
  customer: Customer,
  settings: ShopSettings
): string {
  const isHinglish = settings.language === 'hinglish';
  const shop = settings.shopName || 'Aashirwad Kirana';
  const amount = formatINR(customer.balance);

  const lines: string[] = isHinglish
    ? [
        `Namaste ${customer.name} ji 🙏`,
        `*${shop}* se vinamra yaad-dilani hai ki aapka kul Udhaar balance *${amount}* baki hai.`,
        settings.upiId.trim()
          ? `Aap UPI se bhi bhugtan kar sakte hain: *${settings.upiId.trim()}*`
          : '',
        `Kripya suvidha anusar bhugtan kar dein. Dhanyavaad!`,
      ]
    : [
        `Namaste ${customer.name} ji 🙏`,
        `This is a polite payment reminder from *${shop}*. Your current pending Udhaar balance is *${amount}*.`,
        settings.upiId.trim() ? `You can pay easily via UPI: *${settings.upiId.trim()}*` : '',
        `Thank you for your continued patronage!`,
      ];

  return buildWhatsAppUrl(lines.filter(Boolean).join('\n'), customer.phone);
}

export interface DailyReportSummary {
  dateKey: string;
  revenue: number;
  billCount: number;
  cashTotal: number;
  upiTotal: number;
  udhaarTotal: number;
  udhaarCollected: number;
  unitsSold: number;
  stockAdded: number;
  topItems: { name: string; qty: number }[];
  lowStockCount: number;
  outOfStockCount: number;
}

export function buildDailyReportWhatsAppUrl(
  summary: DailyReportSummary,
  settings: ShopSettings
): string {
  const isHinglish = settings.language === 'hinglish';
  const shop = settings.shopName || 'Aashirwad Kirana';
  const dateStr = formatDateDisplay(summary.dateKey);

  const topLines =
    summary.topItems.length > 0
      ? summary.topItems.map((t, i) => `${i + 1}. ${t.name} (${t.qty})`).join('\n')
      : isHinglish
        ? 'Koi bikri nahi hui'
        : 'No items sold';

  const lines = isHinglish
    ? [
        `*${shop} — Daily Report (${dateStr})*`,
        `Kul Bikri: *${formatINR(summary.revenue)}* (${summary.billCount} bills)`,
        `Cash: ${formatINR(summary.cashTotal)} | UPI: ${formatINR(summary.upiTotal)} | Udhaar: ${formatINR(summary.udhaarTotal)}`,
        `Udhaar Vasooli: ${formatINR(summary.udhaarCollected)}`,
        '------------------------',
        `Units Sold: ${summary.unitsSold} | Restock Added: ${summary.stockAdded}`,
        `Low Stock: ${summary.lowStockCount} | Out of Stock: ${summary.outOfStockCount}`,
        `*Top Fast-Moving Items:*`,
        topLines,
      ]
    : [
        `*${shop} — Daily Report (${dateStr})*`,
        `Total Revenue: *${formatINR(summary.revenue)}* (${summary.billCount} bills)`,
        `Cash: ${formatINR(summary.cashTotal)} | UPI: ${formatINR(summary.upiTotal)} | Udhaar: ${formatINR(summary.udhaarTotal)}`,
        `Udhaar Collected: ${formatINR(summary.udhaarCollected)}`,
        '------------------------',
        `Units Sold: ${summary.unitsSold} | Restock Added: ${summary.stockAdded}`,
        `Low Stock: ${summary.lowStockCount} | Out of Stock: ${summary.outOfStockCount}`,
        `*Top Fast-Moving Items:*`,
        topLines,
      ];

  return buildWhatsAppUrl(lines.join('\n'));
}
