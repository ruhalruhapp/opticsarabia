import { useMemo, useState } from 'react';
import { Eye, Mail, MessageCircle, ShieldCheck, Star, Truck, X } from 'lucide-react';
import { t } from '../data/i18n.ts';
import {
  AttributeGroup,
  Brand,
  EyePowerSelection,
  EyePrescriptionSide,
  Language,
  OpticsAttribute,
  Prescription,
  Product,
  ProductVariant,
  Review,
  Shop,
} from '../types/optics.ts';
import {
  ADD_OPTIONS,
  AXIS_OPTIONS,
  CYLINDER_OPTIONS,
  formatProductEyePowerLabel,
  getProductEyePowerMode,
  isEyePowerApplicable,
  PD_OPTIONS,
  SPHERE_OPTIONS,
} from '../utils/eyePower.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface ProductDetailModalProps {
  lang: Language;
  product: Product;
  shop: Shop;
  brand?: Brand;
  attributeGroups: AttributeGroup[];
  attributes: OpticsAttribute[];
  reviews: Review[];
  prescriptions?: Prescription[];
  isSignedIn: boolean;
  onClose: () => void;
  onAddToCart: (
    product: Product,
    variant?: ProductVariant,
    eyePowerSelection?: EyePowerSelection
  ) => void;
  onOpenShopPage: (shopId: string) => void;
  onSubmitReview: (rating: number, title: string, comment: string) => Promise<void>;
  onRequestSignIn: () => void;
}

export function ProductDetailModal({
  lang,
  product,
  shop,
  brand,
  attributeGroups,
  attributes,
  reviews,
  prescriptions = [],
  isSignedIn,
  onClose,
  onAddToCart,
  onOpenShopPage,
  onSubmitReview,
  onRequestSignIn,
}: ProductDetailModalProps) {
  const dict = t(lang);
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    product.variants?.[0]?.id ?? ''
  );
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const prodAttrs = product.attributes || {};
  const eyePowerMode = getProductEyePowerMode(product);
  const supportsPower = isEyePowerApplicable(product);
  const eyePowerRangeLabel = formatProductEyePowerLabel(product, lang);
  const showAstigmatism = prodAttrs.supports_astigmatism !== false;
  const showAdd = Boolean(prodAttrs.supports_add) || prodAttrs.lens_type === 'progressive';
  const showPd = product.categoryId !== 'cat_contact_lenses';

  const sphereChoices = useMemo(() => {
    const minVal = prodAttrs.sphere_min ? Number(prodAttrs.sphere_min) : -10;
    const maxVal = prodAttrs.sphere_max ? Number(prodAttrs.sphere_max) : 6;
    if (Number.isNaN(minVal) || Number.isNaN(maxVal)) return SPHERE_OPTIONS;
    const filtered = SPHERE_OPTIONS.filter((opt) => {
      const n = Number(opt);
      return n >= minVal && n <= maxVal;
    });
    return filtered.length > 0 ? filtered : SPHERE_OPTIONS;
  }, [prodAttrs.sphere_min, prodAttrs.sphere_max]);

  const defaultSphere = sphereChoices.includes('-1.00')
    ? '-1.00'
    : sphereChoices.includes('0.00')
      ? '0.00'
      : sphereChoices[0];

  const [selectedPowerMode, setSelectedPowerMode] = useState<'plano' | 'power'>(() => {
    if (eyePowerMode === 'power') return 'power';
    if (prodAttrs.od_sphere || prodAttrs.os_sphere) return 'power';
    return 'plano';
  });
  const [sameForBothEyes, setSameForBothEyes] = useState(false);
  const [odSphere, setOdSphere] = useState<string>(prodAttrs.od_sphere || defaultSphere);
  const [odCylinder, setOdCylinder] = useState<string>(prodAttrs.od_cylinder || '0.00');
  const [odAxis, setOdAxis] = useState<number>(prodAttrs.od_axis ?? 90);
  const [odAdd, setOdAdd] = useState<string>(prodAttrs.od_add || '+1.50');

  const [osSphere, setOsSphere] = useState<string>(prodAttrs.os_sphere || defaultSphere);
  const [osCylinder, setOsCylinder] = useState<string>(prodAttrs.os_cylinder || '0.00');
  const [osAxis, setOsAxis] = useState<number>(prodAttrs.os_axis ?? 90);
  const [osAdd, setOsAdd] = useState<string>(prodAttrs.os_add || '+1.50');
  const [pdMm, setPdMm] = useState<number>(prodAttrs.pd_mm ?? 62);
  const [selectedRxId, setSelectedRxId] = useState<string>('');

  const applySavedRx = (rxId: string) => {
    setSelectedRxId(rxId);
    const rx = prescriptions.find((p) => p.id === rxId);
    if (!rx) return;
    setSelectedPowerMode('power');
    setSameForBothEyes(false);
    setOdSphere(rx.odSphere);
    setOdCylinder(rx.odCylinder || '0.00');
    setOdAxis(rx.odAxis ?? 90);
    if (rx.odAdd) setOdAdd(rx.odAdd);
    setOsSphere(rx.osSphere);
    setOsCylinder(rx.osCylinder || '0.00');
    setOsAxis(rx.osAxis ?? 90);
    if (rx.osAdd) setOsAdd(rx.osAdd);
    if (rx.pdMm) setPdMm(rx.pdMm);
  };

  const selectedVariant = product.variants?.find((v) => v.id === selectedVariantId);
  const activePrice = selectedVariant?.price ?? product.basePrice;
  const activeStock = selectedVariant?.stockQuantity ?? product.stockQuantity;

  const whatsappText = encodeURIComponent(
    lang === 'ar'
      ? `مرحباً ${shop.nameAr}، أستفسر عن المنتج: ${product.nameAr} (SKU: ${selectedVariant?.sku || product.sku}) عبر أوبتكس أرابيا.`
      : `Hello ${shop.nameEn}, I am inquiring about ${product.nameEn} (SKU: ${selectedVariant?.sku || product.sku}) on Optics Arabia.`
  );

  const renderAttrValue = (attr: OpticsAttribute) => {
    const raw = prodAttrs[attr.code];
    if (raw === undefined || raw === null || raw === '') return null;
    if (attr.dataType === 'boolean') {
      return raw ? (lang === 'ar' ? 'نعم' : 'Yes') : lang === 'ar' ? 'لا' : 'No';
    }
    if (attr.dataType === 'number') {
      return `${raw}${attr.unit ? ` ${attr.unit}` : ''}`;
    }
    if (attr.dataType === 'select' && typeof raw === 'string') {
      const opt = attr.options?.find((o) => o.value === raw);
      return opt ? (lang === 'ar' ? opt.labelAr : opt.labelEn) : raw;
    }
    if (attr.dataType === 'multiselect' && Array.isArray(raw)) {
      return raw
        .map((v) => {
          const opt = attr.options?.find((o) => o.value === v);
          return opt ? (lang === 'ar' ? opt.labelAr : opt.labelEn) : v;
        })
        .join(' · ');
    }
    return String(raw);
  };

  const buildCleanSide = (
    sphere: string,
    cylinder: string,
    axis: number,
    add: string
  ): EyePrescriptionSide => {
    const side: EyePrescriptionSide = { sphere };
    if (showAstigmatism && cylinder !== '0.00') {
      side.cylinder = cylinder;
      side.axis = axis;
    }
    if (showAdd && add) {
      side.add = add;
    }
    return side;
  };

  const buildEyePowerSelection = (): EyePowerSelection | undefined => {
    if (eyePowerMode === 'none') return undefined;
    if (eyePowerMode === 'plano' || selectedPowerMode === 'plano') {
      return { mode: 'plano' };
    }
    const rightEye = buildCleanSide(odSphere, odCylinder, odAxis, odAdd);
    const leftEye = sameForBothEyes
      ? { ...rightEye }
      : buildCleanSide(osSphere, osCylinder, osAxis, osAdd);
    const selection: EyePowerSelection = {
      mode: 'power',
      rightEye,
      leftEye,
      ...(selectedRxId ? { prescriptionId: selectedRxId } : {}),
    };
    if (showPd) {
      selection.pdMm = pdMm;
    }
    return selection;
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewComment.trim()) return;
    setSubmitting(true);
    try {
      await onSubmitReview(rating, reviewTitle.trim(), reviewComment.trim());
      setReviewTitle('');
      setReviewComment('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-zinc-200 rounded-xl max-w-5xl w-full max-h-[92vh] overflow-y-auto shadow-xl">
        {/* Top Modal Header */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-zinc-200 px-6 py-4 flex items-center justify-between gap-4">
          <div className="text-xs text-zinc-500 flex items-center gap-2 truncate">
            <span className="font-medium text-zinc-800">{brand?.name ?? 'Optics Arabia'}</span>
            <span>/</span>
            <span className="font-mono tabular-nums">{selectedVariant?.sku || product.sku}</span>
            {product.barcode && (
              <>
                <span>·</span>
                <span className="font-mono text-[11px] tabular-nums">GTIN: {product.barcode}</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Visual & Optical Attributes */}
          <div className="lg:col-span-6 space-y-6">
            <div className="rounded-xl overflow-hidden border border-zinc-200">
              <ProductVisual
                src={product.imageUrl}
                alt={lang === 'ar' ? product.nameAr : product.nameEn}
                subtitle={product.sku}
                categorySlug={product.categoryId}
                frameShape={product.attributes?.frame_shape}
                rimType={product.attributes?.rim_type}
                productType={product.productType}
                lang={lang}
              />
            </div>

            {/* Grouped Normalized Optics Attributes */}
            <div className="border border-zinc-200 rounded-xl p-5 bg-zinc-50 space-y-4">
              <h3 className="text-sm font-semibold text-[#0B4A6F]">
                {lang === 'ar' ? 'المواصفات البصرية الموحّدة' : 'Normalized Optical Specifications'}
              </h3>
              {eyePowerRangeLabel && (
                <div className="flex items-baseline justify-between gap-4 text-xs pb-3 border-b border-zinc-200">
                  <span className="text-zinc-600">{dict.eyePowerTitle}</span>
                  <span className="font-mono text-[#0B4A6F] font-semibold text-end tabular-nums">
                    {eyePowerRangeLabel}
                  </span>
                </div>
              )}
              {attributeGroups.map((grp) => {
                const grpAttrs = attributes.filter((a) => a.groupId === grp.id);
                const rows = grpAttrs
                  .map((attr) => ({
                    attr,
                    val: renderAttrValue(attr),
                  }))
                  .filter((r) => r.val !== null);

                if (rows.length === 0) return null;

                return (
                  <div key={grp.id} className="pt-3 border-t border-zinc-200 first:pt-0 first:border-t-0">
                    <p className="text-xs font-semibold text-[#0B4A6F] mb-2">
                      {lang === 'ar' ? grp.nameAr : grp.nameEn}
                    </p>
                    <dl className="space-y-1.5">
                      {rows.map(({ attr, val }) => (
                        <div key={attr.id} className="flex items-baseline justify-between gap-4 text-xs">
                          <dt className="text-zinc-500">
                            {lang === 'ar' ? attr.nameAr : attr.nameEn}
                          </dt>
                          <dd className="font-mono text-zinc-900 text-end tabular-nums">
                            {val}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Contiguous Purchase Module + Shop Contact + Reviews */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <h2 className="font-display text-3xl font-semibold text-zinc-900 leading-tight mb-3">
                {lang === 'ar' ? product.nameAr : product.nameEn}
              </h2>
              <p className="text-sm text-zinc-600 leading-relaxed">
                {lang === 'ar' ? product.descriptionAr : product.descriptionEn}
              </p>
            </div>

            <div className="flex items-baseline gap-3 pb-5 border-b border-zinc-200">
              <span className="font-mono text-2xl font-semibold text-zinc-900 tabular-nums">
                {activePrice.toFixed(3)} {dict.jod}
              </span>
              {product.compareAtPrice && product.compareAtPrice > activePrice && (
                <span className="font-mono text-sm text-zinc-400 line-through tabular-nums">
                  {product.compareAtPrice.toFixed(3)} {dict.jod}
                </span>
              )}
              <span className="text-xs font-medium text-zinc-500 ms-auto">
                {activeStock > 0
                  ? `${dict.inStock} (${activeStock})`
                  : dict.outOfStock}
              </span>
            </div>

            {/* Variants */}
            {product.variants && product.variants.length > 0 && (
              <div>
                <p className="text-xs font-medium text-zinc-700 mb-2">
                  {lang === 'ar' ? 'اختر المقاس / اللون' : 'Select Size / Variant'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {product.variants.map((v) => {
                    const active = v.id === selectedVariantId;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVariantId(v.id)}
                        className={`p-3 rounded-lg border text-start transition-colors cursor-pointer ${
                          active
                            ? 'border-[#0B4A6F] bg-[#0B4A6F]/8 text-zinc-900'
                            : 'border-zinc-200 bg-white text-zinc-700 hover:border-[#0B4A6F]/40'
                        }`}
                      >
                        <p className="text-xs font-semibold truncate">{v.name}</p>
                        <p className="text-[11px] font-mono text-zinc-500 mt-0.5 tabular-nums">
                          {v.price.toFixed(3)} {dict.jod} · {v.stockQuantity} {lang === 'ar' ? 'متوفر' : 'left'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Eye Power Selector (Shown only where applicable — never for accessories or colored contact lenses) */}
            {eyePowerMode === 'plano' && (
              <div className="border border-zinc-200 bg-zinc-50 rounded-xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-zinc-700">
                  <Eye className="w-4 h-4 text-[#0B4A6F] shrink-0" />
                  <span className="font-semibold text-[#0B4A6F]">{dict.eyePowerTitle}:</span>
                  <span>{dict.planoLabel}</span>
                </div>
              </div>
            )}

            {supportsPower && (
              <div className="border border-zinc-200 bg-zinc-50 rounded-xl p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-[#0B4A6F]" />
                    <p className="text-xs font-semibold text-[#0B4A6F]">{dict.eyePowerTitle}</p>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                    {prodAttrs.sphere_min || '-10.00'} to {prodAttrs.sphere_max || '+6.00'}
                  </span>
                </div>

                {eyePowerMode === 'plano_or_power' && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedPowerMode('plano')}
                      className={`px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        selectedPowerMode === 'plano'
                          ? 'border-[#0B4A6F] bg-[#0B4A6F] text-white'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:border-[#0B4A6F]/50'
                      }`}
                    >
                      {dict.planoLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedPowerMode('power')}
                      className={`px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        selectedPowerMode === 'power'
                          ? 'border-[#0B4A6F] bg-[#0B4A6F] text-white'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:border-[#0B4A6F]/50'
                      }`}
                    >
                      {dict.powerLabel}
                    </button>
                  </div>
                )}

                {selectedPowerMode === 'power' && (
                  <div className="space-y-3 pt-1">
                    {prescriptions.length > 0 && (
                      <div className="bg-white border border-zinc-200 rounded-lg p-2.5">
                        <label className="block text-[11px] font-medium text-[#0B4A6F] mb-1">
                          {dict.savedRxLabel}
                        </label>
                        <select
                          value={selectedRxId}
                          onChange={(e) => applySavedRx(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-zinc-200 rounded-md text-xs"
                        >
                          <option value="">
                            {lang === 'ar'
                              ? 'اختيار وصفة محفوظة للتعبئة التلقائية...'
                              : 'Select a saved prescription to autofill...'}
                          </option>
                          {prescriptions.map((rx) => (
                            <option key={rx.id} value={rx.id}>
                              {rx.label} (OD {rx.odSphere} / OS {rx.osSphere})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sameForBothEyes}
                        onChange={(e) => setSameForBothEyes(e.target.checked)}
                        className="rounded border-zinc-300 text-[#0B4A6F] focus:ring-[#0B4A6F]"
                      />
                      <span>
                        {lang === 'ar'
                          ? 'نفس درجة العين اليمنى للعين اليسرى'
                          : 'Same power for Right (OD) & Left (OS) eyes'}
                      </span>
                    </label>

                    <div className={`grid grid-cols-1 ${sameForBothEyes ? '' : 'sm:grid-cols-2'} gap-3`}>
                      {/* Right Eye (OD) */}
                      <div className="bg-white border border-zinc-200 rounded-lg p-3 space-y-2.5">
                        <p className="text-xs font-semibold text-[#0B4A6F]">
                          {sameForBothEyes
                            ? lang === 'ar'
                              ? 'العين اليمنى واليسرى (OD / OS)'
                              : 'Both Eyes (OD / OS)'
                            : dict.rightEye}
                        </p>
                        <div>
                          <label className="block text-[11px] text-zinc-600 mb-1">
                            {dict.sphereLabel}
                          </label>
                          <select
                            value={odSphere}
                            onChange={(e) => setOdSphere(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white border border-zinc-200 rounded-md text-xs font-mono tabular-nums"
                          >
                            {sphereChoices.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>

                        {showAstigmatism && (
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] text-zinc-600 mb-1">
                                {dict.cylinderLabel}
                              </label>
                              <select
                                value={odCylinder}
                                onChange={(e) => setOdCylinder(e.target.value)}
                                className="w-full px-2 py-1.5 bg-white border border-zinc-200 rounded-md text-xs font-mono tabular-nums"
                              >
                                {CYLINDER_OPTIONS.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                            </div>
                            {odCylinder !== '0.00' && (
                              <div>
                                <label className="block text-[11px] text-zinc-600 mb-1">
                                  {dict.axisLabel}
                                </label>
                                <select
                                  value={odAxis}
                                  onChange={(e) => setOdAxis(Number(e.target.value))}
                                  className="w-full px-2 py-1.5 bg-white border border-zinc-200 rounded-md text-xs font-mono tabular-nums"
                                >
                                  {AXIS_OPTIONS.map((ax) => (
                                    <option key={ax} value={ax}>
                                      {ax}°
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>
                        )}

                        {showAdd && (
                          <div>
                            <label className="block text-[11px] text-zinc-600 mb-1">
                              {dict.addLabel}
                            </label>
                            <select
                              value={odAdd}
                              onChange={(e) => setOdAdd(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white border border-zinc-200 rounded-md text-xs font-mono tabular-nums"
                            >
                              {ADD_OPTIONS.map((a) => (
                                <option key={a} value={a}>
                                  {a}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>

                      {/* Left Eye (OS) */}
                      {!sameForBothEyes && (
                        <div className="bg-white border border-zinc-200 rounded-lg p-3 space-y-2.5">
                          <p className="text-xs font-semibold text-[#0B4A6F]">{dict.leftEye}</p>
                          <div>
                            <label className="block text-[11px] text-zinc-600 mb-1">
                              {dict.sphereLabel}
                            </label>
                            <select
                              value={osSphere}
                              onChange={(e) => setOsSphere(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white border border-zinc-200 rounded-md text-xs font-mono tabular-nums"
                            >
                              {sphereChoices.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>

                          {showAstigmatism && (
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[11px] text-zinc-600 mb-1">
                                  {dict.cylinderLabel}
                                </label>
                                <select
                                  value={osCylinder}
                                  onChange={(e) => setOsCylinder(e.target.value)}
                                  className="w-full px-2 py-1.5 bg-white border border-zinc-200 rounded-md text-xs font-mono tabular-nums"
                                >
                                  {CYLINDER_OPTIONS.map((c) => (
                                    <option key={c} value={c}>
                                      {c}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              {osCylinder !== '0.00' && (
                                <div>
                                  <label className="block text-[11px] text-zinc-600 mb-1">
                                    {dict.axisLabel}
                                  </label>
                                  <select
                                    value={osAxis}
                                    onChange={(e) => setOsAxis(Number(e.target.value))}
                                    className="w-full px-2 py-1.5 bg-white border border-zinc-200 rounded-md text-xs font-mono tabular-nums"
                                  >
                                    {AXIS_OPTIONS.map((ax) => (
                                      <option key={ax} value={ax}>
                                        {ax}°
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              )}
                            </div>
                          )}

                          {showAdd && (
                            <div>
                              <label className="block text-[11px] text-zinc-600 mb-1">
                                {dict.addLabel}
                              </label>
                              <select
                                value={osAdd}
                                onChange={(e) => setOsAdd(e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-white border border-zinc-200 rounded-md text-xs font-mono tabular-nums"
                              >
                                {ADD_OPTIONS.map((a) => (
                                  <option key={a} value={a}>
                                    {a}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {showPd && (
                      <div className="bg-white border border-zinc-200 rounded-lg p-3 flex items-center justify-between gap-4">
                        <label className="text-xs font-medium text-zinc-700">
                          {dict.pdLabel}
                        </label>
                        <select
                          value={pdMm}
                          onChange={(e) => setPdMm(Number(e.target.value))}
                          className="w-28 px-2.5 py-1.5 bg-white border border-zinc-200 rounded-md text-xs font-mono tabular-nums"
                        >
                          {PD_OPTIONS.map((pd) => (
                            <option key={pd} value={pd}>
                              {pd} mm
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={activeStock <= 0}
              onClick={() => {
                onAddToCart(product, selectedVariant, buildEyePowerSelection());
                onClose();
              }}
              className="w-full py-3.5 rounded-lg bg-[#FF6845] text-[#111315] text-sm font-semibold hover:bg-[#F25430] disabled:bg-zinc-200 disabled:text-zinc-500 transition-colors cursor-pointer"
            >
              {activeStock > 0 ? dict.addToBag : dict.outOfStock}
            </button>

            {/* Selling Optician Card (Mandatory per PRD §4) */}
            <div className="border border-zinc-200 rounded-xl p-5 space-y-4 bg-zinc-50">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-zinc-500 mb-1">
                    {lang === 'ar' ? 'يُباع ويُشحن مباشرة من' : 'Sold & Fulfilled Directly By'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenShopPage(shop.id);
                    }}
                    className="text-base font-semibold text-zinc-900 hover:text-[#0B4A6F] transition-colors text-start cursor-pointer"
                  >
                    {lang === 'ar' ? shop.nameAr : shop.nameEn}
                  </button>
                  <p className="text-xs text-zinc-600 mt-0.5">
                    {shop.city} · ★ {(shop.ratingAvg ?? 4.8).toFixed(1)} ({shop.ratingCount ?? 0})
                  </p>
                </div>
                {shop.isVerified && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B4A6F]">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{dict.verifiedOptician}</span>
                  </span>
                )}
              </div>

              {/* Delivery Zones */}
              {shop.shippingZones && shop.shippingZones.length > 0 && (
                <div className="pt-3 border-t border-zinc-200 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-700">
                    <Truck className="w-3.5 h-3.5 text-zinc-500" />
                    <span>{lang === 'ar' ? 'خيارات التوصيل' : 'Shop Delivery Zones'}</span>
                  </div>
                  {shop.shippingZones.map((z) => (
                    <div key={z.id} className="flex items-center justify-between text-xs text-zinc-600">
                      <span>
                        {z.name} ({z.cities.join(', ')})
                      </span>
                      <span className="font-mono tabular-nums">
                        {z.price.toFixed(3)} {dict.jod} · {z.estimatedDaysMin}–{z.estimatedDaysMax}d
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Direct WhatsApp + Email */}
              <div className="flex flex-wrap gap-2.5 pt-2">
                <a
                  href={`https://wa.me/${shop.whatsapp.replace(/\D/g, '')}?text=${whatsappText}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-emerald-700/30 bg-emerald-50 text-emerald-900 text-xs font-medium hover:bg-emerald-100 transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{dict.contactWhatsApp}</span>
                </a>
                <a
                  href={`mailto:${shop.email}?subject=${encodeURIComponent(product.nameEn)}`}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-zinc-200 bg-white text-zinc-700 text-xs font-medium hover:bg-zinc-50 transition-colors whitespace-nowrap"
                >
                  <Mail className="w-4 h-4" />
                  <span>{dict.contactEmail}</span>
                </a>
              </div>
            </div>

            {/* Verified Reviews */}
            <div className="border-t border-zinc-200 pt-5 space-y-4">
              <h3 className="text-sm font-semibold text-zinc-900">
                {lang === 'ar' ? 'تقييمات العملاء' : 'Verified Customer Reviews'} ({reviews.length})
              </h3>
              {reviews.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  {lang === 'ar' ? 'لا توجد تقييمات بعد لهذا المنتج.' : 'No reviews yet for this product.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="p-3.5 rounded-lg bg-zinc-50 border border-zinc-200">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-semibold text-zinc-900">{rev.customerName}</span>
                        <span className="inline-flex items-center gap-0.5 text-xs font-mono text-amber-700 tabular-nums">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          {rev.rating}.0
                        </span>
                      </div>
                      {rev.title && <p className="text-xs font-medium text-zinc-800 mb-1">{rev.title}</p>}
                      <p className="text-xs text-zinc-700 leading-relaxed">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              )}

              {isSignedIn ? (
                <form onSubmit={handleReviewSubmit} className="space-y-2.5 pt-2">
                  <div className="flex items-center gap-3">
                    <label className="text-xs font-medium text-zinc-600">
                      {lang === 'ar' ? 'التقييم' : 'Rating'}
                    </label>
                    <select
                      value={rating}
                      onChange={(e) => setRating(Number(e.target.value))}
                      className="px-2.5 py-1 border border-zinc-200 rounded text-xs"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} ★
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder={lang === 'ar' ? 'عنوان مختصر (اختياري)' : 'Short headline (optional)'}
                    className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-xs"
                  />
                  <textarea
                    rows={2}
                    required
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder={lang === 'ar' ? 'شارك تجربتك مع الإطار والمحل...' : 'Share your fit & clinic experience...'}
                    className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-xs"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-lg bg-[#0B4A6F] text-white text-xs font-medium hover:bg-[#083854] transition-colors cursor-pointer"
                  >
                    {submitting
                      ? lang === 'ar'
                        ? 'جاري النشر...'
                        : 'Submitting...'
                      : lang === 'ar'
                        ? 'نشر التقييم'
                        : 'Post Review'}
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={onRequestSignIn}
                  className="text-xs font-semibold text-[#0B4A6F] hover:underline cursor-pointer"
                >
                  {lang === 'ar' ? 'سجّل الدخول لكتابة تقييم' : 'Sign in with Google to leave a review'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

