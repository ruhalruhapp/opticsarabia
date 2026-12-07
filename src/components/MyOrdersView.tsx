import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  MapPin,
  MessageCircle,
  Navigation,
  Package,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react';
import { t } from '../data/i18n.ts';
import { uploadVerifiedAsset } from '../lib/firebase.ts';
import {
  anonymizeCustomerAccount,
  cancelRetailOrderWithRestock,
  createOrderDispute,
  deletePrescription,
  fetchOrderItems,
  requestRetailReturn,
  savePrescription,
  updateUserNotificationPreferences,
} from '../services/firestoreService.ts';
import {
  Dispute,
  EyePowerSelection,
  Invoice,
  Language,
  NotificationPreferences,
  Order,
  OrderItem,
  OrderStatus,
  Prescription,
  RetailOrderEvent,
  ReturnRequest,
  Shop,
  UserProfile,
} from '../types/optics.ts';
import { ADD_OPTIONS, AXIS_OPTIONS, CYLINDER_OPTIONS, formatEyePowerSelectionSummary, PD_OPTIONS, SPHERE_OPTIONS } from '../utils/eyePower.ts';
import { formatAmmanDateTime, formatJOD, getRetailStatusLabel, normalizeJordanPhone } from '../utils/jordanOptics.ts';
import { GUEST_ORDERS_STORAGE_KEY, SavedGuestOrderSummary } from './CartDrawer.tsx';

interface GuestOrderDetail {
  orderId: string;
  orderNumber: string;
  lookupCode: string;
  shopNameEn: string;
  shopNameAr: string;
  customerName: string;
  customerPhone: string;
  customerCity: string;
  customerAddress: string;
  paymentMethod: string;
  status: string;
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  shippingCost: number;
  totalAmount: number;
  invoiceNumber: string;
  createdAt: string;
  items: {
    productId: string;
    sku: string;
    nameEn: string;
    nameAr: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }[];
}

interface MyOrdersViewProps {
  lang: Language;
  user: UserProfile | null;
  orders: Order[];
  disputes: Dispute[];
  shops: Shop[];
  invoices?: Invoice[];
  returns?: ReturnRequest[];
  prescriptions?: Prescription[];
  demoOrderItems?: Record<string, OrderItem[]>;
  onRequestSignIn: () => void;
  onOpenCredentials?: () => void;
  onRefresh: () => void;
  onCancelOrder?: (order: Order, cancelReason: string) => Promise<void>;
  onRequestReturn?: (params: {
    order: Order;
    reason: string;
    itemCondition: ReturnRequest['itemCondition'];
    restockItems: boolean;
  }) => Promise<void>;
  onSavePrescription?: (rx: Omit<Prescription, 'id' | 'createdAt'>) => Promise<void>;
  onDeletePrescription?: (rxId: string) => Promise<void>;
  onSubmitDispute?: (params: { order: Order; reason: string; details: string }) => Promise<void>;
  onUpdateNotificationPreferences?: (prefs: NotificationPreferences) => Promise<void>;
  onAnonymizeAccount?: () => Promise<void>;
}

export function MyOrdersView({
  lang,
  user,
  orders,
  disputes,
  shops,
  invoices = [],
  returns = [],
  prescriptions = [],
  demoOrderItems,
  onRequestSignIn,
  onOpenCredentials,
  onRefresh,
  onCancelOrder,
  onRequestReturn,
  onSavePrescription,
  onDeletePrescription,
  onSubmitDispute,
  onUpdateNotificationPreferences,
  onAnonymizeAccount,
}: MyOrdersViewProps) {
  const dict = t(lang);
  const shopMap = new Map(shops.map((s) => [s.id, s]));

  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(() => {
    const active = orders.find((o) => o.status === 'out_for_delivery');
    return active ? active.id : null;
  });
  const didAutoExpandRef = useRef(Boolean(orders.some((o) => o.status === 'out_for_delivery')));
  const [itemsByOrder, setItemsByOrder] = useState<Record<string, OrderItem[]>>({});
  const [disputeTarget, setDisputeTarget] = useState<Order | null>(null);
  const [disputeReason, setDisputeReason] = useState('Frame fit / prescription mismatch');
  const [disputeDetails, setDisputeDetails] = useState('');
  const [returnTarget, setReturnTarget] = useState<Order | null>(null);
  const [returnCondition, setReturnCondition] =
    useState<ReturnRequest['itemCondition']>('unopened');
  const [returnReason, setReturnReason] = useState('');
  const [activeInvoice, setActiveInvoice] = useState<Invoice | null>(null);
  const [jofotaraSubmitting, setJofotaraSubmitting] = useState(false);
  const [jofotaraResult, setJofotaraResult] = useState<{
    status: string;
    message?: string;
    ublXmlPreview?: string;
  } | null>(null);
  const [showUblXml, setShowUblXml] = useState(false);

  const [showAddRx, setShowAddRx] = useState(false);
  const [rxLabel, setRxLabel] = useState('');
  const [rxOdSphere, setRxOdSphere] = useState('-1.50');
  const [rxOdCyl, setRxOdCyl] = useState('0.00');
  const [rxOdAxis, setRxOdAxis] = useState(90);
  const [rxOdAdd, setRxOdAdd] = useState('');
  const [rxOsSphere, setRxOsSphere] = useState('-1.50');
  const [rxOsCyl, setRxOsCyl] = useState('0.00');
  const [rxOsAxis, setRxOsAxis] = useState(90);
  const [rxOsAdd, setRxOsAdd] = useState('');
  const [rxPd, setRxPd] = useState(62);
  const [rxOptometrist, setRxOptometrist] = useState('');
  const [rxDocUrl, setRxDocUrl] = useState('');
  const [rxUploading, setRxUploading] = useState(false);
  const [rxUploadMsg, setRxUploadMsg] = useState<string | null>(null);
  const [rxConsent, setRxConsent] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Guest Order Tracker state
  const [savedGuestOrders, setSavedGuestOrders] = useState<SavedGuestOrderSummary[]>([]);
  const [guestLookupNum, setGuestLookupNum] = useState('');
  const [guestLookupPhone, setGuestLookupPhone] = useState('+96279');
  const [guestLookupBusy, setGuestLookupBusy] = useState(false);
  const [guestLookupErr, setGuestLookupErr] = useState<string | null>(null);
  const [guestOrderFound, setGuestOrderFound] = useState<GuestOrderDetail | null>(null);

  // PDPL Preferences & Erasure confirmation state
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(
    user?.notificationPreferences || { inApp: true, whatsapp: true, email: true }
  );
  const [prefsNotice, setPrefsNotice] = useState<string | null>(null);
  const [confirmEraseStep, setConfirmEraseStep] = useState(false);
  const [erasingAccount, setErasingAccount] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(GUEST_ORDERS_STORAGE_KEY);
      if (raw) {
        const list = JSON.parse(raw) as SavedGuestOrderSummary[];
        setSavedGuestOrders(list);
        if (list[0]) {
          setGuestLookupNum((prev) => prev || list[0].orderNumber);
          setGuestLookupPhone((prev) => (prev === '+96279' ? list[0].phone : prev));
        }
      }
    } catch {
      // Ignore storage read issues cleanly
    }
  }, []);

  useEffect(() => {
    if (user?.notificationPreferences) {
      setNotifPrefs(user.notificationPreferences);
    }
  }, [user?.notificationPreferences]);

  useEffect(() => {
    if (didAutoExpandRef.current) return;
    const active = orders.find((o) => o.status === 'out_for_delivery');
    if (active) {
      didAutoExpandRef.current = true;
      setExpandedOrderId(active.id);
    }
  }, [orders]);

  const handleGuestLookup = async (orderNum: string, phone: string) => {
    setGuestLookupErr(null);
    setGuestOrderFound(null);
    const cleanedNum = orderNum.trim();
    const cleanedPhone = normalizeJordanPhone(phone);
    if (!cleanedNum || !cleanedPhone) {
      setGuestLookupErr(
        lang === 'ar'
          ? 'يرجى إدخال رقم طلب الضيف ورقم الهاتف الأردني.'
          : 'Enter your guest order number and Jordan mobile number.'
      );
      return;
    }
    setGuestLookupBusy(true);
    try {
      const resp = await fetch(
        `/api/orders/guest-lookup?orderNumber=${encodeURIComponent(cleanedNum)}&phone=${encodeURIComponent(cleanedPhone)}`
      );
      const data = (await resp.json()) as { error?: string; order?: GuestOrderDetail };
      if (!resp.ok || !data.order) {
        setGuestLookupErr(data.error || 'Guest order not found.');
        return;
      }
      setGuestOrderFound(data.order);
    } catch {
      setGuestLookupErr('Unable to query guest order lookup right now.');
    } finally {
      setGuestLookupBusy(false);
    }
  };

  const renderLogisticsTimeline = (
    status: OrderStatus,
    customerCity: string,
    shippingMethod?: string,
    statusHistory?: RetailOrderEvent[],
    routeContext?: {
      shopName?: string;
      shopCity?: string;
      customerAddress?: string;
      trackingNumber?: string;
    }
  ) => {
    const milestones: {
      key: string;
      labelEn: string;
      labelAr: string;
      matches: OrderStatus[];
      isCourierStep?: boolean;
    }[] = [
      { key: 'placed', labelEn: 'Confirmed', labelAr: 'تأكيد الطلب', matches: ['pending', 'confirmed'] },
      { key: 'lab', labelEn: 'Lab & Prep', labelAr: 'تجهيز العدسات', matches: ['preparing', 'processing'] },
      { key: 'shipped', labelEn: 'Dispatched', labelAr: 'تم الشحن', matches: ['shipped'] },
      {
        key: 'out_for_delivery',
        labelEn: 'Out for Delivery',
        labelAr: 'قيد التوصيل مع المندوب',
        matches: ['out_for_delivery'],
        isCourierStep: true,
      },
      { key: 'delivered', labelEn: 'Delivered', labelAr: 'تم التسليم', matches: ['delivered', 'completed'] },
    ];

    const stageForStatus = (s: OrderStatus): number => {
      if (s === 'pending' || s === 'confirmed') return 0;
      if (s === 'preparing' || s === 'processing') return 1;
      if (s === 'shipped') return 2;
      if (s === 'out_for_delivery') return 3;
      if (s === 'delivered' || s === 'completed') return 4;
      return -1;
    };

    const isException = ['cancelled', 'failed', 'return_requested', 'returned', 'refunded'].includes(
      status
    );
    let activeIdx = stageForStatus(status);
    if (activeIdx === -1 && statusHistory && statusHistory.length > 0) {
      const reached = statusHistory
        .map((ev) => stageForStatus(ev.toStatus))
        .filter((idx) => idx >= 0);
      activeIdx = reached.length > 0 ? Math.max(...reached) : 0;
    }
    if (activeIdx === -1) activeIdx = 0;

    const originLabel = routeContext?.shopName
      ? `${routeContext.shopName} (${routeContext.shopCity || customerCity})`
      : lang === 'ar'
        ? `مركز التجهيز · ${customerCity}`
        : `Optician Hub · ${customerCity}`;
    const destinationLabel = routeContext?.customerAddress
      ? `${customerCity} — ${routeContext.customerAddress}`
      : customerCity;

    return (
      <div
        className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 space-y-3"
        data-testid="order-logistics-timeline"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-semibold text-[#0B4A6F] flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5 text-[#FF6845]" />
            <span>
              {lang === 'ar'
                ? 'مسار التوصيل المحلي في الأردن'
                : 'Jordan Local Logistics Progress'}
            </span>
          </p>
          <span className="text-[11px] font-mono text-zinc-600">
            {customerCity}
            {shippingMethod ? ` · ${shippingMethod}` : ''}
          </span>
        </div>

        <div className="grid grid-cols-5 gap-2 items-start">
          {milestones.map((step, idx) => {
            const isCompleted = !isException ? idx < activeIdx : idx <= activeIdx;
            const isCurrent = !isException && idx === activeIdx;
            const isCourierHighlight = step.isCourierStep && (isCurrent || isCompleted);

            return (
              <div key={step.key} className="relative flex flex-col items-center text-center gap-1.5">
                {idx < milestones.length - 1 && (
                  <div
                    className={`hidden sm:block absolute top-3.5 start-1/2 w-full h-0.5 ${
                      idx < activeIdx ? 'bg-[#0B4A6F]' : 'bg-zinc-200'
                    }`}
                  />
                )}
                <div
                  data-timeline-step={step.key}
                  data-timeline-state={isCurrent ? 'current' : isCompleted ? 'completed' : 'upcoming'}
                  className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center border text-[11px] transition-colors ${
                    isCurrent && step.isCourierStep
                      ? 'bg-[#FF6845] border-[#FF6845] text-white ring-4 ring-[#FF6845]/20'
                      : isCurrent
                        ? 'bg-[#0B4A6F] border-[#0B4A6F] text-white ring-4 ring-[#0B4A6F]/15'
                        : isCompleted
                          ? 'bg-[#0B4A6F] border-[#0B4A6F] text-white'
                          : 'bg-white border-zinc-300 text-zinc-400'
                  }`}
                >
                  {step.isCourierStep ? (
                    <Truck className="w-3.5 h-3.5" />
                  ) : step.key === 'delivered' ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <span className="font-mono font-semibold">{idx + 1}</span>
                  )}
                </div>
                <span
                  className={`text-[10px] leading-tight font-medium ${
                    isCurrent && step.isCourierStep
                      ? 'text-[#D94322] font-semibold'
                      : isCourierHighlight || isCurrent || isCompleted
                        ? 'text-[#0B4A6F] font-semibold'
                        : 'text-zinc-500'
                  }`}
                >
                  {lang === 'ar' ? step.labelAr : step.labelEn}
                </span>
              </div>
            );
          })}
        </div>

        {status === 'out_for_delivery' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#FFF2EE] border border-[#FF6845]/40 text-xs text-[#0B4A6F]">
              <Truck className="w-4 h-4 text-[#FF6845] shrink-0" />
              <span>
                {lang === 'ar'
                  ? `طلبك الآن مع مندوب التوصيل في ${customerCity} وفي طريقه إليك.`
                  : `Your order is currently with the local courier out for delivery in ${customerCity}.`}
              </span>
            </div>

            {/* Visual Delivery Map Overlay (Estimated Jordan Corridor — No Live GPS) */}
            <div
              data-testid="out-for-delivery-map"
              className="rounded-xl border border-zinc-200 bg-white overflow-hidden shadow-xs"
            >
              <div className="px-3.5 py-2.5 bg-[#0B4A6F] text-white flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold inline-flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-[#FF6845]" />
                  <span>
                    {lang === 'ar'
                      ? `خريطة التوصيل التقديرية — ${customerCity}`
                      : `Estimated Delivery Map — ${customerCity}`}
                  </span>
                </span>
                <span className="font-mono text-[10px] bg-white/15 px-2 py-0.5 rounded">
                  {lang === 'ar'
                    ? 'عرض تقديري · بدون GPS مباشر'
                    : 'Estimated Route Overlay · Live GPS Unavailable'}
                </span>
              </div>

              <div className="relative h-52 sm:h-56 w-full bg-[#EEF3F7] overflow-hidden select-none">
                {/* Stylized Urban Corridor & Neighborhood Map SVG */}
                <svg
                  viewBox="0 0 640 220"
                  className="w-full h-full"
                  preserveAspectRatio="xMidYMid slice"
                  role="img"
                  aria-label={
                    lang === 'ar'
                      ? `خريطة تقديرية لمسار التوصيل في ${customerCity}`
                      : `Estimated local delivery corridor map in ${customerCity}`
                  }
                >
                  <defs>
                    <pattern id="oj-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                      <path
                        d="M 32 0 L 0 0 0 32"
                        fill="none"
                        stroke="#D8E2EC"
                        strokeWidth="1"
                      />
                    </pattern>
                    <linearGradient id="oj-route-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#0B4A6F" />
                      <stop offset="65%" stopColor="#FF6845" />
                      <stop offset="100%" stopColor="#0B4A6F" stopOpacity="0.4" />
                    </linearGradient>
                  </defs>

                  <rect width="640" height="220" fill="url(#oj-grid)" />

                  {/* Urban blocks & parks */}
                  <rect x="44" y="28" width="90" height="52" rx="8" fill="#E3ECF3" />
                  <rect x="180" y="128" width="120" height="56" rx="8" fill="#E3ECF3" />
                  <rect x="348" y="24" width="108" height="48" rx="8" fill="#E3ECF3" />
                  <rect x="488" y="122" width="110" height="62" rx="8" fill="#E3ECF3" />

                  {/* Secondary road corridors */}
                  <path d="M 0 110 Q 190 78 360 112 T 640 98" stroke="#FFFFFF" strokeWidth="10" fill="none" />
                  <path d="M 165 0 L 210 220" stroke="#FFFFFF" strokeWidth="7" fill="none" />
                  <path d="M 420 0 L 390 220" stroke="#FFFFFF" strokeWidth="7" fill="none" />

                  {/* Estimated Route Corridor */}
                  <path
                    d="M 96 154 C 190 144, 240 82, 344 92 C 430 100, 480 68, 542 74"
                    stroke="#0B4A6F"
                    strokeOpacity="0.18"
                    strokeWidth="10"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M 96 154 C 190 144, 240 82, 344 92"
                    stroke="#0B4A6F"
                    strokeWidth="4"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M 344 92 C 430 100, 480 68, 542 74"
                    stroke="#FF6845"
                    strokeWidth="4"
                    strokeDasharray="7 6"
                    strokeLinecap="round"
                    fill="none"
                  />

                  {/* Origin Shop Marker */}
                  <g transform="translate(96, 154)">
                    <circle r="11" fill="#0B4A6F" stroke="#FFFFFF" strokeWidth="2.5" />
                    <circle r="3.5" fill="#FFFFFF" />
                  </g>

                  {/* Estimated Courier Transit Marker */}
                  <g transform="translate(344, 92)">
                    <circle r="22" fill="#FF6845" fillOpacity="0.2" />
                    <circle r="13" fill="#FF6845" stroke="#FFFFFF" strokeWidth="2.5" />
                    <circle r="4" fill="#FFFFFF" />
                  </g>

                  {/* Destination Neighborhood Marker */}
                  <g transform="translate(542, 74)">
                    <circle r="15" fill="#0B4A6F" fillOpacity="0.14" />
                    <path
                      d="M0 -18 C-6 -18 -11 -13 -11 -7 C-11 0 0 9 0 9 C0 9 11 0 11 -7 C11 -13 6 -18 0 -18 Z"
                      fill="#ED4968"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                    <circle cx="0" cy="-7.5" r="3.2" fill="#FFFFFF" />
                  </g>
                </svg>

                {/* Overlay Floating Cards: Origin / Courier / Destination */}
                <div className="absolute top-3 start-3 bg-white/95 backdrop-blur border border-zinc-200 rounded-lg px-2.5 py-1.5 shadow-xs text-[10.5px] max-w-[205px]">
                  <p className="font-bold text-[#0B4A6F] truncate">
                    {lang === 'ar' ? 'نقطة الانطلاق' : 'Dispatch Hub'}
                  </p>
                  <p className="text-zinc-600 truncate">{originLabel}</p>
                </div>

                <div className="absolute top-1/2 start-1/2 -translate-x-1/2 -translate-y-[125%] bg-[#102B55] text-white rounded-lg px-2.5 py-1 shadow-md text-[10.5px] whitespace-nowrap flex items-center gap-1.5">
                  <Truck className="w-3 h-3 text-[#FF6845]" />
                  <span className="font-semibold">
                    {lang === 'ar' ? 'المندوب في الطريق' : 'Courier En Route'}
                  </span>
                </div>

                <div className="absolute bottom-3 end-3 bg-white/95 backdrop-blur border border-[#ED4968]/40 rounded-lg px-2.5 py-1.5 shadow-xs text-[10.5px] max-w-[235px]">
                  <p className="font-bold text-[#102B55] inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#ED4968] shrink-0" />
                    <span>{lang === 'ar' ? 'الوجهة المقدّرة' : 'Estimated Destination'}</span>
                  </p>
                  <p className="text-zinc-700 truncate">{destinationLabel}</p>
                </div>
              </div>

              <div className="px-3.5 py-2 bg-zinc-50 border-t border-zinc-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-700">
                <span className="font-medium">
                  {lang === 'ar'
                    ? 'نافذة التسليم التقديرية: ٢٥ – ٤٥ دقيقة'
                    : 'Estimated Arrival Window: 25 – 45 mins'}
                </span>
                <span className="font-mono text-zinc-600">
                  {routeContext?.trackingNumber
                    ? `${lang === 'ar' ? 'رقم التتبع:' : 'Ref:'} ${routeContext.trackingNumber}`
                    : `${customerCity} · ${shippingMethod || 'Local Courier'}`}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderGuestLookupSection = () => (
    <section className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[#0B4A6F] flex items-center gap-2">
            <Search className="w-4 h-4 text-[#FF6845]" />
            <span>{dict.guestLookupTitle}</span>
          </h2>
          <p className="text-xs text-zinc-600 mt-0.5">
            {lang === 'ar'
              ? 'تتبع طلبات الضيوف باستخدام رقم الطلب ورقم الهاتف الأردني.'
              : 'Look up any guest order by order number and Jordan mobile phone without signing in.'}
          </p>
        </div>
      </div>

      {savedGuestOrders.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-zinc-500">
            {lang === 'ar' ? 'طلبات الضيوف الأخيرة:' : 'Recent guest orders:'}
          </span>
          {savedGuestOrders.slice(0, 4).map((g) => (
            <button
              key={g.orderNumber}
              type="button"
              onClick={() => {
                setGuestLookupNum(g.orderNumber);
                setGuestLookupPhone(g.phone);
                handleGuestLookup(g.orderNumber, g.phone);
              }}
              className="px-2.5 py-1 rounded border border-zinc-200 bg-zinc-50 text-[11px] font-mono text-[#0B4A6F] hover:bg-zinc-100 cursor-pointer"
            >
              {g.orderNumber} · {formatJOD(g.totalAmount)} {dict.jod}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleGuestLookup(guestLookupNum, guestLookupPhone);
        }}
        className="grid grid-cols-1 sm:grid-cols-3 gap-3"
      >
        <input
          type="text"
          value={guestLookupNum}
          onChange={(e) => setGuestLookupNum(e.target.value)}
          placeholder="OA-G-2026-1234"
          className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
        />
        <input
          type="text"
          value={guestLookupPhone}
          onChange={(e) => setGuestLookupPhone(e.target.value)}
          placeholder="+962791234567"
          className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
        />
        <button
          type="submit"
          disabled={guestLookupBusy}
          className="px-4 py-2 rounded-lg bg-[#0B4A6F] text-white text-xs font-semibold hover:bg-[#083854] cursor-pointer whitespace-nowrap shrink-0"
        >
          {guestLookupBusy ? 'Looking up...' : dict.guestLookupTitle}
        </button>
      </form>

      {guestLookupErr && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {guestLookupErr}
        </p>
      )}

      {guestOrderFound && (
        <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-mono font-semibold text-[#0B4A6F]">{guestOrderFound.orderNumber}</span>
              <span className="text-zinc-500"> · {lang === 'ar' ? guestOrderFound.shopNameAr : guestOrderFound.shopNameEn}</span>
            </div>
            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold uppercase">
              {guestOrderFound.status}
            </span>
          </div>
          <p className="text-zinc-700">
            {guestOrderFound.customerName} · {guestOrderFound.customerCity} — {guestOrderFound.customerAddress}
          </p>
          <div className="space-y-1 border-t border-zinc-200 pt-2">
            {guestOrderFound.items.map((it, idx) => (
              <div key={`${it.productId}_${idx}`} className="flex justify-between">
                <span>
                  {lang === 'ar' ? it.nameAr : it.nameEn} × {it.quantity}
                </span>
                <span className="font-mono">{formatJOD(it.totalPrice)} {dict.jod}</span>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-zinc-200 font-mono text-[11px] text-zinc-600">
            <div>Invoice: {guestOrderFound.invoiceNumber}</div>
            <div>VAT (16%): {formatJOD(guestOrderFound.taxAmount)}</div>
            <div>Shipping: {formatJOD(guestOrderFound.shippingCost)}</div>
            <div className="font-semibold text-[#0B4A6F]">Total: {formatJOD(guestOrderFound.totalAmount)} {dict.jod}</div>
          </div>
          {renderLogisticsTimeline(
            guestOrderFound.status as OrderStatus,
            guestOrderFound.customerCity,
            undefined,
            undefined,
            {
              shopName: lang === 'ar' ? guestOrderFound.shopNameAr : guestOrderFound.shopNameEn,
              shopCity: guestOrderFound.customerCity,
              customerAddress: guestOrderFound.customerAddress,
            }
          )}
        </div>
      )}
    </section>
  );

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-12 space-y-6">
        <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-10 text-center space-y-4">
          <Package className="w-8 h-8 text-[#0B4A6F] mx-auto" />
          <h1 className="font-display text-3xl font-semibold text-[#0B4A6F]">{dict.navOrders}</h1>
          <p className="text-sm text-zinc-700">
            {lang === 'ar'
              ? 'سجّل الدخول لعرض طلباتك وتتبع الشحن والفواتير الضريبية والوصفات المحفوظة، أو تتبع طلب ضيف أدناه.'
              : 'Sign in with Google or open Test Credentials for full order & Rx management, or track a guest order below.'}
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
        {renderGuestLookupSection()}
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

  const handleCancelOrder = async (order: Order) => {
    const reason = 'Cancelled by customer prior to dispatch';
    if (onCancelOrder) {
      await onCancelOrder(order, reason);
    } else {
      await cancelRetailOrderWithRestock({
        order,
        actorId: user.uid,
        actorName: user.fullName,
        cancelReason: reason,
      });
    }
    onRefresh();
  };

  const handleSubmitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget || returnReason.trim().length < 3) return;
    setSubmitting(true);
    try {
      const payload = {
        order: returnTarget,
        reason: returnReason.trim(),
        itemCondition: returnCondition,
        restockItems: returnCondition !== 'defective',
      };
      if (onRequestReturn) {
        await onRequestReturn(payload);
      } else {
        await requestRetailReturn(payload);
      }
      setReturnTarget(null);
      setReturnReason('');
      onRefresh();
    } finally {
      setSubmitting(false);
    }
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

  const handleRxFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRxUploadMsg(null);
    setRxUploading(true);
    try {
      const uploaded = await uploadVerifiedAsset(`prescriptions/${user.uid}`, file);
      setRxDocUrl(uploaded.url);
      setRxUploadMsg(`Uploaded ${uploaded.fileName}`);
    } catch (err) {
      setRxUploadMsg(
        err instanceof Error
          ? `${err.message} Rx scan not uploaded; measurements will still save.`
          : 'Storage upload unavailable in demo session.'
      );
    } finally {
      setRxUploading(false);
    }
  };

  const handleSaveNewRx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rxLabel.trim() || !rxConsent) return;
    setSubmitting(true);
    try {
      const payload: Omit<Prescription, 'id' | 'createdAt'> = {
        customerId: user.uid,
        label: rxLabel.trim(),
        patientName: user.fullName,
        odSphere: rxOdSphere,
        odCylinder: rxOdCyl !== '0.00' ? rxOdCyl : undefined,
        odAxis: rxOdCyl !== '0.00' ? rxOdAxis : undefined,
        odAdd: rxOdAdd || undefined,
        osSphere: rxOsSphere,
        osCylinder: rxOsCyl !== '0.00' ? rxOsCyl : undefined,
        osAxis: rxOsCyl !== '0.00' ? rxOsAxis : undefined,
        osAdd: rxOsAdd || undefined,
        pdMm: rxPd,
        source: rxOptometrist.trim() ? 'optometrist' : 'self',
        optometristName: rxOptometrist.trim() || undefined,
        documentUrl: rxDocUrl || undefined,
        verified: Boolean(rxDocUrl),
        issueDate: new Date().toISOString().slice(0, 10),
        consentGiven: rxConsent,
      };
      if (onSavePrescription) {
        await onSavePrescription(payload);
      } else {
        await savePrescription(
          {
            ...payload,
            id: `rx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            createdAt: new Date().toISOString(),
          },
          true
        );
      }
      setRxLabel('');
      setRxOptometrist('');
      setRxDocUrl('');
      setRxUploadMsg(null);
      setShowAddRx(false);
      onRefresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitJoFotara = async (inv: Invoice) => {
    setJofotaraSubmitting(true);
    setJofotaraResult(null);
    try {
      const resp = await fetch('/api/invoices/jofotara-submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceNumber: inv.invoiceNumber,
          issuedAt: inv.issuedAt,
          sellerLegalName: inv.sellerLegalName,
          sellerTaxNumber: inv.sellerTaxNumber,
          buyerName: inv.buyerName,
          taxableAmount: inv.taxableAmount,
          taxAmount: inv.taxAmount,
          totalAmount: inv.totalAmount,
          currency: inv.currency,
        }),
      });
      const data = (await resp.json()) as {
        jofotaraStatus?: Invoice['jofotaraStatus'];
        message?: string;
        error?: string;
        ublXmlPreview?: string;
      };
      const nextStatus = data.jofotaraStatus || 'pending_submission';
      setActiveInvoice((prev) => (prev ? { ...prev, jofotaraStatus: nextStatus } : prev));
      setJofotaraResult({
        status: nextStatus,
        message: data.message || data.error || 'JoFotara UBL 2.1 XML validated.',
        ublXmlPreview: data.ublXmlPreview,
      });
    } catch {
      setJofotaraResult({
        status: 'pending_submission',
        message: 'Unable to reach JoFotara endpoint right now.',
      });
    } finally {
      setJofotaraSubmitting(false);
    }
  };

  const handleSavePrefs = async (next: NotificationPreferences) => {
    setNotifPrefs(next);
    setPrefsNotice(null);
    try {
      if (onUpdateNotificationPreferences) {
        await onUpdateNotificationPreferences(next);
      } else {
        await updateUserNotificationPreferences(user.uid, next);
      }
      setPrefsNotice(lang === 'ar' ? 'تم حفظ تفضيلات الإشعارات.' : 'Notification preferences saved.');
    } catch {
      setPrefsNotice('Unable to save notification preferences.');
    }
  };

  const handleConfirmAnonymize = async () => {
    setErasingAccount(true);
    try {
      if (onAnonymizeAccount) {
        await onAnonymizeAccount();
      } else {
        await anonymizeCustomerAccount(user.uid);
      }
      setConfirmEraseStep(false);
      onRefresh();
    } finally {
      setErasingAccount(false);
    }
  };

  const handleExportCustomerJson = () => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      standard: 'Jordan PDPL Data Portability Export',
      profile: {
        uid: user.uid,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        preferredLanguage: user.preferredLanguage,
      },
      prescriptions,
      orders,
      invoices,
      returns,
      disputes,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `optijordan-my-data-${user.uid}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="pb-5 border-b border-zinc-200 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0B4A6F]">{dict.navOrders}</h1>
          <p className="text-xs text-zinc-600 mt-1">
            {lang === 'ar'
              ? 'طلباتك المباشرة، الفواتير الضريبية، الإرجاع، وسجل الوصفات الطبية المحفوظة'
              : 'Direct optical orders, 16% VAT tax invoices, return requests, and PDPL prescription vault'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCustomerJson}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 bg-white text-xs font-semibold text-[#0B4A6F] hover:bg-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#FF6845]" />
          <span>{dict.exportDataJson}</span>
        </button>
      </div>

      {/* Orders List */}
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
            const orderInvoice = invoices.find((inv) => inv.orderId === order.id);
            const orderReturn = returns.find((ret) => ret.orderId === order.id);
            const canCancel = ['pending', 'confirmed', 'preparing'].includes(order.status);
            const canReturn = ['delivered', 'completed'].includes(order.status) && !orderReturn;

            return (
              <div
                key={order.id}
                className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4 shadow-xs"
              >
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

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="text-end">
                      <p className="font-mono text-sm font-semibold text-[#0B4A6F] tabular-nums">
                        {formatJOD(order.totalAmount)} {dict.jod}
                      </p>
                      <p
                        className={`text-[11px] font-semibold inline-flex items-center gap-1 ${
                          order.status === 'out_for_delivery'
                            ? 'text-[#D94322]'
                            : 'text-[#0B4A6F]'
                        }`}
                      >
                        {order.status === 'out_for_delivery' && <Truck className="w-3 h-3" />}
                        <span>
                          {getRetailStatusLabel(order.status, lang)} · {order.paymentStatus}
                        </span>
                      </p>
                    </div>

                    {orderInvoice && (
                      <button
                        type="button"
                        onClick={() => {
                          setJofotaraResult(null);
                          setShowUblXml(false);
                          setActiveInvoice(orderInvoice);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-[#0B4A6F] hover:bg-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>{dict.viewTaxInvoice}</span>
                      </button>
                    )}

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

                {orderReturn && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    {lang === 'ar' ? 'حالة طلب الإرجاع:' : 'Return Request:'}{' '}
                    <span className="font-semibold uppercase">{orderReturn.status}</span> —{' '}
                    {orderReturn.reason}
                  </div>
                )}

                {isExpanded && (
                  <div className="pt-4 border-t border-zinc-200 space-y-4">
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
                                {formatJOD(it.totalPrice)} {dict.jod}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-400">Loading items...</p>
                    )}

                    {/* Financials Snapshot */}
                    {(order.taxAmount !== undefined || order.discountAmount) && (
                      <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-3 text-[11px] text-zinc-700 grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
                        <div>
                          Subtotal: {formatJOD(order.subtotal)} {dict.jod}
                        </div>
                        {order.discountAmount ? (
                          <div className="text-emerald-700">
                            Discount: -{formatJOD(order.discountAmount)} {dict.jod}
                          </div>
                        ) : null}
                        {order.taxAmount !== undefined && (
                          <div>
                            VAT (16% incl.): {formatJOD(order.taxAmount)} {dict.jod}
                          </div>
                        )}
                        <div>
                          Shipping: {formatJOD(order.shippingCost)} {dict.jod}
                        </div>
                      </div>
                    )}

                    {renderLogisticsTimeline(
                      order.status,
                      order.customerCity,
                      order.shippingMethod,
                      order.statusHistory,
                      {
                        shopName: shop ? (lang === 'ar' ? shop.nameAr : shop.nameEn) : undefined,
                        shopCity: shop?.city,
                        customerAddress: order.customerAddress,
                        trackingNumber: order.trackingNumber,
                      }
                    )}

                    {/* Status Timeline */}
                    {order.statusHistory && order.statusHistory.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-semibold text-[#0B4A6F] flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'سجل حالة الطلب' : 'Order Timeline'}</span>
                        </p>
                        {order.statusHistory.map((ev) => {
                          const isOutForDelivery = ev.toStatus === 'out_for_delivery';
                          const isDelivered =
                            ev.toStatus === 'delivered' || ev.toStatus === 'completed';
                          return (
                            <div
                              key={ev.id}
                              className={`text-[11px] flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded border ${
                                isOutForDelivery
                                  ? 'bg-[#FFF2EE] border-[#FF6845]/40 text-[#0B4A6F]'
                                  : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                              }`}
                            >
                              <span className="inline-flex items-center gap-1.5">
                                {isOutForDelivery ? (
                                  <Truck className="w-3.5 h-3.5 text-[#FF6845] shrink-0" />
                                ) : isDelivered ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                ) : (
                                  <Clock className="w-3 h-3 text-zinc-400 shrink-0" />
                                )}
                                <strong className="text-zinc-900">
                                  {getRetailStatusLabel(ev.toStatus, lang)}
                                </strong>
                                {ev.note ? ` — ${ev.note}` : ''}
                              </span>
                              <span className="font-mono text-zinc-500">
                                {formatAmmanDateTime(ev.createdAt, lang)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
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
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => handleCancelOrder(order)}
                          className="px-3.5 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-medium hover:bg-red-50 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {lang === 'ar' ? 'إلغاء الطلب' : 'Cancel Order'}
                        </button>
                      )}
                      {canReturn && (
                        <button
                          type="button"
                          onClick={() => setReturnTarget(order)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#0B4A6F]/30 bg-white text-[#0B4A6F] text-xs font-medium hover:bg-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{dict.requestReturn}</span>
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

      {/* Saved Prescriptions Vault (PDPL) */}
      <section className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0B4A6F] flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#FF6845]" />
              <span>
                {lang === 'ar'
                  ? 'خزنة الوصفات الطبية المحفوظة (PDPL)'
                  : 'Saved Eye Prescriptions Vault (PDPL Consented)'}
              </span>
            </h2>
            <p className="text-xs text-zinc-600 mt-0.5">
              {lang === 'ar'
                ? 'احفظ قياسات العين اليمنى واليسرى لاستخدامها فوراً عند الطلب.'
                : 'Store OD/OS eye power measurements for one-click checkout autofill.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddRx((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B4A6F] text-white text-xs font-semibold hover:bg-[#083854] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'إضافة وصفة' : 'Add Prescription'}</span>
          </button>
        </div>

        {showAddRx && (
          <form
            onSubmit={handleSaveNewRx}
            className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={rxLabel}
                onChange={(e) => setRxLabel(e.target.value)}
                placeholder={lang === 'ar' ? 'اسم الوصفة (مثال: نظارة القيادة)' : 'Label (e.g. Distance Glasses)'}
                className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
              />
              <input
                type="text"
                value={rxOptometrist}
                onChange={(e) => setRxOptometrist(e.target.value)}
                placeholder={lang === 'ar' ? 'اسم فاحص النظر / العيادة (اختياري)' : 'Optometrist / Clinic (optional)'}
                className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-white border border-zinc-200 rounded-lg p-3 space-y-2">
                <p className="text-xs font-semibold text-[#0B4A6F]">{dict.rightEye}</p>
                <div className="grid grid-cols-4 gap-2">
                  <select value={rxOdSphere} onChange={(e) => setRxOdSphere(e.target.value)} className="px-2 py-1 border border-zinc-200 rounded text-xs font-mono">
                    {SPHERE_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <select value={rxOdCyl} onChange={(e) => setRxOdCyl(e.target.value)} className="px-2 py-1 border border-zinc-200 rounded text-xs font-mono">
                    {CYLINDER_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <select value={rxOdAxis} disabled={rxOdCyl === '0.00'} onChange={(e) => setRxOdAxis(Number(e.target.value))} className="px-2 py-1 border border-zinc-200 rounded text-xs font-mono">
                    {AXIS_OPTIONS.map((a) => <option key={a} value={a}>{a}°</option>)}
                  </select>
                  <select value={rxOdAdd} onChange={(e) => setRxOdAdd(e.target.value)} className="px-2 py-1 border border-zinc-200 rounded text-xs font-mono">
                    <option value="">ADD</option>
                    {ADD_OPTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
              </div>
              <div className="bg-white border border-zinc-200 rounded-lg p-3 space-y-2">
                <p className="text-xs font-semibold text-[#0B4A6F]">{dict.leftEye}</p>
                <div className="grid grid-cols-4 gap-2">
                  <select value={rxOsSphere} onChange={(e) => setRxOsSphere(e.target.value)} className="px-2 py-1 border border-zinc-200 rounded text-xs font-mono">
                    {SPHERE_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <select value={rxOsCyl} onChange={(e) => setRxOsCyl(e.target.value)} className="px-2 py-1 border border-zinc-200 rounded text-xs font-mono">
                    {CYLINDER_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <select value={rxOsAxis} disabled={rxOsCyl === '0.00'} onChange={(e) => setRxOsAxis(Number(e.target.value))} className="px-2 py-1 border border-zinc-200 rounded text-xs font-mono">
                    {AXIS_OPTIONS.map((a) => <option key={a} value={a}>{a}°</option>)}
                  </select>
                  <select value={rxOsAdd} onChange={(e) => setRxOsAdd(e.target.value)} className="px-2 py-1 border border-zinc-200 rounded text-xs font-mono">
                    <option value="">ADD</option>
                    {ADD_OPTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="text-zinc-600">{dict.pdLabel}:</span>
                <select value={rxPd} onChange={(e) => setRxPd(Number(e.target.value))} className="px-2.5 py-1 bg-white border border-zinc-200 rounded text-xs font-mono">
                  {PD_OPTIONS.map((pd) => <option key={pd} value={pd}>{pd} mm</option>)}
                </select>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-[#0B4A6F] font-medium hover:bg-zinc-100 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{rxUploading ? 'Uploading...' : dict.uploadFile}</span>
                  <input
                    type="file"
                    accept=".pdf,image/png,image/jpeg,image/webp"
                    onChange={handleRxFilePicked}
                    className="sr-only"
                  />
                </label>
                {rxUploadMsg && <span className="text-[11px] text-[#0B4A6F]">{rxUploadMsg}</span>}
              </div>
              <label className="flex items-center gap-2 text-[11px] text-zinc-700 cursor-pointer">
                <input type="checkbox" required checked={rxConsent} onChange={(e) => setRxConsent(e.target.checked)} />
                <span>{dict.rxConsentLabel}</span>
              </label>
              <button
                type="submit"
                disabled={submitting || rxUploading || !rxConsent}
                className="px-4 py-2 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {lang === 'ar' ? 'حفظ الوصفة' : 'Save Prescription'}
              </button>
            </div>
          </form>
        )}

        {prescriptions.length === 0 ? (
          <p className="text-xs text-zinc-500">
            {lang === 'ar' ? 'لا توجد وصفات محفوظة بعد.' : 'No saved prescriptions in your vault yet.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {prescriptions.map((rx) => (
              <div
                key={rx.id}
                className="p-3.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-zinc-900">{rx.label}</p>
                    {rx.verified && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-semibold">
                        Scan Attached
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-[11px] text-[#0B4A6F]">
                    OD: {rx.odSphere} {rx.odCylinder ? `/ ${rx.odCylinder}×${rx.odAxis}°` : ''} · OS:{' '}
                    {rx.osSphere} {rx.osCylinder ? `/ ${rx.osCylinder}×${rx.osAxis}°` : ''}
                    {rx.pdMm ? ` · PD ${rx.pdMm}mm` : ''}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {rx.optometristName || rx.source} · {rx.issueDate}
                  </p>
                  {rx.documentUrl && (
                    <a
                      href={rx.documentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block text-[11px] font-medium text-[#0B4A6F] underline"
                    >
                      View Prescription Scan
                    </a>
                  )}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (onDeletePrescription) {
                      await onDeletePrescription(rx.id);
                    } else {
                      await deletePrescription(rx.id);
                    }
                    onRefresh();
                  }}
                  className="text-zinc-400 hover:text-red-600 cursor-pointer"
                  aria-label="Delete prescription"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {renderGuestLookupSection()}

      {/* Jordan PDPL Notification Preferences & Account Erasure */}
      <section className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0B4A6F] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#FF6845]" />
              <span>{dict.notificationPrefsTitle}</span>
            </h2>
            <p className="text-xs text-zinc-600 mt-0.5">
              {lang === 'ar'
                ? 'اختر قنوات التنبيه لحالة الطلبات والفواتير الضريبية.'
                : 'Choose how Optics Arabia sends order updates, B2B notices, and tax invoice alerts.'}
            </p>
          </div>
          {prefsNotice && (
            <span className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-3 py-1">
              {prefsNotice}
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-6 text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={notifPrefs.inApp}
              onChange={(e) => handleSavePrefs({ ...notifPrefs, inApp: e.target.checked })}
            />
            <span>{lang === 'ar' ? 'إشعارات داخل المنصة' : 'In-App Notifications'}</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={notifPrefs.whatsapp}
              onChange={(e) => handleSavePrefs({ ...notifPrefs, whatsapp: e.target.checked })}
            />
            <span>{lang === 'ar' ? 'تحديثات واتساب' : 'WhatsApp Order Updates'}</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={notifPrefs.email}
              onChange={(e) => handleSavePrefs({ ...notifPrefs, email: e.target.checked })}
            />
            <span>{lang === 'ar' ? 'البريد الإلكتروني والفواتير' : 'Email Tax Receipts'}</span>
          </label>
        </div>

        <div className="pt-4 border-t border-zinc-200 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs space-y-0.5">
            <p className="font-semibold text-zinc-900 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-red-600" />
              <span>{dict.pdplEraseData}</span>
            </p>
            <p className="text-zinc-600">
              {lang === 'ar'
                ? 'يمسح جميع الوصفات الطبية المحفوظة ويُخفي بياناتك الشخصية مع إبقاء سجلات الفواتير الضريبية المطلوبة قانونياً.'
                : 'Deletes all stored optical prescriptions and anonymizes your personal profile while preserving statutory tax records.'}
            </p>
          </div>

          {!confirmEraseStep ? (
            <button
              type="button"
              onClick={() => setConfirmEraseStep(true)}
              className="px-3.5 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {dict.pdplEraseData}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmEraseStep(false)}
                className="px-3 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium hover:bg-zinc-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={erasingAccount}
                onClick={handleConfirmAnonymize}
                className="px-3.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
              >
                {erasingAccount ? 'Anonymizing...' : 'Confirm PDPL Anonymization'}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Disputes List */}
      {disputes.length > 0 && (
        <section className="bg-white border border-zinc-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#0B4A6F]">
            {lang === 'ar' ? 'الشكاوى والملاحظات المفتوحة' : 'Order Disputes & Resolution'}
          </h2>
          {disputes.map((d) => (
            <div
              key={d.id}
              className="p-3.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs space-y-1"
            >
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

      {/* Tax Invoice / Credit Note Modal */}
      {activeInvoice && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-zinc-200 rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between border-b border-zinc-200 pb-3">
              <div>
                <p className="text-[11px] font-mono uppercase text-[#0B4A6F] font-semibold">
                  {activeInvoice.invoiceType === 'credit_note'
                    ? 'Jordan ISTD Credit Note'
                    : 'Jordan ISTD Tax Invoice (16% VAT)'}
                </p>
                <h3 className="text-lg font-semibold text-zinc-900 font-mono">
                  {activeInvoice.invoiceNumber}
                </h3>
              </div>
              <span className="px-2 py-0.5 rounded bg-zinc-100 text-[11px] font-mono text-zinc-700">
                JoFotara: {activeInvoice.jofotaraStatus}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="space-y-0.5">
                <p className="text-zinc-500">Seller</p>
                <p className="font-semibold text-zinc-900">{activeInvoice.sellerLegalName}</p>
                {activeInvoice.sellerRegistrationNumber && (
                  <p className="font-mono text-[11px] text-zinc-600">
                    CR: {activeInvoice.sellerRegistrationNumber}
                  </p>
                )}
                {activeInvoice.sellerTaxNumber && (
                  <p className="font-mono text-[11px] text-zinc-600">
                    VAT TIN: {activeInvoice.sellerTaxNumber}
                  </p>
                )}
              </div>
              <div className="space-y-0.5">
                <p className="text-zinc-500">Buyer</p>
                <p className="font-semibold text-zinc-900">{activeInvoice.buyerName}</p>
                <p className="font-mono text-[11px] text-zinc-600">{activeInvoice.buyerPhone}</p>
                <p className="text-[11px] text-zinc-600">{activeInvoice.buyerAddress}</p>
              </div>
            </div>

            <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-4 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-600">Order Reference</span>
                <span className="font-mono font-semibold">{activeInvoice.orderNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600">{dict.taxableLabel}</span>
                <span className="font-mono">{formatJOD(activeInvoice.taxableAmount)} JOD</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600">{dict.vatLabel}</span>
                <span className="font-mono">{formatJOD(activeInvoice.taxAmount)} JOD</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600">Shipping</span>
                <span className="font-mono">{formatJOD(activeInvoice.shippingCost)} JOD</span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-[#0B4A6F] pt-2 border-t border-zinc-200">
                <span>Total (JOD)</span>
                <span className="font-mono">{formatJOD(activeInvoice.totalAmount)} JOD</span>
              </div>
            </div>

            {jofotaraResult && (
              <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-3 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[#0B4A6F]">{jofotaraResult.message}</span>
                  {jofotaraResult.ublXmlPreview && (
                    <button
                      type="button"
                      onClick={() => setShowUblXml((v) => !v)}
                      className="text-[11px] font-semibold text-[#0B4A6F] underline cursor-pointer shrink-0"
                    >
                      {showUblXml ? 'Hide XML' : 'Preview UBL 2.1 XML'}
                    </button>
                  )}
                </div>
                {showUblXml && jofotaraResult.ublXmlPreview && (
                  <pre className="p-2.5 bg-white border border-zinc-200 rounded text-[10px] font-mono overflow-x-auto max-h-40 text-zinc-700">
                    {jofotaraResult.ublXmlPreview}
                  </pre>
                )}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={jofotaraSubmitting}
                onClick={() => handleSubmitJoFotara(activeInvoice)}
                className="px-4 py-2 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] cursor-pointer"
              >
                {jofotaraSubmitting ? 'Validating UBL...' : 'Submit to JoFotara (ISTD)'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg border border-zinc-200 text-xs font-medium text-[#0B4A6F] hover:bg-zinc-50 cursor-pointer"
              >
                Print Invoice
              </button>
              <button
                type="button"
                onClick={() => setActiveInvoice(null)}
                className="px-4 py-2 rounded-lg bg-[#0B4A6F] text-white text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Return Request Modal */}
      {returnTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReturn}
            className="bg-white border border-zinc-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-base font-semibold text-[#0B4A6F]">
              {dict.requestReturn}: <span className="font-mono">{returnTarget.orderNumber}</span>
            </h3>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {lang === 'ar' ? 'حالة المنتج' : 'Item Condition'}
              </label>
              <select
                value={returnCondition}
                onChange={(e) =>
                  setReturnCondition(e.target.value as ReturnRequest['itemCondition'])
                }
                className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
              >
                <option value="unopened">Unopened / Sealed Box</option>
                <option value="unworn_frame">Unworn Frame (With Tags)</option>
                <option value="prescription_issue">Prescription / Lens Issue</option>
                <option value="defective">Defective / Transit Damage</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {lang === 'ar' ? 'سبب الإرجاع' : 'Return Reason'}
              </label>
              <textarea
                rows={3}
                required
                minLength={3}
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="px-4 py-2 rounded-lg border border-zinc-200 text-xs font-medium hover:bg-zinc-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] cursor-pointer"
              >
                {submitting ? 'Submitting...' : dict.requestReturn}
              </button>
            </div>
          </form>
        </div>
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
