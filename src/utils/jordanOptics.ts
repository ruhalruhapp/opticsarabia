import type {
  B2BOrderStatus,
  Language,
  OrderStatus,
  Shop,
  StructuredAddress,
} from '../types/optics.ts';

export const JORDAN_VAT_RATE = 0.16;

export function roundJOD(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Number(value.toFixed(3));
}

export function formatJOD(value: number, lang: Language = 'en'): string {
  const num = roundJOD(value).toFixed(3);
  return lang === 'ar' ? `${num} د.أ` : `${num} JOD`;
}

export function computeOrderFinancials(params: {
  subtotal: number;
  shippingCost: number;
  discountAmount?: number;
  commissionRate?: number;
  taxRate?: number;
}): {
  subtotal: number;
  discountAmount: number;
  netSubtotal: number;
  taxRate: number;
  taxableAmount: number;
  taxAmount: number;
  shippingCost: number;
  totalAmount: number;
  commissionRate: number;
  commissionAmount: number;
} {
  const subtotal = roundJOD(Math.max(0, params.subtotal));
  const rawDiscount = roundJOD(Math.max(0, params.discountAmount ?? 0));
  const discountAmount = Math.min(subtotal, rawDiscount);
  const netSubtotal = roundJOD(Math.max(0, subtotal - discountAmount));
  const taxRate = params.taxRate ?? JORDAN_VAT_RATE;
  // Jordan retail eyewear prices include 16% ISTD sales tax; extract net base & VAT transparently
  const taxableAmount = roundJOD(netSubtotal / (1 + taxRate));
  const taxAmount = roundJOD(netSubtotal - taxableAmount);
  const shippingCost = roundJOD(Math.max(0, params.shippingCost));
  const totalAmount = roundJOD(netSubtotal + shippingCost);
  const commissionRate = params.commissionRate ?? 10;
  const commissionAmount = roundJOD((netSubtotal * commissionRate) / 100);

  return {
    subtotal,
    discountAmount,
    netSubtotal,
    taxRate,
    taxableAmount,
    taxAmount,
    shippingCost,
    totalAmount,
    commissionRate,
    commissionAmount,
  };
}

export function evaluatePromoCode(
  code: string,
  subtotal: number
): { valid: boolean; code: string; discountAmount: number; labelEn: string; labelAr: string } {
  const normalized = code.trim().toUpperCase();
  if (!normalized) {
    return { valid: false, code: '', discountAmount: 0, labelEn: '', labelAr: '' };
  }
  if (normalized === 'OPTI10') {
    const discountAmount = Math.min(25, roundJOD(subtotal * 0.1));
    return {
      valid: discountAmount > 0,
      code: 'OPTI10',
      discountAmount,
      labelEn: '10% Optical Launch Discount (up to 25.000 JOD)',
      labelAr: 'خصم الإطلاق البصري ١٠٪ (حتى ٢٥.٠٠٠ د.أ)',
    };
  }
  if (normalized === 'AMMAN5' && subtotal >= 40) {
    return {
      valid: true,
      code: 'AMMAN5',
      discountAmount: 5,
      labelEn: '5.000 JOD Amman Express Privilege',
      labelAr: 'خصم ٥.٠٠٠ د.أ لتوصيل عمّان',
    };
  }
  return {
    valid: false,
    code: normalized,
    discountAmount: 0,
    labelEn: 'Invalid or minimum spend not reached (try OPTI10 or AMMAN5)',
    labelAr: 'الرمز غير صالح أو لم يبلغ الحد الأدنى (جرّب OPTI10 أو AMMAN5)',
  };
}

export function normalizeArabicSearch(input: string): string {
  if (!input) return '';
  return input
    .normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip tashkeel & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function containsNormalizedQuery(haystack: string, rawQuery: string): boolean {
  const q = normalizeArabicSearch(rawQuery);
  if (!q) return true;
  const normalizedHaystack = normalizeArabicSearch(haystack);
  if (normalizedHaystack.includes(q)) return true;
  // Also match when user searches with or without Arabic definite article "ال"
  const qNoAl = q.replace(/\bال/g, '');
  const hNoAl = normalizedHaystack.replace(/\bال/g, '');
  return Boolean(qNoAl) && hNoAl.includes(qNoAl);
}

export function normalizeJordanPhone(raw: string): string {
  const cleaned = normalizeArabicSearch(raw).replace(/[\s\-()]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+962')) return cleaned;
  if (cleaned.startsWith('00962')) return `+962${cleaned.slice(5)}`;
  if (cleaned.startsWith('962')) return `+${cleaned}`;
  if (cleaned.startsWith('07') && cleaned.length === 10) return `+962${cleaned.slice(1)}`;
  if (cleaned.startsWith('7') && cleaned.length === 9) return `+962${cleaned}`;
  if (cleaned.startsWith('0') && cleaned.length === 9) return `+962${cleaned.slice(1)}`;
  return raw.trim();
}

export function isValidJordanPhone(raw: string): boolean {
  const norm = normalizeJordanPhone(raw);
  // Matches Jordan mobile +9627[789]xxxxxxx (12 chars + plus = 13) or landline +962[2356]xxxxxxx
  return /^\+962(7[789]\d{7}|[2356]\d{7})$/.test(norm);
}

export function formatAmmanDateTime(value: unknown, lang: Language = 'en'): string {
  if (!value) return '—';
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  } else if (typeof value === 'object' && value !== null && 'seconds' in value) {
    const secs = (value as { seconds?: number }).seconds;
    if (typeof secs === 'number') date = new Date(secs * 1000);
  }
  if (!date) return String(value);
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-JO' : 'en-GB', {
    timeZone: 'Asia/Amman',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatStructuredAddress(addr: StructuredAddress, lang: Language = 'en'): string {
  const parts = [
    addr.area?.trim(),
    addr.street?.trim(),
    addr.building?.trim()
      ? lang === 'ar'
        ? `بناية ${addr.building.trim()}`
        : `Bldg ${addr.building.trim()}`
      : '',
    addr.floor?.trim()
      ? lang === 'ar'
        ? `طابق ${addr.floor.trim()}`
        : `Floor ${addr.floor.trim()}`
      : '',
    addr.landmark?.trim()
      ? lang === 'ar'
        ? `قرب ${addr.landmark.trim()}`
        : `Near ${addr.landmark.trim()}`
      : '',
  ].filter(Boolean);
  return parts.join(', ');
}

export function createIdempotencyKey(prefix: string, discriminator: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanDisc = discriminator.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
  return `${cleanPrefix}_${cleanDisc}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export function isBusinessApproved(shop?: Pick<Shop, 'isActive' | 'isVerified' | 'verificationStatus'> | null): boolean {
  if (!shop) return false;
  if (!shop.isActive) return false;
  if (
    shop.verificationStatus === 'suspended' ||
    shop.verificationStatus === 'revoked' ||
    shop.verificationStatus === 'rejected'
  ) {
    return false;
  }
  return Boolean(
    shop.isVerified ||
      shop.verificationStatus === 'verified' ||
      shop.verificationStatus === 'approved'
  );
}

export const ALLOWED_RETAIL_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'preparing', 'processing', 'cancelled', 'failed'],
  confirmed: ['preparing', 'processing', 'shipped', 'cancelled'],
  preparing: ['processing', 'shipped', 'cancelled'],
  processing: ['shipped', 'out_for_delivery', 'delivered', 'cancelled'],
  shipped: ['out_for_delivery', 'delivered', 'return_requested', 'failed'],
  out_for_delivery: ['delivered', 'return_requested', 'failed'],
  delivered: ['completed', 'return_requested', 'returned', 'refunded'],
  completed: ['return_requested', 'returned', 'refunded'],
  return_requested: ['returned', 'refunded', 'completed'],
  returned: ['refunded'],
  refunded: [],
  cancelled: [],
  failed: ['pending', 'cancelled'],
};

export const ALLOWED_B2B_TRANSITIONS: Record<B2BOrderStatus, B2BOrderStatus[]> = {
  pending: [
    'pending_supplier_confirmation',
    'confirmed',
    'rejected',
    'cancelled_by_buyer',
    'cancelled_by_supplier',
    'cancelled',
  ],
  pending_supplier_confirmation: [
    'confirmed',
    'rejected',
    'cancelled_by_buyer',
    'cancelled_by_supplier',
    'cancelled',
  ],
  confirmed: ['preparing', 'dispatched', 'cancelled_by_buyer', 'cancelled_by_supplier', 'cancelled'],
  preparing: ['dispatched', 'cancelled_by_supplier', 'cancelled'],
  dispatched: ['delivered', 'received', 'return_requested'],
  delivered: ['received', 'completed', 'return_requested', 'returned'],
  received: ['completed', 'return_requested', 'returned'],
  completed: ['return_requested', 'returned'],
  return_requested: ['returned', 'completed'],
  returned: [],
  rejected: [],
  cancelled: [],
  cancelled_by_buyer: [],
  cancelled_by_supplier: [],
};

export function canTransitionRetailStatus(from: OrderStatus, to: OrderStatus): boolean {
  if (from === to) return true;
  return (ALLOWED_RETAIL_TRANSITIONS[from] || []).includes(to);
}

export function canTransitionB2BStatus(from: B2BOrderStatus, to: B2BOrderStatus): boolean {
  if (from === to) return true;
  return (ALLOWED_B2B_TRANSITIONS[from] || []).includes(to);
}

export function getRetailStatusLabel(status: OrderStatus, lang: Language): string {
  const labels: Record<OrderStatus, { en: string; ar: string }> = {
    pending: { en: 'Pending', ar: 'قيد الانتظار' },
    confirmed: { en: 'Confirmed', ar: 'مؤكد' },
    preparing: { en: 'Preparing Lenses', ar: 'تجهيز العدسات' },
    processing: { en: 'Lab Processing', ar: 'قيد التجهيز' },
    shipped: { en: 'Shipped', ar: 'تم الشحن' },
    out_for_delivery: { en: 'Out for Delivery', ar: 'قيد التوصيل مع المندوب' },
    delivered: { en: 'Delivered', ar: 'تم التسليم' },
    completed: { en: 'Completed', ar: 'مكتمل' },
    return_requested: { en: 'Return Requested', ar: 'طلب إرجاع' },
    returned: { en: 'Returned', ar: 'مرتجع' },
    refunded: { en: 'Refunded', ar: 'مسترد' },
    cancelled: { en: 'Cancelled', ar: 'ملغي' },
    failed: { en: 'Failed', ar: 'فشل' },
  };
  return labels[status]?.[lang] || status;
}

export function getB2BStatusLabel(status: B2BOrderStatus, lang: Language): string {
  const labels: Record<B2BOrderStatus, { en: string; ar: string }> = {
    pending: { en: 'Pending', ar: 'معلق' },
    pending_supplier_confirmation: { en: 'Awaiting Supplier', ar: 'بانتظار المورد' },
    confirmed: { en: 'Confirmed', ar: 'مؤكد' },
    preparing: { en: 'Picking Stock', ar: 'تجهيز الشحنة' },
    dispatched: { en: 'Dispatched', ar: 'تم الإرسال' },
    delivered: { en: 'Delivered', ar: 'تم الوصول' },
    received: { en: 'Received at Shop', ar: 'تم الاستلام بالمحل' },
    completed: { en: 'Completed', ar: 'مكتمل' },
    rejected: { en: 'Rejected', ar: 'مرفوض' },
    cancelled: { en: 'Cancelled', ar: 'ملغي' },
    cancelled_by_buyer: { en: 'Cancelled by Buyer', ar: 'ملغي من المشتري' },
    cancelled_by_supplier: { en: 'Cancelled by Supplier', ar: 'ملغي من المورد' },
    return_requested: { en: 'Return Requested', ar: 'طلب إرجاع' },
    returned: { en: 'Returned', ar: 'مرتجع' },
  };
  return labels[status]?.[lang] || status;
}
