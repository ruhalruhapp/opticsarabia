import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  Package,
  Plus,
  Trash2,
  Truck,
  XCircle,
} from 'lucide-react';
import { t } from '../../data/i18n.ts';
import {
  recordWholesalePayment,
  removeWholesaleProduct,
  sanitizeId,
  saveWholesaleProduct,
  updateB2BOrderStatus,
} from '../../services/firestoreService.ts';
import {
  B2BOrder,
  B2BOrderStatus,
  Language,
  ProductMaster,
  Shop,
  UserProfile,
  WholesalePaymentRecord,
  WholesalePaymentStatus,
  WholesaleProduct,
  WholesaleTier,
} from '../../types/optics.ts';

import {
  formatAmmanDateTime,
  formatJOD,
  getB2BStatusLabel,
  isBusinessApproved,
} from '../../utils/jordanOptics.ts';

interface WholesaleSupplierSectionProps {
  mode: 'offers' | 'orders';
  lang: Language;
  activeShop: Shop;
  user: UserProfile;
  productMasters: ProductMaster[];
  supplierOffers: WholesaleProduct[];
  incomingOrders: B2BOrder[];
  runAction: (label: string, fn: () => Promise<void>) => Promise<void>;
  onSaveOffer?: (offer: WholesaleProduct, isNew: boolean) => Promise<void>;
  onDeleteOffer?: (offerId: string) => Promise<void>;
  onUpdateOrderStatus?: (params: {
    order: B2BOrder;
    toStatus: B2BOrderStatus;
    changedById: string;
    changedByName: string;
    notes?: string;
    rejectionReason?: string;
    trackingNumber?: string;
    shippingMethod?: string;
    expectedDeliveryAt?: string;
  }) => Promise<void>;
  onRecordPayment?: (params: {
    order: B2BOrder;
    record: Omit<WholesalePaymentRecord, 'id' | 'wholesaleOrderId' | 'recordedAt'>;
    nextPaymentStatus: WholesalePaymentStatus;
  }) => Promise<void>;
}

const ORDER_STATUS_BADGES: Record<string, string> = {
  pending_supplier_confirmation: 'bg-amber-50 text-amber-800 border-amber-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  confirmed: 'bg-[#0B4A6F]/10 text-[#0B4A6F] border-[#0B4A6F]/30',
  preparing: 'bg-sky-50 text-sky-800 border-sky-200',
  dispatched: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  delivered: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  received: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  completed: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  rejected: 'bg-red-50 text-red-700 border-red-200',
  cancelled: 'bg-zinc-100 text-zinc-600 border-zinc-200',
  cancelled_by_buyer: 'bg-zinc-100 text-zinc-600 border-zinc-200',
  cancelled_by_supplier: 'bg-zinc-100 text-zinc-600 border-zinc-200',
  return_requested: 'bg-amber-50 text-amber-800 border-amber-200',
  returned: 'bg-red-50 text-red-700 border-red-200',
};

export function WholesaleSupplierSection({
  mode,
  lang,
  activeShop,
  user,
  productMasters,
  supplierOffers,
  incomingOrders,
  runAction,
  onSaveOffer,
  onDeleteOffer,
  onUpdateOrderStatus,
  onRecordPayment,
}: WholesaleSupplierSectionProps) {
  const dict = t(lang);

  // Offer CRUD state
  const [showOfferForm, setShowOfferForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedMasterId, setSelectedMasterId] = useState<string>('');
  const [sku, setSku] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [category, setCategory] = useState('Eyeglass Frames');
  const [moq, setMoq] = useState(10);
  const [quantityIncrement, setQuantityIncrement] = useState(5);
  const [baseWholesalePrice, setBaseWholesalePrice] = useState(22);
  const [stockAvailable, setStockAvailable] = useState(150);
  const [availableFrom, setAvailableFrom] = useState('2026-01-01');
  const [availableUntil, setAvailableUntil] = useState('2027-12-31');
  const [isActive, setIsActive] = useState(true);
  const [tiers, setTiers] = useState<WholesaleTier[]>([
    { minQty: 10, maxQty: 24, unitPrice: 22 },
    { minQty: 25, unitPrice: 18.5 },
  ]);

  // Incoming Orders state
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(
    incomingOrders[0]?.id || null
  );
  const [rejectingOrderId, setRejectingOrderId] = useState<string | null>(null);
  const [rejectionReasonDraft, setRejectionReasonDraft] = useState('');
  const [statusNoteDraft, setStatusNoteDraft] = useState('');
  const [dispatchTrackingByOrder, setDispatchTrackingByOrder] = useState<Record<string, string>>({});
  const [dispatchMethodByOrder, setDispatchMethodByOrder] = useState<Record<string, string>>({});
  const [dispatchEtaByOrder, setDispatchEtaByOrder] = useState<Record<string, string>>({});

  // Payment Record state
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<WholesalePaymentRecord['paymentMethod']>('cliq');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [nextPayStatus, setNextPayStatus] = useState<WholesalePaymentStatus>('partially_paid');

  const resetOfferForm = () => {
    setEditingId(null);
    setSelectedMasterId('');
    setSku('');
    setNameEn('');
    setNameAr('');
    setCategory('Eyeglass Frames');
    setMoq(10);
    setQuantityIncrement(5);
    setBaseWholesalePrice(22);
    setStockAvailable(150);
    setAvailableFrom('2026-01-01');
    setAvailableUntil('2027-12-31');
    setIsActive(true);
    setTiers([
      { minQty: 10, maxQty: 24, unitPrice: 22 },
      { minQty: 25, unitPrice: 18.5 },
    ]);
  };

  const openEditOffer = (offer: WholesaleProduct) => {
    setEditingId(offer.id);
    setSelectedMasterId(offer.productMasterId || '');
    setSku(offer.sku);
    setNameEn(offer.nameEn);
    setNameAr(offer.nameAr);
    setCategory(offer.category || 'Eyeglass Frames');
    setMoq(offer.moq);
    setQuantityIncrement(offer.quantityIncrement ?? 1);
    setBaseWholesalePrice(offer.baseWholesalePrice);
    setStockAvailable(offer.stockAvailable);
    setAvailableFrom(offer.availableFrom || '2026-01-01');
    setAvailableUntil(offer.availableUntil || '2027-12-31');
    setIsActive(offer.isActive);
    setTiers(
      offer.tiers && offer.tiers.length > 0
        ? offer.tiers
        : [{ minQty: offer.moq, unitPrice: offer.baseWholesalePrice }]
    );
    setShowOfferForm(true);
  };

  const handleSelectMaster = (masterId: string) => {
    setSelectedMasterId(masterId);
    const pm = productMasters.find((m) => m.id === masterId);
    if (pm) {
      setSku(`B2B-${pm.modelCode}`);
      setNameEn(`${pm.nameEn} (Wholesale Case)`);
      setNameAr(`${pm.nameAr} (جملة)`);
    }
  };

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    const isNew = !editingId;
    const id = editingId || sanitizeId(`ws_${activeShop.id}_${Date.now().toString(36)}`);
    const cleanTiers = tiers
      .filter((tr) => tr.minQty > 0 && tr.unitPrice >= 0)
      .sort((a, b) => a.minQty - b.minQty);

    const payload: WholesaleProduct = {
      id,
      supplierBusinessId: activeShop.id,
      supplierOwnerId: activeShop.ownerId,
      supplierName: activeShop.nameEn,
      productMasterId: selectedMasterId || undefined,
      sku: sku.trim(),
      nameEn: nameEn.trim(),
      nameAr: nameAr.trim() || nameEn.trim(),
      category: category.trim() || 'Eyeglass Frames',
      moq: Math.max(1, Number(moq)),
      quantityIncrement: Math.max(1, Number(quantityIncrement)),
      baseWholesalePrice: Number(baseWholesalePrice),
      currency: 'JOD',
      tiers: cleanTiers.length > 0 ? cleanTiers : undefined,
      stockAvailable: Math.max(0, Number(stockAvailable)),
      availableFrom: availableFrom || undefined,
      availableUntil: availableUntil || undefined,
      isActive,
    };

    await runAction(
      lang === 'ar' ? 'جاري حفظ عرض الجملة...' : 'Saving wholesale offer...',
      async () => {
        await (onSaveOffer ?? saveWholesaleProduct)(payload, isNew);
        setShowOfferForm(false);
        resetOfferForm();
      }
    );
  };

  if (mode === 'offers') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0B4A6F]">
              {lang === 'ar'
                ? 'كتالوج عروض الجملة والأسعار المتدرجة'
                : 'Supplier Wholesale Catalog & Tiered Offers'}{' '}
              ({supplierOffers.length})
            </h2>
            <p className="text-xs text-zinc-600 mt-0.5">
              {lang === 'ar'
                ? 'حدد الحد الأدنى للطلب (MOQ)، مضاعفات الكمية، وشرائح الأسعار للمحلات المعتمدة.'
                : 'Publish B2B offers with MOQ, quantity increments, availability windows, and tier pricing.'}
            </p>
          </div>
          <button
            type="button"
            disabled={!isBusinessApproved(activeShop)}
            onClick={() => {
              resetOfferForm();
              setShowOfferForm((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] disabled:bg-zinc-200 disabled:text-zinc-500 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'إضافة عرض جملة' : 'Publish Wholesale Offer'}</span>
          </button>
        </div>

        {!isBusinessApproved(activeShop) && (
          <div className="border border-amber-200 bg-amber-50 rounded-xl p-4 text-xs text-amber-900">
            {lang === 'ar'
              ? 'يجب توثيق واعتماد حساب المورد من قبل الإدارة قبل نشر عروض الجملة. يمكنك رفع السجل التجاري والرخصة من تبويب التوثيق.'
              : 'Supplier KYB verification is required before publishing wholesale offers. Upload your commercial registration in the Verification & KYC tab.'}
          </div>
        )}

        {showOfferForm && (
          <form
            onSubmit={handleSaveOffer}
            className="bg-zinc-50 border border-zinc-200 rounded-xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#0B4A6F]">
                {editingId
                  ? lang === 'ar'
                    ? 'تعديل عرض الجملة'
                    : 'Edit Wholesale Offer'
                  : lang === 'ar'
                    ? 'نشر عرض جملة جديد'
                    : 'Create Wholesale Offer'}
              </h3>
              <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>{lang === 'ar' ? 'نشط للمحلات المعتمدة' : 'Active in B2B Channel'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  {lang === 'ar' ? 'قالب المنتج الأساسي (اختياري)' : 'Link Product Master (Optional)'}
                </label>
                <select
                  value={selectedMasterId}
                  onChange={(e) => handleSelectMaster(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
                >
                  <option value="">{lang === 'ar' ? 'مخصص / بدون قالب' : 'Custom SKU'}</option>
                  {productMasters.map((pm) => (
                    <option key={pm.id} value={pm.id}>
                      {pm.modelCode} — {lang === 'ar' ? pm.nameAr : pm.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">SKU</label>
                <input
                  type="text"
                  required
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="B2B-ACET-24PK"
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  {lang === 'ar' ? 'التصنيف' : 'Wholesale Category'}
                </label>
                <input
                  type="text"
                  required
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] text-zinc-600 mb-1">
                  {lang === 'ar' ? 'اسم العرض (بالإنجليزية)' : 'Offer Title (English)'}
                </label>
                <input
                  type="text"
                  required
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  placeholder="2026 Mazzucchelli Acetate Assortment Box"
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  {lang === 'ar' ? 'اسم العرض (بالعربية)' : 'Offer Title (Arabic)'}
                </label>
                <input
                  type="text"
                  required
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  placeholder="مجموعة إطارات أسيتات"
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">MOQ (Min Order Qty)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={moq}
                  onChange={(e) => setMoq(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  {lang === 'ar' ? 'مضاعفات الكمية' : 'Quantity Increment'}
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={quantityIncrement}
                  onChange={(e) => setQuantityIncrement(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  {lang === 'ar' ? 'السعر الأساسي (د.أ)' : 'Base Unit Price (JOD)'}
                </label>
                <input
                  type="number"
                  step="0.001"
                  min={0}
                  required
                  value={baseWholesalePrice}
                  onChange={(e) => setBaseWholesalePrice(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  {lang === 'ar' ? 'المخزون المتاح' : 'Stock Available'}
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={stockAvailable}
                  onChange={(e) => setStockAvailable(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  {lang === 'ar' ? 'متاح من تاريخ' : 'Available From'}
                </label>
                <input
                  type="date"
                  value={availableFrom}
                  onChange={(e) => setAvailableFrom(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  {lang === 'ar' ? 'متاح حتى تاريخ' : 'Available Until'}
                </label>
                <input
                  type="date"
                  value={availableUntil}
                  onChange={(e) => setAvailableUntil(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                />
              </div>
            </div>

            {/* Quantity Price Tiers */}
            <div className="bg-white border border-zinc-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#0B4A6F]">
                  {lang === 'ar' ? 'شرائح الأسعار حسب الكمية' : 'Quantity Tier Pricing'}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setTiers((prev) => [
                      ...prev,
                      {
                        minQty: (prev[prev.length - 1]?.minQty || moq) + quantityIncrement * 2,
                        unitPrice: Number((baseWholesalePrice * 0.85).toFixed(3)),
                      },
                    ])
                  }
                  className="text-xs font-semibold text-[#0B4A6F] hover:underline cursor-pointer"
                >
                  + {lang === 'ar' ? 'إضافة شريحة' : 'Add Tier'}
                </button>
              </div>
              <div className="space-y-2">
                {tiers.map((tier, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
                    <div>
                      <label className="block text-[10px] text-zinc-600 mb-1">Min Qty</label>
                      <input
                        type="number"
                        min={1}
                        value={tier.minQty}
                        onChange={(e) => {
                          const next = [...tiers];
                          next[idx] = { ...tier, minQty: Number(e.target.value) };
                          setTiers(next);
                        }}
                        className="w-full px-2.5 py-1.5 border border-zinc-200 rounded text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-zinc-600 mb-1">
                        Max Qty (optional)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={tier.maxQty ?? ''}
                        onChange={(e) => {
                          const next = [...tiers];
                          next[idx] = {
                            ...tier,
                            maxQty: e.target.value ? Number(e.target.value) : undefined,
                          };
                          setTiers(next);
                        }}
                        placeholder="∞"
                        className="w-full px-2.5 py-1.5 border border-zinc-200 rounded text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-zinc-600 mb-1">
                        Unit Price (JOD)
                      </label>
                      <input
                        type="number"
                        step="0.001"
                        min={0}
                        value={tier.unitPrice}
                        onChange={(e) => {
                          const next = [...tiers];
                          next[idx] = { ...tier, unitPrice: Number(e.target.value) };
                          setTiers(next);
                        }}
                        className="w-full px-2.5 py-1.5 border border-zinc-200 rounded text-xs font-mono"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setTiers((prev) => prev.filter((_, i) => i !== idx))}
                      className="px-3 py-1.5 rounded border border-zinc-200 text-xs text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowOfferForm(false);
                  resetOfferForm();
                }}
                className="px-4 py-2 rounded-lg border border-zinc-200 text-xs font-medium hover:bg-zinc-100 cursor-pointer"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] cursor-pointer"
              >
                {lang === 'ar' ? 'حفظ عرض الجملة' : 'Save Wholesale Offer'}
              </button>
            </div>
          </form>
        )}

        <div className="bg-white border border-zinc-200 rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-800">
              <tr>
                <th className="text-start px-4 py-3 font-medium">SKU</th>
                <th className="text-start px-4 py-3 font-medium">Offer Name</th>
                <th className="text-start px-4 py-3 font-medium">MOQ / Step</th>
                <th className="text-end px-4 py-3 font-medium">Base Price</th>
                <th className="text-end px-4 py-3 font-medium">Stock</th>
                <th className="text-start px-4 py-3 font-medium">Status</th>
                <th className="text-end px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {supplierOffers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-zinc-600">
                    {lang === 'ar'
                      ? 'لا توجد عروض جملة منشورة لهذا المورد بعد.'
                      : 'No wholesale offers published by this supplier yet.'}
                  </td>
                </tr>
              ) : (
                supplierOffers.map((offer) => (
                  <tr key={offer.id} className="hover:bg-zinc-50">
                    <td className="px-4 py-3 font-mono text-zinc-700">{offer.sku}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-zinc-900">
                        {lang === 'ar' ? offer.nameAr : offer.nameEn}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {offer.tiers?.length || 0} tiers · {offer.availableFrom || 'Always'} →{' '}
                        {offer.availableUntil || 'Open'}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono">
                      MOQ {offer.moq} · +{offer.quantityIncrement ?? 1}
                    </td>
                    <td className="px-4 py-3 text-end font-mono tabular-nums">
                      {offer.baseWholesalePrice.toFixed(3)} {dict.jod}
                    </td>
                    <td className="px-4 py-3 text-end font-mono tabular-nums">
                      {offer.stockAvailable}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                          offer.isActive
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                        }`}
                      >
                        {offer.isActive ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-end space-x-2">
                      <button
                        type="button"
                        onClick={() => openEditOffer(offer)}
                        className="text-[#0B4A6F] font-semibold hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction('Removing wholesale offer...', () =>
                            (onDeleteOffer ?? removeWholesaleProduct)(offer.id)
                          )
                        }
                        className="text-red-600 hover:underline inline-flex items-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Incoming B2B Orders Workflow (Supplier side)
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-[#0B4A6F]">
          {lang === 'ar'
            ? 'طلبات الجملة الواردة وسجل المدفوعات'
            : 'Incoming B2B Wholesale Orders & Offline Payment Tracking'}{' '}
          ({incomingOrders.length})
        </h2>
        <p className="text-xs text-zinc-600 mt-0.5">
          {lang === 'ar'
            ? 'أكّد الطلبات، حدّث مراحل التجهيز والشحن، وسجّل المدفوعات خارج المنصة بشكل مستقل.'
            : 'Confirm or reject incoming trade orders, advance dispatch stages, and record off-platform settlement payments.'}
        </p>
      </div>

      {incomingOrders.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-8 text-center text-xs text-zinc-600">
          {lang === 'ar'
            ? 'لا توجد طلبات جملة واردة بعد.'
            : 'No incoming wholesale purchase orders yet.'}
        </div>
      ) : (
        <div className="space-y-4">
          {incomingOrders.map((ord) => {
            const isExpanded = expandedOrderId === ord.id;
            const badgeClass =
              ORDER_STATUS_BADGES[ord.status] || 'bg-zinc-100 text-zinc-700 border-zinc-200';
            const canConfirmOrReject =
              ord.status === 'pending_supplier_confirmation' || ord.status === 'pending';

            return (
              <div
                key={ord.id}
                className="bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-xs"
              >
                <div className="p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#0B4A6F]">
                        {ord.orderNumber}
                      </span>
                      <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${badgeClass}`}>
                        {getB2BStatusLabel(ord.status, lang)}
                      </span>
                      <span className="px-2 py-0.5 rounded border border-zinc-200 bg-zinc-50 text-[11px] font-mono text-zinc-700">
                        {lang === 'ar' ? 'الدفع:' : 'Payment:'} {ord.paymentStatus || 'unpaid'}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-zinc-900">{ord.productName}</p>
                    <p className="text-xs text-zinc-600">
                      Buyer: <span className="font-medium text-zinc-800">{ord.buyerShopName || ord.buyerShopId}</span>{' '}
                      · Qty <span className="font-mono">{ord.quantity}</span> ×{' '}
                      <span className="font-mono">{formatJOD(ord.unitPrice, lang)}</span> ={' '}
                      <span className="font-mono font-semibold text-[#0B4A6F]">
                        {formatJOD(ord.totalAmount, lang)}
                      </span>
                    </p>
                    {(ord.trackingNumber || ord.shippingMethod || ord.expectedDeliveryAt) && (
                      <p className="text-[11px] font-mono text-[#0B4A6F]">
                        {[ord.shippingMethod, ord.trackingNumber ? `Track: ${ord.trackingNumber}` : '', ord.expectedDeliveryAt ? `ETA: ${ord.expectedDeliveryAt}` : ''].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canConfirmOrReject && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            runAction('Confirming B2B order...', () =>
                              (onUpdateOrderStatus ?? updateB2BOrderStatus)({
                                order: ord,
                                toStatus: 'confirmed',
                                changedById: user.uid,
                                changedByName: user.fullName,
                                notes: statusNoteDraft || 'Confirmed by supplier for fulfillment.',
                              })
                            )
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B4A6F] text-white text-xs font-semibold hover:bg-[#083854] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'تأكيد الطلب' : 'Confirm Order'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingOrderId(ord.id);
                            setRejectionReasonDraft('');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'رفض' : 'Reject'}</span>
                        </button>
                      </>
                    )}

                    {ord.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() =>
                          runAction('Moving to preparing...', () =>
                            (onUpdateOrderStatus ?? updateB2BOrderStatus)({
                              order: ord,
                              toStatus: 'preparing',
                              changedById: user.uid,
                              changedByName: user.fullName,
                              notes: statusNoteDraft || 'Warehouse packing started.',
                            })
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Package className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'تجهيز الطلب' : 'Mark Preparing'}</span>
                      </button>
                    )}

                    {(ord.status === 'confirmed' || ord.status === 'preparing') && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <input
                          type="text"
                          value={dispatchMethodByOrder[ord.id] ?? ord.shippingMethod ?? ''}
                          onChange={(e) =>
                            setDispatchMethodByOrder((prev) => ({ ...prev, [ord.id]: e.target.value }))
                          }
                          placeholder={lang === 'ar' ? 'الناقل (اختياري)' : 'Carrier'}
                          className="w-28 px-2 py-1.5 bg-zinc-50 border border-zinc-200 rounded-lg text-[11px]"
                        />
                        <input
                          type="text"
                          value={dispatchTrackingByOrder[ord.id] ?? ord.trackingNumber ?? ''}
                          onChange={(e) =>
                            setDispatchTrackingByOrder((prev) => ({ ...prev, [ord.id]: e.target.value }))
                          }
                          placeholder={lang === 'ar' ? 'رقم التتبع' : 'Tracking #'}
                          className="w-28 px-2 py-1.5 bg-zinc-50 border border-zinc-200 rounded-lg text-[11px] font-mono"
                        />
                        <input
                          type="date"
                          value={dispatchEtaByOrder[ord.id] ?? ord.expectedDeliveryAt?.slice(0, 10) ?? ''}
                          onChange={(e) =>
                            setDispatchEtaByOrder((prev) => ({ ...prev, [ord.id]: e.target.value }))
                          }
                          className="px-2 py-1.5 bg-zinc-50 border border-zinc-200 rounded-lg text-[11px] font-mono"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            runAction('Dispatching B2B order...', () =>
                              (onUpdateOrderStatus ?? updateB2BOrderStatus)({
                                order: ord,
                                toStatus: 'dispatched',
                                changedById: user.uid,
                                changedByName: user.fullName,
                                shippingMethod:
                                  dispatchMethodByOrder[ord.id]?.trim() || 'Amman Trade Freight',
                                trackingNumber:
                                  dispatchTrackingByOrder[ord.id]?.trim() || undefined,
                                expectedDeliveryAt:
                                  dispatchEtaByOrder[ord.id]?.trim() || undefined,
                                notes: statusNoteDraft || 'Dispatched to buyer optical shop.',
                              })
                            )
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B4A6F] text-white text-xs font-semibold hover:bg-[#083854] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'تم الشحن' : 'Mark Dispatched'}</span>
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setExpandedOrderId(isExpanded ? null : ord.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-700 hover:bg-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{lang === 'ar' ? 'التفاصيل والدفعات' : 'Timeline & Payments'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {rejectingOrderId === ord.id && (
                  <div className="px-5 pb-4 bg-red-50/60 border-t border-red-200 pt-3 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={rejectionReasonDraft}
                      onChange={(e) => setRejectionReasonDraft(e.target.value)}
                      placeholder="Mandatory rejection reason (e.g. out of batch stock)"
                      className="flex-1 min-w-[240px] px-3 py-1.5 bg-white border border-red-200 rounded-lg text-xs"
                    />
                    <button
                      type="button"
                      disabled={!rejectionReasonDraft.trim()}
                      onClick={() =>
                        runAction('Rejecting order...', async () => {
                          await (onUpdateOrderStatus ?? updateB2BOrderStatus)({
                            order: ord,
                            toStatus: 'rejected',
                            changedById: user.uid,
                            changedByName: user.fullName,
                            rejectionReason: rejectionReasonDraft.trim(),
                          });
                          setRejectingOrderId(null);
                        })
                      }
                      className="px-3.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      Confirm Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejectingOrderId(null)}
                      className="px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                {isExpanded && (
                  <div className="border-t border-zinc-200 bg-zinc-50/70 p-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Status History Timeline */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-semibold text-[#0B4A6F] flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Authoritative Status History</span>
                        </h3>
                        {ord.paymentArrangement && (
                          <span className="text-[11px] text-zinc-600">
                            Terms: {ord.paymentArrangement}
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={statusNoteDraft}
                        onChange={(e) => setStatusNoteDraft(e.target.value)}
                        placeholder="Optional status transition note..."
                        className="w-full px-3 py-1.5 bg-white border border-zinc-200 rounded-lg text-xs"
                      />
                      <div className="space-y-2">
                        {(ord.statusHistory || []).map((ev) => (
                          <div
                            key={ev.id}
                            className="bg-white border border-zinc-200 rounded-lg p-3 text-xs space-y-0.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#0B4A6F]">
                                {ev.fromStatus ? `${getB2BStatusLabel(ev.fromStatus as B2BOrderStatus, lang)} → ` : ''}
                                {getB2BStatusLabel(ev.toStatus as B2BOrderStatus, lang)}
                              </span>
                              <span className="font-mono text-[11px] text-zinc-500">
                                {formatAmmanDateTime(ev.createdAt, lang)}
                              </span>
                            </div>
                            {ev.changedByName && (
                              <p className="text-[11px] text-zinc-600">By {ev.changedByName}</p>
                            )}
                            {ev.notes && <p className="text-zinc-700">{ev.notes}</p>}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Offline Payment Records */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-semibold text-[#0B4A6F] flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Offline Payment Records ({ord.paymentRecords?.length || 0})</span>
                      </h3>
                      {(ord.paymentRecords || []).map((rec) => (
                        <div
                          key={rec.id}
                          className="bg-white border border-zinc-200 rounded-lg p-3 text-xs flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="font-semibold text-zinc-900">
                              {rec.amount.toFixed(3)} JOD ·{' '}
                              <span className="uppercase font-mono">{rec.paymentMethod}</span>
                            </p>
                            <p className="text-[11px] text-zinc-600">
                              Ref: {rec.paymentReference || 'N/A'} · By{' '}
                              {rec.recordedByBusinessName || rec.recordedByUserName}
                            </p>
                            {rec.notes && <p className="text-[11px] text-zinc-500">{rec.notes}</p>}
                          </div>
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-semibold">
                            {rec.status}
                          </span>
                        </div>
                      ))}

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const amt = payAmount > 0 ? payAmount : ord.totalAmount;
                          runAction('Logging offline payment...', async () => {
                            await (onRecordPayment ?? recordWholesalePayment)({
                              order: ord,
                              nextPaymentStatus: nextPayStatus,
                              record: {
                                amount: amt,
                                paymentMethod: payMethod,
                                paymentReference: payRef.trim() || undefined,
                                status: 'verified',
                                recordedByBusinessId: activeShop.id,
                                recordedByBusinessName: activeShop.nameEn,
                                recordedByUserId: user.uid,
                                recordedByUserName: user.fullName,
                                notes: payNotes.trim() || undefined,
                              },
                            });
                            setPayAmount(0);
                            setPayRef('');
                            setPayNotes('');
                          });
                        }}
                        className="bg-white border border-zinc-200 rounded-lg p-3 space-y-2.5"
                      >
                        <p className="text-[11px] font-semibold text-zinc-800">
                          Record Offline Payment Receipt
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <input
                            type="number"
                            step="0.001"
                            min={0}
                            value={payAmount || ''}
                            onChange={(e) => setPayAmount(Number(e.target.value))}
                            placeholder={`${ord.totalAmount.toFixed(3)} JOD`}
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
                            placeholder="Ref # (e.g. CLIQ-8821)"
                            className="px-2.5 py-1.5 border border-zinc-200 rounded text-xs font-mono"
                          />
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={payNotes}
                            onChange={(e) => setPayNotes(e.target.value)}
                            placeholder="Payment verification note..."
                            className="flex-1 px-2.5 py-1.5 border border-zinc-200 rounded text-xs"
                          />
                          <button
                            type="submit"
                            className="px-3.5 py-1.5 rounded bg-[#0B4A6F] text-white text-xs font-semibold hover:bg-[#083854] cursor-pointer"
                          >
                            Log Payment
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
