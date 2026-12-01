import { useState } from 'react';
import { AlertTriangle, MessageCircle, Package } from 'lucide-react';
import { t } from '../data/i18n.ts';
import {
  createOrderDispute,
  fetchOrderItems,
  updateOrderStatus,
} from '../services/firestoreService.ts';
import {
  Dispute,
  EyePowerSelection,
  Language,
  Order,
  OrderItem,
  Shop,
  UserProfile,
} from '../types/optics.ts';
import { formatEyePowerSelectionSummary } from '../utils/eyePower.ts';

interface MyOrdersViewProps {
  lang: Language;
  user: UserProfile | null;
  orders: Order[];
  disputes: Dispute[];
  shops: Shop[];
  demoOrderItems?: Record<string, OrderItem[]>;
  onRequestSignIn: () => void;
  onOpenCredentials?: () => void;
  onRefresh: () => void;
  onCancelOrder?: (orderId: string) => Promise<void>;
  onSubmitDispute?: (params: { order: Order; reason: string; details: string }) => Promise<void>;
}

export function MyOrdersView({
  lang,
  user,
  orders,
  disputes,
  shops,
  demoOrderItems,
  onRequestSignIn,
  onOpenCredentials,
  onRefresh,
  onCancelOrder,
  onSubmitDispute,
}: MyOrdersViewProps) {
  const dict = t(lang);
  const shopMap = new Map(shops.map((s) => [s.id, s]));

  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [itemsByOrder, setItemsByOrder] = useState<Record<string, OrderItem[]>>({});
  const [disputeTarget, setDisputeTarget] = useState<Order | null>(null);
  const [disputeReason, setDisputeReason] = useState('Frame fit / prescription mismatch');
  const [disputeDetails, setDisputeDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-8 py-16">
        <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-10 text-center space-y-4">
          <Package className="w-8 h-8 text-[#0B4A6F] mx-auto" />
          <h1 className="font-display text-3xl font-semibold text-[#0B4A6F]">
            {dict.navOrders}
          </h1>
          <p className="text-sm text-zinc-700">
            {lang === 'ar'
              ? 'سجّل الدخول لعرض طلباتك وتتبع الشحن وحالة التحويل عبر CliQ.'
              : 'Sign in with Google or open Test Credentials to track your eyewear orders, CliQ payment status, and shop fulfillment.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onRequestSignIn}
              className="px-6 py-2.5 rounded-lg bg-[#FF6845] text-[#111315] text-sm font-semibold hover:bg-[#F25430] whitespace-nowrap shrink-0 cursor-pointer"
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
          </div>
        </div>
      </div>
    );
  }

  const toggleItems = async (orderId: string) => {
    if (expandedOrderId === orderId) {
      setExpandedOrderId(null);
      return;
    }
    setExpandedOrderId(orderId);
    if (demoOrderItems?.[orderId]) {
      setItemsByOrder((prev) => ({ ...prev, [orderId]: demoOrderItems[orderId] }));
      return;
    }
    if (!itemsByOrder[orderId]) {
      const items = await fetchOrderItems(orderId);
      setItemsByOrder((prev) => ({ ...prev, [orderId]: items }));
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    if (onCancelOrder) {
      await onCancelOrder(orderId);
    } else {
      await updateOrderStatus(orderId, { status: 'cancelled' });
    }
    onRefresh();
  };

  const handleSubmitDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeTarget || disputeDetails.trim().length < 5) return;
    setSubmitting(true);
    try {
      if (onSubmitDispute) {
        await onSubmitDispute({
          order: disputeTarget,
          reason: disputeReason,
          details: disputeDetails,
        });
      } else {
        await createOrderDispute({
          order: disputeTarget,
          reason: disputeReason,
          details: disputeDetails,
        });
      }
      setDisputeTarget(null);
      setDisputeDetails('');
      onRefresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="pb-5 border-b border-zinc-200">
        <h1 className="font-display text-3xl font-semibold text-[#0B4A6F]">{dict.navOrders}</h1>
        <p className="text-xs text-zinc-600 mt-1">
          {lang === 'ar'
            ? 'طلباتك المباشرة لدى محلات البصريات في الأردن'
            : 'Orders routed directly to your selected Jordanian opticians'}
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-10 text-center text-sm text-zinc-600">
          {lang === 'ar' ? 'لا توجد طلبات حتى الآن.' : 'You have not placed any optical orders yet.'}
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const shop = shopMap.get(order.shopId);
            const items = demoOrderItems?.[order.id] ?? itemsByOrder[order.id];
            const isExpanded = expandedOrderId === order.id;

            return (
              <div key={order.id} className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-zinc-500">
                      <span className="font-mono font-semibold text-zinc-900">
                        {order.orderNumber}
                      </span>
                      <span>·</span>
                      <span>
                        {shop ? (lang === 'ar' ? shop.nameAr : shop.nameEn) : order.shopId}
                      </span>
                      <span>·</span>
                      <span className="uppercase font-mono">{order.paymentMethod}</span>
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">
                      {order.customerCity} — {order.customerAddress}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-end">
                      <p className="font-mono text-sm font-semibold text-[#0B4A6F] tabular-nums">
                        {order.totalAmount.toFixed(3)} {dict.jod}
                      </p>
                      <p className="text-[11px] capitalize text-[#0B4A6F] font-semibold">
                        {order.status} · {order.paymentStatus}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleItems(order.id)}
                      className="px-3.5 py-2 rounded-lg border border-zinc-200 bg-zinc-50 text-xs font-medium text-[#0B4A6F] hover:bg-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isExpanded
                        ? lang === 'ar'
                          ? 'إخفاء التفاصيل'
                          : 'Hide Items'
                        : lang === 'ar'
                          ? 'تفاصيل الطلب'
                          : 'View Items'}
                    </button>
                  </div>
                </div>

                {order.trackingNumber && (
                  <p className="text-xs font-mono text-zinc-600">
                    Tracking: {order.trackingNumber}
                  </p>
                )}

                {isExpanded && (
                  <div className="pt-4 border-t border-zinc-200 space-y-3">
                    {items ? (
                      <div className="space-y-2">
                        {items.map((it) => {
                          const rxSummary = formatEyePowerSelectionSummary(
                            it.attributesSnapshot?.eyePowerSelection as EyePowerSelection | undefined,
                            lang
                          );
                          return (
                            <div key={it.id} className="flex items-start justify-between gap-4 text-xs">
                              <div>
                                <span className="text-zinc-800 font-medium">
                                  {it.productName} × {it.quantity}
                                </span>
                                {rxSummary && (
                                  <p className="font-mono text-[11px] text-[#0B4A6F] mt-0.5">
                                    {rxSummary}
                                  </p>
                                )}
                              </div>
                              <span className="font-mono tabular-nums text-zinc-900 shrink-0">
                                {it.totalPrice.toFixed(3)} {dict.jod}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-400">Loading items...</p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      {shop && (
                        <a
                          href={`https://wa.me/${shop.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                            `Hello ${shop.nameEn}, checking on my Optics Arabia order ${order.orderNumber}.`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-700/30 bg-emerald-50 text-emerald-900 text-xs font-medium whitespace-nowrap shrink-0"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{dict.contactWhatsApp}</span>
                        </a>
                      )}
                      {order.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => handleCancelOrder(order.id)}
                          className="px-3.5 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-medium hover:bg-red-50 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {lang === 'ar' ? 'إلغاء الطلب' : 'Cancel Order'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDisputeTarget(order)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-800 text-xs font-medium hover:bg-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-[#FF6845]" />
                        <span>{lang === 'ar' ? 'فتح شكوى' : 'Report Issue'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Disputes List */}
      {disputes.length > 0 && (
        <section className="bg-white border border-zinc-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#0B4A6F]">
            {lang === 'ar' ? 'الشكاوى والملاحظات المفتوحة' : 'Order Disputes & Resolution'}
          </h2>
          {disputes.map((d) => (
            <div key={d.id} className="p-3.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-mono font-semibold text-zinc-900">{d.orderNumber}</span>
                <span className="capitalize font-semibold text-[#0B4A6F]">{d.status}</span>
              </div>
              <p className="font-medium text-zinc-800">{d.reason}</p>
              <p className="text-zinc-600">{d.details}</p>
              {d.resolutionNote && (
                <p className="text-emerald-800 pt-1">Admin note: {d.resolutionNote}</p>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Dispute Modal */}
      {disputeTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitDispute}
            className="bg-white border border-zinc-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-base font-semibold text-[#0B4A6F]">
              {lang === 'ar' ? 'رفع شكوى للطلب' : 'Report Issue for'}{' '}
              <span className="font-mono">{disputeTarget.orderNumber}</span>
            </h3>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Reason</label>
              <select
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
              >
                <option value="Frame fit / prescription mismatch">
                  Frame fit / prescription mismatch
                </option>
                <option value="Delayed delivery">Delayed delivery</option>
                <option value="Damaged packaging / item">Damaged packaging / item</option>
                <option value="CliQ payment reconciliation">CliQ payment reconciliation</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Details</label>
              <textarea
                rows={3}
                required
                minLength={5}
                value={disputeDetails}
                onChange={(e) => setDisputeDetails(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDisputeTarget(null)}
                className="px-4 py-2 rounded-lg border border-zinc-200 text-xs font-medium hover:bg-zinc-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit Dispute'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
