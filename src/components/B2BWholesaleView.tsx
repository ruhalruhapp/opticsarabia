import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  Lock,
  MessageCircle,
  PackageCheck,
  PackagePlus,
  ShieldCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import { t } from '../data/i18n.ts';
import {
  computeWholesaleTierPrice,
  placeB2BOrder,
  receiveWholesaleIntoRetailStock,
  recordWholesalePayment,
  updateB2BOrderStatus,
  validateWholesaleOrderQuantity,
} from '../services/firestoreService.ts';
import {
  B2BOrder,
  B2BOrderStatus,
  Language,
  Product,
  Shop,
  UserProfile,
  WholesalePaymentRecord,
  WholesalePaymentStatus,
  WholesaleProduct,
} from '../types/optics.ts';
import {
  formatAmmanDateTime,
  formatJOD,
  getB2BStatusLabel,
  isBusinessApproved,
} from '../utils/jordanOptics.ts';

interface B2BWholesaleViewProps {
  lang: Language;
  user: UserProfile | null;
  isAdmin: boolean;
  verifiedOwnerShops: Shop[];
  allShops?: Shop[];
  buyerRetailProducts?: Product[];
  wholesaleProducts: WholesaleProduct[];
  b2bOrders: B2BOrder[];
  onRequestSignIn: () => void;
  onOpenCredentials?: () => void;
  onGoToPortal: () => void;
  onOrderPlaced: () => void;
  onPlaceB2BOrder?: (params: {
    buyerShopId: string;
    buyerShopName?: string;
    buyerOwnerId: string;
    buyerActorName?: string;
    wholesaleProduct: WholesaleProduct;
    quantity: number;
    unitPrice: number;
    paymentArrangement?: string;
    notes?: string;
  }) => Promise<string>;
  onUpdateB2BOrderStatus?: (params: {
    order: B2BOrder;
    toStatus: B2BOrderStatus;
    changedById: string;
    changedByName: string;
    notes?: string;
  }) => Promise<void>;
  onRecordB2BPayment?: (params: {
    order: B2BOrder;
    record: Omit<WholesalePaymentRecord, 'id' | 'wholesaleOrderId' | 'recordedAt'>;
    nextPaymentStatus: WholesalePaymentStatus;
  }) => Promise<void>;
  onReceiveIntoRetailStock?: (params: {
    order: B2BOrder;
    targetProduct: Product;
  }) => Promise<void>;
}

export function B2BWholesaleView({
  lang,
  user,
  isAdmin,
  verifiedOwnerShops,
  allShops = [],
  buyerRetailProducts = [],
  wholesaleProducts,
  b2bOrders,
  onRequestSignIn,
  onOpenCredentials,
  onGoToPortal,
  onOrderPlaced,
  onPlaceB2BOrder,
  onUpdateB2BOrderStatus,
  onRecordB2BPayment,
  onReceiveIntoRetailStock,
}: B2BWholesaleViewProps) {
  const dict = t(lang);
  const approvedShops = verifiedOwnerShops.filter((s) => isBusinessApproved(s));
  const hasAccess = isAdmin || approvedShops.length > 0;

  const [selectedShopId, setSelectedShopId] = useState<string>(
    approvedShops[0]?.id || verifiedOwnerShops[0]?.id || ''
  );
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [paymentTerms, setPaymentTerms] = useState<Record<string, string>>({});
  const [orderNotes, setOrderNotes] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(
    b2bOrders[0]?.id || null
  );
  const [selectedReceiveSku, setSelectedReceiveSku] = useState<Record<string, string>>({});
  const [receivingOrderId, setReceivingOrderId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<WholesalePaymentRecord['paymentMethod']>('cliq');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [nextPayStatus, setNextPayStatus] = useState<WholesalePaymentStatus>('partially_paid');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeBuyerShop =
    approvedShops.find((s) => s.id === selectedShopId) || approvedShops[0];

  const activeListings = wholesaleProducts.filter((w) => w.isActive);

  const handleOrder = async (item: WholesaleProduct) => {
    setToastMsg(null);
    setErrorMsg(null);
    if (!user || !activeBuyerShop) {
      setErrorMsg(
        lang === 'ar'
          ? 'يلزم وجود محل بصريات موثق لإتمام طلبات الجملة.'
          : 'A verified optical shop is required to place B2B wholesale orders.'
      );
      return;
    }

    const qty = quantities[item.id] ?? item.moq;
    const validationErr = validateWholesaleOrderQuantity(item, qty);
    if (validationErr) {
      setErrorMsg(validationErr);
      return;
    }

    const { unitPrice } = computeWholesaleTierPrice(item, qty);
    setSubmittingId(item.id);
    try {
      const submitOrder = onPlaceB2BOrder ?? placeB2BOrder;
      const orderNum = await submitOrder({
        buyerShopId: activeBuyerShop.id,
        buyerShopName: activeBuyerShop.nameEn,
        buyerOwnerId: user.uid,
        buyerActorName: user.fullName,
        wholesaleProduct: item,
        quantity: qty,
        unitPrice,
        paymentArrangement: paymentTerms[item.id]?.trim() || undefined,
        notes: orderNotes[item.id]?.trim() || undefined,
      });
      setToastMsg(
        lang === 'ar'
          ? `تم إرسال طلب الجملة رقم ${orderNum} بنجاح (بانتظار تأكيد المورد).`
          : `Wholesale order ${orderNum} placed successfully (pending supplier confirmation).`
      );
      onOrderPlaced();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to place wholesale order.');
    } finally {
      setSubmittingId(null);
    }
  };

  if (!hasAccess) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-16">
        <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-10 text-center space-y-5">
          <div className="w-12 h-12 rounded-full bg-white border border-zinc-200 flex items-center justify-center mx-auto text-[#0B4A6F]">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="font-display text-3xl font-semibold text-[#0B4A6F]">
            {dict.b2bLockedTitle}
          </h1>
          <p className="text-sm text-zinc-700 max-w-lg mx-auto leading-relaxed">
            {dict.b2bLockedBody}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {!user ? (
              <>
                <button
                  type="button"
                  onClick={onRequestSignIn}
                  className="px-5 py-2.5 rounded-lg bg-[#FF6845] text-[#111315] text-sm font-semibold hover:bg-[#F25430] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {dict.signIn}
                </button>
                {onOpenCredentials && (
                  <button
                    type="button"
                    onClick={onOpenCredentials}
                    className="px-5 py-2.5 rounded-lg border border-zinc-200 bg-white text-[#0B4A6F] text-sm font-semibold hover:bg-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {dict.sampleAccess}
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onGoToPortal}
                  className="px-5 py-2.5 rounded-lg bg-[#FF6845] text-[#111315] text-sm font-semibold hover:bg-[#F25430] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {lang === 'ar'
                    ? 'تسجيل محل جديد في بوابة التجار'
                    : 'Register Optical Shop in Portal'}
                </button>
                {onOpenCredentials && (
                  <button
                    type="button"
                    onClick={onOpenCredentials}
                    className="px-5 py-2.5 rounded-lg border border-zinc-200 bg-white text-[#0B4A6F] text-sm font-semibold hover:bg-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {dict.sampleAccess}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-zinc-200">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#0B4A6F] mb-2">
            <ShieldCheck className="w-4 h-4 text-[#FF6845]" />
            <span>
              {lang === 'ar'
                ? 'بوابة جملة موثقة (0% عمولة منصة)'
                : 'Verified Trade Channel · 0% Platform Commission'}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B4A6F]">
            {dict.b2bTitle}
          </h1>
          <p className="text-sm text-zinc-700 mt-1 max-w-2xl">{dict.b2bSubtitle}</p>
        </div>

        {approvedShops.length > 0 && (
          <div>
            <label className="block text-[11px] font-medium text-zinc-600 mb-1">
              {lang === 'ar' ? 'الشراء لحساب محل:' : 'Purchasing For Business'}
            </label>
            <select
              value={activeBuyerShop?.id || ''}
              onChange={(e) => setSelectedShopId(e.target.value)}
              className="px-3.5 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-medium text-zinc-900"
            >
              {approvedShops.map((s) => (
                <option key={s.id} value={s.id}>
                  {lang === 'ar' ? s.nameAr : s.nameEn} ({s.city})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {toastMsg && (
        <div className="border border-emerald-200 bg-emerald-50 rounded-lg p-3.5 text-xs text-emerald-900 flex items-center gap-2">
          <PackageCheck className="w-4 h-4" />
          <span>{toastMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="border border-red-200 bg-red-50 rounded-lg p-3.5 text-xs text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Wholesale Listings Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {activeListings.map((item) => {
          const qty = quantities[item.id] ?? item.moq;
          const inc = item.quantityIncrement && item.quantityIncrement > 1 ? item.quantityIncrement : 1;
          const qtyValidationError = validateWholesaleOrderQuantity(item, qty);
          const { unitPrice } = computeWholesaleTierPrice(item, qty);
          const total = qty * unitPrice;

          return (
            <div
              key={item.id}
              className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-zinc-600 mb-1">
                    {item.supplierName} · <span className="font-mono">{item.sku}</span>
                  </p>
                  <h2 className="text-lg font-semibold text-[#0B4A6F]">
                    {lang === 'ar' ? item.nameAr : item.nameEn}
                  </h2>
                  <p className="text-[11px] text-zinc-500 mt-1 font-mono">
                    Stock: {item.stockAvailable} · Step +{inc}
                    {item.availableFrom || item.availableUntil
                      ? ` · Window: ${item.availableFrom || 'Now'} → ${item.availableUntil || 'Open'}`
                      : ''}
                  </p>
                </div>
                <span className="font-mono text-xs text-zinc-700 tabular-nums shrink-0">
                  MOQ: {item.moq}
                </span>
              </div>

              {/* Tiered Pricing Table */}
              {item.tiers && item.tiers.length > 0 && (
                <div className="border border-zinc-200 rounded-lg overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-800">
                      <tr>
                        <th className="text-start px-3 py-2 font-medium">
                          {lang === 'ar' ? 'نطاق الكمية' : 'Quantity Tier'}
                        </th>
                        <th className="text-end px-3 py-2 font-medium">
                          {lang === 'ar' ? 'سعر الوحدة (جملة)' : 'Tier Unit Price'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200">
                      {item.tiers.map((tier) => {
                        const isMatched =
                          qty >= tier.minQty &&
                          (tier.maxQty === undefined || qty <= tier.maxQty);
                        return (
                          <tr
                            key={tier.minQty}
                            className={
                              isMatched ? 'bg-[#FF6845]/10 font-semibold text-[#111315]' : ''
                            }
                          >
                            <td className="px-3 py-2 font-mono tabular-nums">
                              {tier.maxQty !== undefined
                                ? `${tier.minQty}–${tier.maxQty} units`
                                : `${tier.minQty}+ units`}
                            </td>
                            <td className="px-3 py-2 text-end font-mono tabular-nums">
                              {tier.unitPrice.toFixed(3)} {dict.jod}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Payment arrangement & notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={paymentTerms[item.id] || ''}
                  onChange={(e) =>
                    setPaymentTerms({ ...paymentTerms, [item.id]: e.target.value })
                  }
                  placeholder={
                    lang === 'ar'
                      ? 'اتفاق الدفع (CliQ / تحويل بنكي)'
                      : 'Offline payment terms (CliQ / Bank)'
                  }
                  className="px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-lg text-xs"
                />
                <input
                  type="text"
                  value={orderNotes[item.id] || ''}
                  onChange={(e) =>
                    setOrderNotes({ ...orderNotes, [item.id]: e.target.value })
                  }
                  placeholder={lang === 'ar' ? 'ملاحظات للمورد' : 'Order note for supplier'}
                  className="px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-lg text-xs"
                />
              </div>

              {qtyValidationError && (
                <p className="text-[11px] font-medium text-red-700">{qtyValidationError}</p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-zinc-200">
                <div className="flex items-center gap-3">
                  <label className="text-xs text-zinc-700">
                    {lang === 'ar' ? 'الكمية' : 'Qty'}
                  </label>
                  <input
                    type="number"
                    min={item.moq}
                    step={inc}
                    max={item.stockAvailable}
                    value={qty}
                    onChange={(e) =>
                      setQuantities({
                        ...quantities,
                        [item.id]: Number(e.target.value) || item.moq,
                      })
                    }
                    className="w-24 px-3 py-1.5 bg-white border border-zinc-200 rounded-lg text-xs font-mono tabular-nums"
                  />
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-end">
                    <p className="text-[11px] text-zinc-600">
                      {unitPrice.toFixed(3)} {dict.jod} / unit
                    </p>
                    <p className="font-mono text-sm font-semibold text-[#0B4A6F] tabular-nums">
                      {total.toFixed(3)} {dict.jod}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={
                      !activeBuyerShop ||
                      submittingId === item.id ||
                      Boolean(qtyValidationError)
                    }
                    onClick={() => handleOrder(item)}
                    className="px-4 py-2.5 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] disabled:bg-zinc-200 disabled:text-zinc-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {submittingId === item.id
                      ? lang === 'ar'
                        ? 'جاري الطلب...'
                        : 'Ordering...'
                      : lang === 'ar'
                        ? 'تأكيد طلب الجملة'
                        : 'Place B2B Order'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* B2B Orders History with Status History & Offline Payment Tracking */}
      <section className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#0B4A6F]">
          {lang === 'ar' ? 'طلبات الجملة وسجل التسويات' : 'B2B Wholesale Orders & Settlement Log'}{' '}
          ({b2bOrders.length})
        </h2>
        {b2bOrders.length === 0 ? (
          <p className="text-xs text-zinc-600">
            {lang === 'ar'
              ? 'لم يتم تقديم أي طلبات جملة بعد.'
              : 'No wholesale purchase orders placed yet.'}
          </p>
        ) : (
          <div className="space-y-3">
            {b2bOrders.map((ord) => {
              const isExpanded = expandedOrderId === ord.id;
              const canCancel =
                ord.status === 'pending_supplier_confirmation' || ord.status === 'pending';
              const supplierShop = allShops.find(
                (s) => s.id === ord.supplierBusinessId || s.ownerId === ord.supplierOwnerId
              );
              const shopSkus = buyerRetailProducts.filter(
                (p) => p.shopId === ord.buyerShopId && !p.deletedAt
              );
              const chosenSkuId = selectedReceiveSku[ord.id] || shopSkus[0]?.id || '';
              const chosenProduct = shopSkus.find((p) => p.id === chosenSkuId) || shopSkus[0];
              const canReceiveIntoStock =
                Boolean(user) &&
                !ord.receivedIntoRetailAt &&
                ['dispatched', 'delivered', 'completed'].includes(ord.status) &&
                shopSkus.length > 0;

              return (
                <div
                  key={ord.id}
                  className="border border-zinc-200 rounded-xl overflow-hidden"
                >
                  <div className="p-4 flex flex-wrap items-center justify-between gap-4 bg-white">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-[#0B4A6F]">
                          {ord.orderNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-800 font-semibold">
                          {getB2BStatusLabel(ord.status, lang)}
                        </span>
                        <span className="px-2 py-0.5 rounded border border-zinc-200 text-zinc-700 font-mono">
                          {lang === 'ar' ? 'الدفع:' : 'Payment:'} {ord.paymentStatus || 'unpaid'}
                        </span>
                        {ord.receivedIntoRetailAt && (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                            {lang === 'ar' ? 'مُستلم بالمخزون' : 'Stocked in Retail'}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-zinc-900">{ord.productName}</p>
                      <p className="text-xs text-zinc-600">
                        {ord.supplierName || 'Verified Supplier'} · Qty{' '}
                        <span className="font-mono">{ord.quantity}</span> ×{' '}
                        <span className="font-mono">{formatJOD(ord.unitPrice, lang)}</span> ={' '}
                        <span className="font-mono font-semibold text-[#0B4A6F]">
                          {formatJOD(ord.totalAmount, lang)}
                        </span>
                      </p>
                      {(ord.trackingNumber || ord.shippingMethod || ord.expectedDeliveryAt || ord.paymentDueAt) && (
                        <p className="text-[11px] font-mono text-[#0B4A6F] flex flex-wrap items-center gap-2">
                          <Truck className="w-3.5 h-3.5 text-[#FF6845]" />
                          {ord.shippingMethod && <span>{ord.shippingMethod}</span>}
                          {ord.trackingNumber && <span>Track: {ord.trackingNumber}</span>}
                          {ord.expectedDeliveryAt && (
                            <span>ETA: {formatAmmanDateTime(ord.expectedDeliveryAt, lang)}</span>
                          )}
                          {ord.paymentDueAt && (
                            <span>Due: {ord.paymentDueAt.slice(0, 10)}</span>
                          )}
                        </p>
                      )}
                      {ord.rejectionReason && (
                        <p className="text-xs text-red-700">
                          {lang === 'ar' ? 'سبب الرفض:' : 'Rejection reason:'} {ord.rejectionReason}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {ord.status === 'dispatched' && user && (
                        <button
                          type="button"
                          onClick={async () => {
                            await (onUpdateB2BOrderStatus ?? updateB2BOrderStatus)({
                              order: ord,
                              toStatus: 'delivered',
                              changedById: user.uid,
                              changedByName: user.fullName,
                              notes: 'Receipt confirmed by buyer optical shop.',
                            });
                            onOrderPlaced();
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B4A6F] text-white text-xs font-semibold hover:bg-[#083854] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'تأكيد الاستلام' : 'Confirm Receipt'}</span>
                        </button>
                      )}

                      {canReceiveIntoStock && chosenProduct && user && (
                        <div className="inline-flex flex-wrap items-center gap-1.5 bg-zinc-50 border border-zinc-200 rounded-lg p-1">
                          <select
                            value={chosenProduct.id}
                            onChange={(e) =>
                              setSelectedReceiveSku((prev) => ({
                                ...prev,
                                [ord.id]: e.target.value,
                              }))
                            }
                            aria-label="Target retail SKU"
                            className="px-2 py-1 bg-white border border-zinc-200 rounded text-[11px] max-w-[180px]"
                          >
                            {shopSkus.map((skuItem) => (
                              <option key={skuItem.id} value={skuItem.id}>
                                {skuItem.sku} ({skuItem.stockQuantity})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={receivingOrderId === ord.id}
                            onClick={async () => {
                              setErrorMsg(null);
                              setReceivingOrderId(ord.id);
                              try {
                                if (onReceiveIntoRetailStock) {
                                  await onReceiveIntoRetailStock({
                                    order: ord,
                                    targetProduct: chosenProduct,
                                  });
                                } else {
                                  await receiveWholesaleIntoRetailStock({
                                    order: ord,
                                    targetProduct: chosenProduct,
                                    performedById: user.uid,
                                    performedByName: user.fullName,
                                  });
                                }
                                setToastMsg(
                                  lang === 'ar'
                                    ? `تم ترحيل ${ord.quantity} وحدة إلى مخزون ${chosenProduct.sku}.`
                                    : `Received ${ord.quantity} units into retail SKU ${chosenProduct.sku}.`
                                );
                                onOrderPlaced();
                              } catch (err) {
                                setErrorMsg(
                                  err instanceof Error
                                    ? err.message
                                    : 'Unable to receive wholesale stock.'
                                );
                              } finally {
                                setReceivingOrderId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-700 text-white text-[11px] font-semibold hover:bg-emerald-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <PackagePlus className="w-3.5 h-3.5" />
                            <span>
                              {receivingOrderId === ord.id
                                ? '...'
                                : dict.receiveIntoStock}
                            </span>
                          </button>
                        </div>
                      )}

                      {(ord.status === 'delivered' || ord.status === 'received') && user && (
                        <button
                          type="button"
                          onClick={async () => {
                            await (onUpdateB2BOrderStatus ?? updateB2BOrderStatus)({
                              order: ord,
                              toStatus: 'completed',
                              changedById: user.uid,
                              changedByName: user.fullName,
                              notes: 'Wholesale order marked completed by buyer.',
                            });
                            onOrderPlaced();
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'إغلاق كمكتمل' : 'Mark Completed'}</span>
                        </button>
                      )}

                      {canCancel && user && (
                        <button
                          type="button"
                          onClick={async () => {
                            await (onUpdateB2BOrderStatus ?? updateB2BOrderStatus)({
                              order: ord,
                              toStatus: 'cancelled_by_buyer',
                              changedById: user.uid,
                              changedByName: user.fullName,
                              notes: 'Cancelled by buyer before supplier confirmation.',
                            });
                            onOrderPlaced();
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'إلغاء' : 'Cancel'}</span>
                        </button>
                      )}

                      {supplierShop?.whatsapp && (
                        <a
                          href={`https://wa.me/${supplierShop.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                            `Hello ${ord.supplierName || ''}, regarding wholesale order ${ord.orderNumber} (${ord.quantity}x ${ord.skuSnapshot}).`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-800 hover:bg-emerald-100 whitespace-nowrap shrink-0"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => setExpandedOrderId(isExpanded ? null : ord.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-700 hover:bg-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>{lang === 'ar' ? 'السجل والدفعات' : 'Timeline & Payments'}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-zinc-200 bg-zinc-50 p-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="space-y-2.5">
                        <h3 className="text-xs font-semibold text-[#0B4A6F] flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'سجل الحالات' : 'Status History'}</span>
                        </h3>
                        {(ord.statusHistory || []).map((ev) => (
                          <div
                            key={ev.id}
                            className="bg-white border border-zinc-200 rounded-lg p-3 text-xs space-y-0.5"
                          >
                            <div className="flex justify-between gap-2">
                              <span className="font-semibold text-[#0B4A6F]">
                                {ev.fromStatus ? `${getB2BStatusLabel(ev.fromStatus as B2BOrderStatus, lang)} → ` : ''}
                                {getB2BStatusLabel(ev.toStatus as B2BOrderStatus, lang)}
                              </span>
                              <span className="font-mono text-[11px] text-zinc-500">
                                {formatAmmanDateTime(ev.createdAt, lang)}
                              </span>
                            </div>
                            {ev.notes && <p className="text-zinc-700">{ev.notes}</p>}
                          </div>
                        ))}
                      </div>

                      <div className="space-y-2.5">
                        <h3 className="text-xs font-semibold text-[#0B4A6F] flex items-center gap-1.5">
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>Offline Payment Records ({ord.paymentRecords?.length || 0})</span>
                        </h3>
                        {(ord.paymentRecords || []).map((rec) => (
                          <div
                            key={rec.id}
                            className="bg-white border border-zinc-200 rounded-lg p-3 text-xs flex justify-between items-center"
                          >
                            <div>
                              <p className="font-semibold text-zinc-900">
                                {rec.amount.toFixed(3)} JOD · {rec.paymentMethod.toUpperCase()}
                              </p>
                              <p className="text-[11px] text-zinc-600">
                                Ref: {rec.paymentReference || 'N/A'} · By{' '}
                                {rec.recordedByBusinessName || rec.recordedByUserName}
                              </p>
                            </div>
                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-semibold">
                              {rec.status}
                            </span>
                          </div>
                        ))}

                        {user && activeBuyerShop && (
                          <form
                            onSubmit={async (e) => {
                              e.preventDefault();
                              const amt = payAmount > 0 ? payAmount : ord.totalAmount;
                              await (onRecordB2BPayment ?? recordWholesalePayment)({
                                order: ord,
                                nextPaymentStatus: nextPayStatus,
                                record: {
                                  amount: amt,
                                  paymentMethod: payMethod,
                                  paymentReference: payRef.trim() || undefined,
                                  status: 'recorded',
                                  recordedByBusinessId: activeBuyerShop.id,
                                  recordedByBusinessName: activeBuyerShop.nameEn,
                                  recordedByUserId: user.uid,
                                  recordedByUserName: user.fullName,
                                  notes: payNotes.trim() || undefined,
                                },
                              });
                              setPayAmount(0);
                              setPayRef('');
                              setPayNotes('');
                              onOrderPlaced();
                            }}
                            className="bg-white border border-zinc-200 rounded-lg p-3 space-y-2"
                          >
                            <p className="text-[11px] font-semibold text-zinc-800">
                              Log Offline Transfer / Payment
                            </p>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              <input
                                type="number"
                                step="0.001"
                                min={0}
                                value={payAmount || ''}
                                onChange={(e) => setPayAmount(Number(e.target.value))}
                                placeholder={`${ord.totalAmount.toFixed(3)}`}
                                className="px-2.5 py-1.5 border border-zinc-200 rounded text-xs font-mono"
                              />
                              <select
                                value={payMethod}
                                onChange={(e) =>
                                  setPayMethod(
                                    e.target.value as WholesalePaymentRecord['paymentMethod']
                                  )
                                }
                                className="px-2 py-1.5 border border-zinc-200 rounded text-xs"
                              >
                                <option value="cliq">CliQ</option>
                                <option value="bank_transfer">Bank Transfer</option>
                                <option value="cheque">Cheque</option>
                                <option value="cash">Cash</option>
                              </select>
                              <select
                                value={nextPayStatus}
                                onChange={(e) =>
                                  setNextPayStatus(e.target.value as WholesalePaymentStatus)
                                }
                                className="px-2 py-1.5 border border-zinc-200 rounded text-xs"
                              >
                                <option value="partially_paid">partially_paid</option>
                                <option value="paid">paid</option>
                                <option value="disputed">disputed</option>
                              </select>
                              <input
                                type="text"
                                value={payRef}
                                onChange={(e) => setPayRef(e.target.value)}
                                placeholder="Ref #"
                                className="px-2.5 py-1.5 border border-zinc-200 rounded text-xs font-mono"
                              />
                            </div>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={payNotes}
                                onChange={(e) => setPayNotes(e.target.value)}
                                placeholder="Payment note..."
                                className="flex-1 px-2.5 py-1.5 border border-zinc-200 rounded text-xs"
                              />
                              <button
                                type="submit"
                                className="px-3.5 py-1.5 rounded bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] cursor-pointer"
                              >
                                Save Payment
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
