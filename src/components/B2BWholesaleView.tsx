import { useState } from 'react';
import { Lock, PackageCheck, ShieldCheck } from 'lucide-react';
import { t } from '../data/i18n.ts';
import { placeB2BOrder } from '../services/firestoreService.ts';
import {
  B2BOrder,
  Language,
  Shop,
  UserProfile,
  WholesaleProduct,
} from '../types/optics.ts';

interface B2BWholesaleViewProps {
  lang: Language;
  user: UserProfile | null;
  isAdmin: boolean;
  verifiedOwnerShops: Shop[];
  wholesaleProducts: WholesaleProduct[];
  b2bOrders: B2BOrder[];
  onRequestSignIn: () => void;
  onOpenCredentials?: () => void;
  onGoToPortal: () => void;
  onOrderPlaced: () => void;
  onPlaceB2BOrder?: (params: {
    buyerShopId: string;
    buyerOwnerId: string;
    wholesaleProduct: WholesaleProduct;
    quantity: number;
    unitPrice: number;
  }) => Promise<string>;
}

export function B2BWholesaleView({
  lang,
  user,
  isAdmin,
  verifiedOwnerShops,
  wholesaleProducts,
  b2bOrders,
  onRequestSignIn,
  onOpenCredentials,
  onGoToPortal,
  onOrderPlaced,
  onPlaceB2BOrder,
}: B2BWholesaleViewProps) {
  const dict = t(lang);
  const hasAccess = isAdmin || verifiedOwnerShops.length > 0;

  const [selectedShopId, setSelectedShopId] = useState<string>(
    verifiedOwnerShops[0]?.id || ''
  );
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeBuyerShop =
    verifiedOwnerShops.find((s) => s.id === selectedShopId) || verifiedOwnerShops[0];

  const getTierPrice = (item: WholesaleProduct, qty: number): number => {
    if (!item.tiers || item.tiers.length === 0) return item.baseWholesalePrice;
    const sorted = [...item.tiers].sort((a, b) => b.minQty - a.minQty);
    const matched = sorted.find((tier) => qty >= tier.minQty);
    return matched ? matched.unitPrice : item.baseWholesalePrice;
  };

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
    const qty = Math.max(item.moq, quantities[item.id] ?? item.moq);
    const unitPrice = getTierPrice(item, qty);
    setSubmittingId(item.id);
    try {
      const submitOrder = onPlaceB2BOrder ?? placeB2BOrder;
      const orderNum = await submitOrder({
        buyerShopId: activeBuyerShop.id,
        buyerOwnerId: user.uid,
        wholesaleProduct: item,
        quantity: qty,
        unitPrice,
      });
      setToastMsg(
        lang === 'ar'
          ? `تم إرسال طلب الجملة رقم ${orderNum} بنجاح.`
          : `Wholesale order ${orderNum} placed successfully.`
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
                  {lang === 'ar' ? 'تسجيل محل جديد في بوابة التجار' : 'Register Optical Shop in Portal'}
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
            <span>{lang === 'ar' ? 'بوابة جملة موثقة' : 'Verified Trade Channel'}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B4A6F]">
            {dict.b2bTitle}
          </h1>
          <p className="text-sm text-zinc-700 mt-1 max-w-2xl">{dict.b2bSubtitle}</p>
        </div>

        {verifiedOwnerShops.length > 0 && (
          <div>
            <label className="block text-[11px] font-medium text-zinc-600 mb-1">
              {lang === 'ar' ? 'الشراء لحساب محل:' : 'Purchasing For Shop'}
            </label>
            <select
              value={activeBuyerShop?.id || ''}
              onChange={(e) => setSelectedShopId(e.target.value)}
              className="px-3.5 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-medium text-zinc-900"
            >
              {verifiedOwnerShops.map((s) => (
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
        {wholesaleProducts.map((item) => {
          const qty = quantities[item.id] ?? item.moq;
          const unitPrice = getTierPrice(item, qty);
          const total = qty * unitPrice;

          return (
            <div key={item.id} className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5 shadow-xs">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-zinc-600 mb-1">
                    {item.supplierName} · <span className="font-mono">{item.sku}</span>
                  </p>
                  <h2 className="text-lg font-semibold text-[#0B4A6F]">
                    {lang === 'ar' ? item.nameAr : item.nameEn}
                  </h2>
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
                          {lang === 'ar' ? 'الحد الأدنى للكمية' : 'Minimum Qty'}
                        </th>
                        <th className="text-end px-3 py-2 font-medium">
                          {lang === 'ar' ? 'سعر الوحدة (جملة)' : 'Tier Unit Price'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200">
                      {item.tiers.map((tier) => (
                        <tr
                          key={tier.minQty}
                          className={
                            qty >= tier.minQty
                              ? 'bg-[#FF6845]/10 font-semibold text-[#111315]'
                              : ''
                          }
                        >
                          <td className="px-3 py-2 font-mono tabular-nums">{tier.minQty}+ units</td>
                          <td className="px-3 py-2 text-end font-mono tabular-nums">
                            {tier.unitPrice.toFixed(3)} {dict.jod}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-zinc-200">
                <div className="flex items-center gap-3">
                  <label className="text-xs text-zinc-700">
                    {lang === 'ar' ? 'الكمية' : 'Qty'}
                  </label>
                  <input
                    type="number"
                    min={item.moq}
                    max={item.stockAvailable}
                    value={qty}
                    onChange={(e) =>
                      setQuantities({
                        ...quantities,
                        [item.id]: Math.max(item.moq, Number(e.target.value) || item.moq),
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
                    disabled={!activeBuyerShop || submittingId === item.id}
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

      {/* B2B Orders History */}
      <section className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#0B4A6F]">
          {lang === 'ar' ? 'طلبات الجملة السابقة' : 'B2B Wholesale Orders'} ({b2bOrders.length})
        </h2>
        {b2bOrders.length === 0 ? (
          <p className="text-xs text-zinc-600">
            {lang === 'ar'
              ? 'لم يتم تقديم أي طلبات جملة بعد.'
              : 'No wholesale purchase orders placed yet.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-zinc-200 text-zinc-600">
                <tr>
                  <th className="text-start py-2.5 pe-4 font-medium">Order #</th>
                  <th className="text-start py-2.5 pe-4 font-medium">Product</th>
                  <th className="text-end py-2.5 pe-4 font-medium">Qty</th>
                  <th className="text-end py-2.5 pe-4 font-medium">Unit JOD</th>
                  <th className="text-end py-2.5 pe-4 font-medium">Total JOD</th>
                  <th className="text-end py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {b2bOrders.map((ord) => (
                  <tr key={ord.id}>
                    <td className="py-3 pe-4 font-mono text-zinc-900">{ord.orderNumber}</td>
                    <td className="py-3 pe-4 text-zinc-800">{ord.productName}</td>
                    <td className="py-3 pe-4 text-end font-mono tabular-nums">{ord.quantity}</td>
                    <td className="py-3 pe-4 text-end font-mono tabular-nums">
                      {ord.unitPrice.toFixed(3)}
                    </td>
                    <td className="py-3 pe-4 text-end font-mono font-semibold tabular-nums">
                      {ord.totalAmount.toFixed(3)}
                    </td>
                    <td className="py-3 text-end capitalize font-semibold text-[#0B4A6F]">
                      {ord.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
