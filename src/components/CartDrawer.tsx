import { useState } from 'react';
import { CheckCircle2, MessageCircle, Minus, Plus, RefreshCw, ShieldCheck, Tag, Trash2, X } from 'lucide-react';
import { t } from '../data/i18n.ts';
import { JORDAN_CITIES } from '../data/seedData.ts';
import { createOrderWithCommission } from '../services/firestoreService.ts';
import {
  CartItem,
  Language,
  PaymentMethod,
  Shop,
  StructuredAddress,
  UserProfile,
} from '../types/optics.ts';
import { formatEyePowerSelectionSummary } from '../utils/eyePower.ts';
import {
  computeOrderFinancials,
  createIdempotencyKey,
  evaluatePromoCode,
  formatJOD,
  formatStructuredAddress,
  isValidJordanPhone,
  normalizeJordanPhone,
} from '../utils/jordanOptics.ts';

export const GUEST_ORDERS_STORAGE_KEY = 'opti_jordan_guest_orders_v1';

export interface SavedGuestOrderSummary {
  orderNumber: string;
  phone: string;
  lookupCode: string;
  invoiceNumber: string;
  shopName: string;
  totalAmount: number;
  createdAt: string;
}

export function getCartItemKey(
  item: Pick<CartItem, 'productId' | 'variantId' | 'eyePowerSelection'>
): string {
  return `${item.productId}::${item.variantId || 'base'}::${item.eyePowerSelection ? JSON.stringify(item.eyePowerSelection) : 'none'}`;
}

interface CartDrawerProps {
  isOpen: boolean;
  lang: Language;
  items: CartItem[];
  shops: Shop[];
  user: UserProfile | null;
  onClose: () => void;
  onUpdateQty: (
    productId: string,
    variantId: string | undefined,
    delta: number,
    cartKey?: string
  ) => void;
  onRemoveItem: (productId: string, variantId: string | undefined, cartKey?: string) => void;
  onClearShopItems: (shopId: string) => void;
  onRequestSignIn: () => void;
  onOrderCreated: () => void;
  onSubmitOrder?: (params: {
    shop: Shop;
    customerId: string;
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    customerCity: string;
    customerAddress: string;
    structuredAddress?: StructuredAddress;
    orderLocale?: Language;
    shippingMethod?: string;
    discountAmount?: number;
    promoCode?: string;
    shippingCost: number;
    idempotencyKey?: string;
    prescriptionId?: string;
    prescriptionConsent?: boolean;
    paymentMethod: PaymentMethod;
    notes?: string;
    items: CartItem[];
  }) => Promise<{ orderId: string; orderNumber: string }>;
}

export function CartDrawer({
  isOpen,
  lang,
  items,
  shops,
  user,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearShopItems,
  onRequestSignIn,
  onOrderCreated,
  onSubmitOrder,
}: CartDrawerProps) {
  const dict = t(lang);
  const shopMap = new Map(shops.map((s) => [s.id, s]));

  const [customerName, setCustomerName] = useState(user?.fullName || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '+96279');
  const [customerCity, setCustomerCity] = useState(user?.defaultAddress?.city || 'Amman');
  const [addrArea, setAddrArea] = useState(user?.defaultAddress?.area || '');
  const [addrStreet, setAddrStreet] = useState(user?.defaultAddress?.street || '');
  const [addrBuilding, setAddrBuilding] = useState(user?.defaultAddress?.building || '');
  const [addrFloor, setAddrFloor] = useState(user?.defaultAddress?.floor || '');
  const [addrLandmark, setAddrLandmark] = useState(user?.defaultAddress?.landmark || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cliq');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState<string>('');
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);
  const [rxConsent, setRxConsent] = useState(false);
  const [notes, setNotes] = useState('');
  const [submittingShopId, setSubmittingShopId] = useState<string | null>(null);
  const [guestCheckoutMode, setGuestCheckoutMode] = useState(!user);
  const [serverPreviewByShop, setServerPreviewByShop] = useState<
    Record<
      string,
      {
        subtotal: number;
        discountAmount: number;
        taxableAmount: number;
        taxAmount: number;
        shippingCost: number;
        totalAmount: number;
        shippingMethod: string;
      }
    >
  >({});
  const [previewLoadingShopId, setPreviewLoadingShopId] = useState<string | null>(null);
  const [previewNotice, setPreviewNotice] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderNumber: string;
    invoiceNumber?: string;
    lookupCode?: string;
    isGuest?: boolean;
    shop: Shop;
    total: number;
    taxAmount: number;
    paymentMethod: PaymentMethod;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const itemsByShop = new Map<string, CartItem[]>();
  for (const item of items) {
    const arr = itemsByShop.get(item.shopId) || [];
    arr.push(item);
    itemsByShop.set(item.shopId, arr);
  }

  const getShippingZone = (shop: Shop, city: string) => {
    const matched = shop.shippingZones?.find((z) => z.cities.includes(city));
    return {
      price: matched ? matched.price : 3.5,
      method: matched ? matched.name : `${city} Standard Courier`,
    };
  };

  const handleServerPriceCheck = async (shop: Shop, shopItems: CartItem[]) => {
    setPreviewNotice(null);
    setPreviewLoadingShopId(shop.id);
    try {
      const resp = await fetch('/api/orders/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shopId: shop.id,
          city: customerCity,
          promoCode: appliedPromoCode || undefined,
          items: shopItems.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
        }),
      });
      const data = (await resp.json()) as {
        error?: string;
        shippingMethod?: string;
        financials?: {
          subtotal: number;
          discountAmount: number;
          taxableAmount: number;
          taxAmount: number;
          shippingCost: number;
          totalAmount: number;
        };
      };
      if (!resp.ok || !data.financials) {
        setPreviewNotice(data.error || 'Using local catalog estimate.');
        return;
      }
      setServerPreviewByShop((prev) => ({
        ...prev,
        [shop.id]: {
          ...data.financials!,
          shippingMethod: data.shippingMethod || `${customerCity} Delivery`,
        },
      }));
      setPreviewNotice(
        lang === 'ar'
          ? 'تم التحقق من الأسعار والضريبة والشحن من الخادم.'
          : 'Server-verified pricing, VAT (16%), and shipping confirmed.'
      );
    } catch {
      setPreviewNotice(
        lang === 'ar' ? 'تم استخدام الحساب المحلي التقديري.' : 'Using offline catalog price calculation.'
      );
    } finally {
      setPreviewLoadingShopId(null);
    }
  };

  const handleCheckoutShop = async (shop: Shop, shopItems: CartItem[], asGuest = false) => {
    setErrorMsg(null);
    const useGuestFlow = asGuest || (!user && guestCheckoutMode);
    if (!user && !useGuestFlow) {
      onRequestSignIn();
      return;
    }
    const name = customerName.trim() || user?.fullName || '';
    if (!name || !isValidJordanPhone(customerPhone)) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى إدخال الاسم الكامل ورقم هاتف أردني صحيح (+9627xxxxxxxx).'
          : 'Please enter your full name and a valid Jordan phone number (+9627xxxxxxxx).'
      );
      return;
    }
    if (!addrArea.trim() || !addrStreet.trim()) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى إدخال المنطقة واسم الشارع في العنوان الأردني.'
          : 'Please complete Area and Street in your Jordanian delivery address.'
      );
      return;
    }

    const hasRxItem = shopItems.some((i) => i.eyePowerSelection?.mode === 'power');
    if (hasRxItem && !rxConsent) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى الموافقة على معالجة بيانات الوصفة الطبية وفق قانون حماية البيانات الشخصية الأردني.'
          : 'Please confirm PDPL consent to share your optical prescription with the dispensing shop.'
      );
      return;
    }

    const structuredAddress: StructuredAddress = {
      city: customerCity,
      area: addrArea.trim(),
      street: addrStreet.trim(),
      building: addrBuilding.trim() || '-',
      floor: addrFloor.trim() || undefined,
      landmark: addrLandmark.trim() || undefined,
    };
    const fullAddress = formatStructuredAddress(structuredAddress);
    const normalizedPhone = normalizeJordanPhone(customerPhone);
    const { price: shippingCost, method: shippingMethod } = getShippingZone(shop, customerCity);
    const subtotal = shopItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    const promoResult = appliedPromoCode
      ? evaluatePromoCode(appliedPromoCode, subtotal)
      : { valid: false, discountAmount: 0, code: '' };

    const financials = computeOrderFinancials({
      subtotal,
      shippingCost,
      discountAmount: promoResult.valid ? promoResult.discountAmount : 0,
      commissionRate: shop.commissionRate,
    });

    const rxSummaries = shopItems
      .map((i) => {
        const s = formatEyePowerSelectionSummary(i.eyePowerSelection, 'en');
        return s ? `${i.nameEn}: ${s}` : null;
      })
      .filter(Boolean);
    const combinedNotes = [notes.trim(), ...rxSummaries].filter(Boolean).join(' | ').slice(0, 950);
    const linkedRxId = shopItems.find((i) => i.eyePowerSelection?.prescriptionId)?.eyePowerSelection
      ?.prescriptionId;

    const normalizedItems: CartItem[] = shopItems.map((i) => ({
      ...i,
      attributesSnapshot: {
        ...(i.attributesSnapshot || {}),
        ...(i.eyePowerSelection ? { eyePowerSelection: i.eyePowerSelection } : {}),
      },
    }));

    setSubmittingShopId(shop.id);
    try {
      if (useGuestFlow) {
        const idemKey = createIdempotencyKey('gst', `${shop.id}_${normalizedPhone.replace(/\D/g, '')}`);
        const resp = await fetch('/api/orders/guest-checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            shopId: shop.id,
            customerName: name,
            customerPhone: normalizedPhone,
            customerCity,
            structuredAddress,
            paymentMethod,
            promoCode: promoResult.valid ? promoResult.code : undefined,
            prescriptionConsent: hasRxItem ? rxConsent : undefined,
            hasRxItem,
            idempotencyKey: idemKey,
            items: shopItems.map((i) => ({
              productId: i.productId,
              variantId: i.variantId,
              quantity: i.quantity,
            })),
          }),
        });
        const data = (await resp.json()) as {
          error?: string;
          order?: {
            orderNumber: string;
            invoiceNumber: string;
            lookupCode: string;
            totalAmount: number;
            taxAmount: number;
            createdAt: string;
          };
        };
        if (!resp.ok || !data.order) {
          throw new Error(data.error || 'Guest checkout failed.');
        }

        try {
          const existingRaw = window.localStorage.getItem(GUEST_ORDERS_STORAGE_KEY);
          const existingList: SavedGuestOrderSummary[] = existingRaw
            ? (JSON.parse(existingRaw) as SavedGuestOrderSummary[])
            : [];
          const nextEntry: SavedGuestOrderSummary = {
            orderNumber: data.order.orderNumber,
            phone: normalizedPhone,
            lookupCode: data.order.lookupCode,
            invoiceNumber: data.order.invoiceNumber,
            shopName: lang === 'ar' ? shop.nameAr : shop.nameEn,
            totalAmount: data.order.totalAmount,
            createdAt: data.order.createdAt,
          };
          const deduped = [
            nextEntry,
            ...existingList.filter((x) => x.orderNumber !== data.order!.orderNumber),
          ].slice(0, 10);
          window.localStorage.setItem(GUEST_ORDERS_STORAGE_KEY, JSON.stringify(deduped));
        } catch {
          // Ignore storage quota errors cleanly
        }

        onClearShopItems(shop.id);
        setConfirmedOrder({
          orderNumber: data.order.orderNumber,
          invoiceNumber: data.order.invoiceNumber,
          lookupCode: data.order.lookupCode,
          isGuest: true,
          shop,
          total: data.order.totalAmount,
          taxAmount: data.order.taxAmount,
          paymentMethod,
        });
        onOrderCreated();
        return;
      }

      const orderPayload = {
        shop,
        customerId: user!.uid,
        customerName: name,
        customerPhone: normalizedPhone,
        customerEmail: user!.email,
        customerCity,
        customerAddress: fullAddress,
        structuredAddress,
        orderLocale: lang,
        shippingMethod,
        discountAmount: financials.discountAmount,
        promoCode: promoResult.valid ? promoResult.code : undefined,
        paymentMethod,
        shippingCost,
        idempotencyKey: createIdempotencyKey('ord', `${shop.id}_${user!.uid}`),
        prescriptionId: linkedRxId,
        prescriptionConsent: hasRxItem ? rxConsent : undefined,
        notes: combinedNotes || undefined,
        items: normalizedItems,
      };
      const { orderNumber } = onSubmitOrder
        ? await onSubmitOrder(orderPayload)
        : await createOrderWithCommission(orderPayload);

      onClearShopItems(shop.id);
      setConfirmedOrder({
        orderNumber,
        shop,
        total: financials.totalAmount,
        taxAmount: financials.taxAmount,
        paymentMethod,
      });
      onOrderCreated();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to submit order. Please ensure catalog is synced and try again.'
      );
    } finally {
      setSubmittingShopId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end">
      <div className="w-full max-w-lg bg-white h-full border-s border-zinc-200 flex flex-col shadow-xl">
        <div className="px-6 py-4 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#0B4A6F]">{dict.bag}</h2>
            <p className="text-xs text-zinc-600 mt-0.5">{dict.perShopCartNote}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-200/60 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {confirmedOrder && (
            <div className="border border-emerald-200 bg-emerald-50/70 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-emerald-900 font-semibold text-sm">
                <CheckCircle2 className="w-5 h-5" />
                <span>
                  {dict.orderConfirmed}:{' '}
                  <span className="font-mono">{confirmedOrder.orderNumber}</span>
                </span>
              </div>
              <p className="text-xs text-emerald-900/90 leading-relaxed">
                {lang === 'ar'
                  ? `تم إرسال طلبك مباشرة إلى ${confirmedOrder.shop.nameAr}. الإجمالي: ${formatJOD(confirmedOrder.total)} د.أ (شامل ضريبة 16%: ${formatJOD(confirmedOrder.taxAmount)} د.أ).`
                  : `Your order has been routed to ${confirmedOrder.shop.nameEn}. Total: ${formatJOD(confirmedOrder.total)} JOD (incl. 16% VAT: ${formatJOD(confirmedOrder.taxAmount)} JOD).`}
              </p>
              {confirmedOrder.isGuest && confirmedOrder.invoiceNumber && (
                <div className="bg-white border border-emerald-200 rounded-lg p-3 text-xs space-y-1">
                  <p className="font-semibold text-[#0B4A6F]">
                    {lang === 'ar' ? 'مرجع الفاتورة وتتبع الضيف' : 'Guest Tax Invoice & Lookup Reference'}
                  </p>
                  <p className="font-mono text-zinc-700">
                    Invoice: {confirmedOrder.invoiceNumber} · Code: {confirmedOrder.lookupCode}
                  </p>
                </div>
              )}
              {confirmedOrder.paymentMethod === 'cliq' && confirmedOrder.shop.cliqAlias && (
                <div className="bg-white border border-emerald-200 rounded-lg p-3 text-xs space-y-1">
                  <p className="font-semibold text-zinc-900">{dict.cliqTransferTitle}</p>
                  <p className="font-mono text-zinc-700">
                    Alias: {confirmedOrder.shop.cliqAlias} ({confirmedOrder.shop.bankName})
                  </p>
                  {confirmedOrder.shop.cliqIban && (
                    <p className="font-mono text-[11px] text-zinc-500 break-all">
                      IBAN: {confirmedOrder.shop.cliqIban}
                    </p>
                  )}
                </div>
              )}
              <a
                href={`https://wa.me/${confirmedOrder.shop.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                  `Hello ${confirmedOrder.shop.nameEn}, I placed order ${confirmedOrder.orderNumber} (${formatJOD(confirmedOrder.total)} JOD via ${confirmedOrder.paymentMethod.toUpperCase()}) on Optics Arabia.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-4 h-4" />
                <span>
                  {lang === 'ar' ? 'إرسال التأكيد عبر واتساب' : 'Send Order Receipt via WhatsApp'}
                </span>
              </a>
            </div>
          )}

          {errorMsg && (
            <div className="border border-red-200 bg-red-50 rounded-lg p-3 text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          {items.length === 0 && !confirmedOrder ? (
            <div className="text-center py-16">
              <p className="text-sm text-zinc-500">
                {lang === 'ar' ? 'سلة التسوق فارغة حالياً.' : 'Your optical bag is currently empty.'}
              </p>
            </div>
          ) : (
            Array.from(itemsByShop.entries()).map(([shopId, shopItems]) => {
              const shop = shopMap.get(shopId);
              if (!shop) return null;
              const subtotal = shopItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
              const { price: shipping } = getShippingZone(shop, customerCity);
              const promoResult = appliedPromoCode
                ? evaluatePromoCode(appliedPromoCode, subtotal)
                : { valid: false, discountAmount: 0, code: '' };
              const financials = computeOrderFinancials({
                subtotal,
                shippingCost: shipping,
                discountAmount: promoResult.valid ? promoResult.discountAmount : 0,
                commissionRate: shop.commissionRate,
              });
              const hasRxItem = shopItems.some((i) => i.eyePowerSelection?.mode === 'power');

              return (
                <div key={shopId} className="border border-zinc-200 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                    <div>
                      <p className="text-xs text-zinc-500">
                        {lang === 'ar' ? 'البائع' : 'Selling Optician'}
                      </p>
                      <h3 className="text-sm font-semibold text-zinc-900">
                        {lang === 'ar' ? shop.nameAr : shop.nameEn} · {shop.city}
                      </h3>
                    </div>
                  </div>

                  {/* Line Items */}
                  <div className="space-y-3">
                    {shopItems.map((item) => {
                      const itemKey = getCartItemKey(item);
                      const powerSummary = formatEyePowerSelectionSummary(item.eyePowerSelection, lang);
                      return (
                        <div key={itemKey} className="flex items-start justify-between gap-3 text-xs">
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-zinc-900 truncate">
                              {lang === 'ar' ? item.nameAr : item.nameEn}
                            </p>
                            <p className="text-zinc-500 font-mono mt-0.5">
                              {item.variantName ? `${item.variantName} · ` : ''}
                              {formatJOD(item.unitPrice)} {dict.jod}
                            </p>
                            {powerSummary && (
                              <p className="font-mono text-[11px] text-[#0B4A6F] mt-0.5 break-words">
                                {powerSummary}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.productId, item.variantId, -1, itemKey)}
                              className="p-1 rounded border border-zinc-200 hover:bg-zinc-100 cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-mono w-6 text-center tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.productId, item.variantId, 1, itemKey)}
                              className="p-1 rounded border border-zinc-200 hover:bg-zinc-100 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.productId, item.variantId, itemKey)}
                              className="p-1 rounded text-zinc-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Delivery & Payment Details */}
                  <div className="pt-4 border-t border-zinc-100 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                          {dict.customerName}
                        </label>
                        <input
                          type="text"
                          value={customerName || user?.fullName || ''}
                          onChange={(e) => setCustomerName(e.target.value)}
                          className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                          {dict.customerPhone}
                        </label>
                        <input
                          type="text"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="+962791234567"
                          className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-xs font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                          {dict.shippingZone}
                        </label>
                        <select
                          value={customerCity}
                          onChange={(e) => setCustomerCity(e.target.value)}
                          className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-xs"
                        >
                          {JORDAN_CITIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                          {lang === 'ar' ? 'طريقة الدفع' : 'Payment Method'}
                        </label>
                        <select
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                          className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-xs"
                        >
                          <option value="cliq">CliQ Instant Transfer</option>
                          <option value="cod">{dict.codTitle}</option>
                        </select>
                      </div>
                    </div>

                    {/* Structured Jordan Address */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={addrArea}
                        onChange={(e) => setAddrArea(e.target.value)}
                        placeholder={lang === 'ar' ? 'المنطقة (مثال: عبدون)' : 'Area / Neighborhood (e.g. Abdoun)'}
                        className="px-3 py-2 border border-zinc-200 rounded-lg text-xs"
                      />
                      <input
                        type="text"
                        value={addrStreet}
                        onChange={(e) => setAddrStreet(e.target.value)}
                        placeholder={lang === 'ar' ? 'اسم الشارع' : 'Street Name'}
                        className="px-3 py-2 border border-zinc-200 rounded-lg text-xs"
                      />
                      <input
                        type="text"
                        value={addrBuilding}
                        onChange={(e) => setAddrBuilding(e.target.value)}
                        placeholder={lang === 'ar' ? 'رقم البناية' : 'Building #'}
                        className="px-3 py-2 border border-zinc-200 rounded-lg text-xs"
                      />
                      <input
                        type="text"
                        value={addrFloor}
                        onChange={(e) => setAddrFloor(e.target.value)}
                        placeholder={lang === 'ar' ? 'الطابق / معلم قريب' : 'Floor / Nearby Landmark'}
                        className="px-3 py-2 border border-zinc-200 rounded-lg text-xs"
                      />
                    </div>
                    <input
                      type="text"
                      value={addrLandmark}
                      onChange={(e) => setAddrLandmark(e.target.value)}
                      placeholder={lang === 'ar' ? 'معلم إضافي (اختياري)' : 'Additional delivery landmark (optional)'}
                      className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-xs"
                    />

                    {/* Promo Code */}
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Tag className="w-3.5 h-3.5 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-2.5" />
                        <input
                          type="text"
                          value={promoInput}
                          onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                          placeholder={lang === 'ar' ? 'رمز الخصم (OPTI10 / AMMAN5)' : 'Promo code (e.g. OPTI10 or AMMAN5)'}
                          className="w-full ps-8 pe-3 py-2 border border-zinc-200 rounded-lg text-xs font-mono uppercase"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const res = evaluatePromoCode(promoInput, subtotal);
                          if (res.valid) {
                            setAppliedPromoCode(res.code);
                            setPromoFeedback(
                              lang === 'ar'
                                ? `تم تطبيق ${res.code} (-${formatJOD(res.discountAmount)} د.أ)`
                                : `Applied ${res.code} (-${formatJOD(res.discountAmount)} JOD)`
                            );
                          } else {
                            setAppliedPromoCode('');
                            setPromoFeedback(
                              (lang === 'ar' ? res.labelAr : res.labelEn) || 'Invalid promo code'
                            );
                          }
                        }}
                        className="px-3.5 py-2 rounded-lg border border-[#0B4A6F] text-[#0B4A6F] text-xs font-semibold hover:bg-[#0B4A6F]/5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {dict.applyPromo}
                      </button>
                    </div>
                    {promoFeedback && (
                      <p className="text-[11px] font-medium text-[#0B4A6F]">{promoFeedback}</p>
                    )}

                    <div>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder={
                          lang === 'ar'
                            ? 'ملاحظات الوصفة الطبية أو PD (اختياري)'
                            : 'Optional Rx notes / Pupillary Distance (PD)'
                        }
                        className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-xs"
                      />
                    </div>

                    {hasRxItem && (
                      <label className="flex items-start gap-2 p-3 rounded-lg bg-[#0B4A6F]/5 border border-[#0B4A6F]/20 text-[11px] text-zinc-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={rxConsent}
                          onChange={(e) => setRxConsent(e.target.checked)}
                          className="mt-0.5 rounded border-zinc-300 text-[#0B4A6F]"
                        />
                        <span className="flex items-start gap-1">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#0B4A6F] shrink-0 mt-0.5" />
                          <span>{dict.rxConsentLabel}</span>
                        </span>
                      </label>
                    )}

                    {paymentMethod === 'cliq' && shop.cliqAlias && (
                      <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-3 text-xs space-y-1">
                        <p className="font-semibold text-[#0B4A6F]">{dict.cliqTransferTitle}</p>
                        <p className="font-mono text-zinc-800">
                          Alias: {shop.cliqAlias} · {shop.bankName}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Jordan VAT 16% Inclusive Totals & Server Verification */}
                  {(() => {
                    const displayFin = serverPreviewByShop[shop.id] || financials;
                    return (
                      <div className="pt-3 border-t border-zinc-200 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between pb-1">
                          <span className="text-[11px] font-semibold text-[#0B4A6F]">
                            {serverPreviewByShop[shop.id]
                              ? lang === 'ar'
                                ? 'الإجمالي المعتمد من الخادم'
                                : 'Server-Verified Totals'
                              : lang === 'ar'
                                ? 'تفاصيل الفاتورة (شاملة الضريبة)'
                                : 'Order Breakdown (VAT Incl.)'}
                          </span>
                          <button
                            type="button"
                            disabled={previewLoadingShopId === shop.id}
                            onClick={() => handleServerPriceCheck(shop, shopItems)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B4A6F] hover:underline cursor-pointer"
                          >
                            <RefreshCw
                              className={`w-3 h-3 ${previewLoadingShopId === shop.id ? 'animate-spin' : ''}`}
                            />
                            <span>
                              {lang === 'ar' ? 'تحقق من السعر عبر الخادم' : 'Server Price Check'}
                            </span>
                          </button>
                        </div>
                        {previewNotice && (
                          <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2.5 py-1">
                            {previewNotice}
                          </p>
                        )}
                        <div className="flex justify-between text-zinc-600">
                          <span>{lang === 'ar' ? 'المجموع الفرعي' : 'Subtotal'}</span>
                          <span className="font-mono tabular-nums">
                            {formatJOD(displayFin.subtotal)} {dict.jod}
                          </span>
                        </div>
                        {displayFin.discountAmount > 0 && (
                          <div className="flex justify-between text-emerald-700">
                            <span>
                              {dict.discountLabel} ({promoResult.code})
                            </span>
                            <span className="font-mono tabular-nums">
                              -{formatJOD(displayFin.discountAmount)} {dict.jod}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between text-zinc-500">
                          <span>{dict.taxableLabel}</span>
                          <span className="font-mono tabular-nums">
                            {formatJOD(displayFin.taxableAmount)} {dict.jod}
                          </span>
                        </div>
                        <div className="flex justify-between text-zinc-500">
                          <span>{dict.vatLabel}</span>
                          <span className="font-mono tabular-nums">
                            {formatJOD(displayFin.taxAmount)} {dict.jod}
                          </span>
                        </div>
                        <div className="flex justify-between text-zinc-600">
                          <span>
                            {lang === 'ar' ? 'التوصيل' : 'Shipping'} ({customerCity})
                          </span>
                          <span className="font-mono tabular-nums">
                            {formatJOD(displayFin.shippingCost)} {dict.jod}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm font-semibold text-[#0B4A6F] pt-1 border-t border-zinc-100">
                          <span>{lang === 'ar' ? 'الإجمالي' : 'Total'}</span>
                          <span className="font-mono tabular-nums">
                            {formatJOD(displayFin.totalAmount)} {dict.jod}
                          </span>
                        </div>
                      </div>
                    );
                  })()}

                  {!user && (
                    <div className="flex items-center justify-between bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-[11px]">
                      <span className="font-medium text-zinc-700">
                        {guestCheckoutMode ? dict.guestCheckoutTitle : dict.signIn}
                      </span>
                      <button
                        type="button"
                        onClick={() => setGuestCheckoutMode((v) => !v)}
                        className="font-semibold text-[#0B4A6F] hover:underline cursor-pointer"
                      >
                        {guestCheckoutMode
                          ? lang === 'ar'
                            ? 'أو سجّل الدخول بحساب جوجل'
                            : 'Or Sign In with Google'
                          : dict.guestCheckoutTitle}
                      </button>
                    </div>
                  )}

                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={submittingShopId === shop.id}
                      onClick={() => handleCheckoutShop(shop, shopItems, !user && guestCheckoutMode)}
                      className="w-full py-3 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] disabled:bg-zinc-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {submittingShopId === shop.id
                        ? lang === 'ar'
                          ? 'جاري إرسال الطلب...'
                          : 'Routing Order...'
                        : !user && guestCheckoutMode
                          ? `${dict.guestCheckoutSubmit} — ${formatJOD((serverPreviewByShop[shop.id] || financials).totalAmount)} ${dict.jod}`
                          : !user
                            ? lang === 'ar'
                              ? 'سجّل الدخول لإتمام الطلب'
                              : 'Sign In with Google to Place Order'
                            : `${dict.placeOrder} — ${formatJOD((serverPreviewByShop[shop.id] || financials).totalAmount)} ${dict.jod}`}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
