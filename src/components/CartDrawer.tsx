import { useState } from 'react';
import { CheckCircle2, MessageCircle, Minus, Plus, Trash2, X } from 'lucide-react';
import { t } from '../data/i18n.ts';
import { JORDAN_CITIES } from '../data/seedData.ts';
import { createOrderWithCommission } from '../services/firestoreService.ts';
import { CartItem, Language, PaymentMethod, Shop, UserProfile } from '../types/optics.ts';
import { formatEyePowerSelectionSummary } from '../utils/eyePower.ts';

export function getCartItemKey(item: Pick<CartItem, 'productId' | 'variantId' | 'eyePowerSelection'>): string {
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
    paymentMethod: PaymentMethod;
    shippingCost: number;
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
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '+962 79 ');
  const [customerCity, setCustomerCity] = useState('Amman');
  const [customerAddress, setCustomerAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cliq');
  const [notes, setNotes] = useState('');
  const [submittingShopId, setSubmittingShopId] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderNumber: string;
    shop: Shop;
    total: number;
    paymentMethod: PaymentMethod;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  // Group cart items by selling shop (PRD §5.1: per-shop checkout)
  const itemsByShop = new Map<string, CartItem[]>();
  for (const item of items) {
    const arr = itemsByShop.get(item.shopId) || [];
    arr.push(item);
    itemsByShop.set(item.shopId, arr);
  }

  const getShippingFee = (shop: Shop, city: string): number => {
    const matched = shop.shippingZones?.find((z) => z.cities.includes(city));
    return matched ? matched.price : 3.5;
  };

  const handleCheckoutShop = async (shop: Shop, shopItems: CartItem[]) => {
    setErrorMsg(null);
    if (!user) {
      onRequestSignIn();
      return;
    }
    const name = customerName.trim() || user.fullName;
    if (!name || customerPhone.trim().length < 7 || customerAddress.trim().length < 4) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى إدخال الاسم ورقم الهاتف الأردني والعنوان بالتفصيل.'
          : 'Please enter your full name, Jordan mobile number, and delivery address.'
      );
      return;
    }

    const shippingCost = getShippingFee(shop, customerCity);
    const subtotal = shopItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

    const rxSummaries = shopItems
      .map((i) => {
        const s = formatEyePowerSelectionSummary(i.eyePowerSelection, 'en');
        return s ? `${i.nameEn}: ${s}` : null;
      })
      .filter(Boolean);
    const combinedNotes = [notes.trim(), ...rxSummaries].filter(Boolean).join(' | ').slice(0, 950);

    const normalizedItems: CartItem[] = shopItems.map((i) => ({
      ...i,
      attributesSnapshot: {
        ...(i.attributesSnapshot || {}),
        ...(i.eyePowerSelection ? { eyePowerSelection: i.eyePowerSelection } : {}),
      },
    }));

    setSubmittingShopId(shop.id);
    try {
      const orderPayload = {
        shop,
        customerId: user.uid,
        customerName: name,
        customerPhone: customerPhone.trim(),
        customerEmail: user.email,
        customerCity,
        customerAddress: customerAddress.trim(),
        paymentMethod,
        shippingCost,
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
        total: Number((subtotal + shippingCost).toFixed(3)),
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
            <h2 className="font-display text-2xl font-semibold text-[#0B4A6F]">
              {dict.bag}
            </h2>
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
                  ? `تم إرسال طلبك مباشرة إلى ${confirmedOrder.shop.nameAr}. الإجمالي: ${confirmedOrder.total.toFixed(3)} د.أ.`
                  : `Your order has been routed to ${confirmedOrder.shop.nameEn}. Total: ${confirmedOrder.total.toFixed(3)} JOD.`}
              </p>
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
                  `Hello ${confirmedOrder.shop.nameEn}, I placed order ${confirmedOrder.orderNumber} (${confirmedOrder.total.toFixed(3)} JOD via ${confirmedOrder.paymentMethod.toUpperCase()}) on Optics Arabia.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800"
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
              const shipping = getShippingFee(shop, customerCity);
              const total = subtotal + shipping;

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
                        <div
                          key={itemKey}
                          className="flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-zinc-900 truncate">
                              {lang === 'ar' ? item.nameAr : item.nameEn}
                            </p>
                            <p className="text-zinc-500 font-mono mt-0.5">
                              {item.variantName ? `${item.variantName} · ` : ''}
                              {item.unitPrice.toFixed(3)} {dict.jod}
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

                    <div>
                      <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                        {dict.customerAddress}
                      </label>
                      <input
                        type="text"
                        value={customerAddress}
                        onChange={(e) => setCustomerAddress(e.target.value)}
                        placeholder={
                          lang === 'ar'
                            ? 'مثال: عبدون، شارع الأمير هاشم، عمارة ١٢'
                            : 'e.g., Abdoun, Prince Hashem St, Bldg 12'
                        }
                        className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-xs"
                      />
                    </div>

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

                    {paymentMethod === 'cliq' && shop.cliqAlias && (
                      <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-3 text-xs space-y-1">
                        <p className="font-semibold text-[#0B4A6F]">{dict.cliqTransferTitle}</p>
                        <p className="font-mono text-zinc-800">
                          Alias: {shop.cliqAlias} · {shop.bankName}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Totals & Submit */}
                  <div className="pt-3 border-t border-zinc-200 space-y-1.5 text-xs">
                    <div className="flex justify-between text-zinc-600">
                      <span>{lang === 'ar' ? 'المجموع الفرعي' : 'Subtotal'}</span>
                      <span className="font-mono tabular-nums">
                        {subtotal.toFixed(3)} {dict.jod}
                      </span>
                    </div>
                    <div className="flex justify-between text-zinc-600">
                      <span>
                        {lang === 'ar' ? 'التوصيل' : 'Shipping'} ({customerCity})
                      </span>
                      <span className="font-mono tabular-nums">
                        {shipping.toFixed(3)} {dict.jod}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm font-semibold text-[#0B4A6F] pt-1">
                      <span>{lang === 'ar' ? 'الإجمالي' : 'Total'}</span>
                      <span className="font-mono tabular-nums">
                        {total.toFixed(3)} {dict.jod}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={submittingShopId === shop.id}
                    onClick={() => handleCheckoutShop(shop, shopItems)}
                    className="w-full py-3 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] disabled:bg-zinc-300 transition-colors cursor-pointer"
                  >
                    {!user
                      ? lang === 'ar'
                        ? 'سجّل الدخول لإتمام الطلب'
                        : 'Sign In with Google to Place Order'
                      : submittingShopId === shop.id
                        ? lang === 'ar'
                          ? 'جاري إرسال الطلب...'
                          : 'Routing Order...'
                        : `${dict.placeOrder} — ${total.toFixed(3)} ${dict.jod}`}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
