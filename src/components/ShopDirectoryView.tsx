import { Clock, Mail, MapPin, MessageCircle, ShieldCheck, Truck } from 'lucide-react';
import { t } from '../data/i18n.ts';
import { Brand, Language, Product, Review, Shop } from '../types/optics.ts';
import { formatProductEyePowerLabel } from '../utils/eyePower.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface ShopDirectoryViewProps {
  lang: Language;
  shops: Shop[];
  selectedShopId: string;
  onSelectShop: (shopId: string) => void;
  products: Product[];
  brands: Brand[];
  reviews: Review[];
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export function ShopDirectoryView({
  lang,
  shops,
  selectedShopId,
  onSelectShop,
  products,
  brands,
  reviews,
  onSelectProduct,
  onQuickAdd,
}: ShopDirectoryViewProps) {
  const dict = t(lang);
  const activeShop = shops.find((s) => s.id === selectedShopId) || shops[0];
  const brandMap = new Map(brands.map((b) => [b.id, b]));

  if (!activeShop) {
    return null;
  }

  const shopProducts = products.filter((p) => p.shopId === activeShop.id && p.isActive);
  const shopReviews = reviews.filter((r) => r.shopId === activeShop.id && r.isApproved);

  const whatsappUrl = `https://wa.me/${activeShop.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
    lang === 'ar'
      ? `مرحباً ${activeShop.nameAr}، أتواصل معكم عبر صفحتكم في أوبتكس أرابيا.`
      : `Hello ${activeShop.nameEn}, reaching out via your Optics Arabia storefront.`
  )}`;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-10 space-y-8">
      {/* Shop Tenant Switcher Strip */}
      <div className="flex flex-wrap items-center gap-2 pb-6 border-b border-zinc-200">
        {shops.map((shop) => {
          const active = shop.id === activeShop.id;
          return (
            <button
              key={shop.id}
              type="button"
              onClick={() => onSelectShop(shop.id)}
              className={`px-4 py-2.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#0B4A6F] text-white border-[#0B4A6F]'
                  : 'bg-white text-zinc-800 border-zinc-200 hover:border-[#0B4A6F]/50'
              }`}
            >
              {lang === 'ar' ? shop.nameAr : shop.nameEn} · {shop.city}
            </button>
          );
        })}
      </div>

      {/* Individual Shop Storefront Header (/shops/:slug) */}
      <section className="bg-zinc-50 border border-zinc-200 rounded-xl p-6 lg:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-600">
              <span className="font-mono font-semibold text-[#0B4A6F]">/shops/{activeShop.slug}</span>
              <span>·</span>
              <span>{activeShop.city}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-[#0B4A6F] font-semibold">
                {activeShop.isVerified ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0B4A6F]" />
                    <span>{dict.verifiedOptician}</span>
                  </>
                ) : (
                  <span>{dict.pendingVerification}</span>
                )}
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-zinc-900">
              {lang === 'ar' ? activeShop.nameAr : activeShop.nameEn}
            </h1>

            <p className="text-sm text-zinc-600 leading-relaxed max-w-2xl">
              {lang === 'ar' ? activeShop.descriptionAr : activeShop.descriptionEn}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs text-zinc-600">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                <span>{activeShop.address || activeShop.city}</span>
              </div>
              <div className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                <span>{activeShop.workingHours || 'Sat–Thu: 10:00 AM – 9:00 PM'}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{dict.contactWhatsApp}</span>
              </a>
              <a
                href={`mailto:${activeShop.email}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-zinc-200 bg-white text-zinc-800 text-xs font-medium hover:bg-zinc-50 transition-colors"
              >
                <Mail className="w-4 h-4" />
                <span>{activeShop.email}</span>
              </a>
            </div>
          </div>

          {/* Right Column: CliQ Alias, Delivery Zones, Return Policy */}
          <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
              <span className="text-xs font-semibold text-[#0B4A6F]">
                {lang === 'ar' ? 'المدفوعات والتوصيل' : 'Store Payments & Shipping'}
              </span>
              <span className="font-mono text-xs text-zinc-700 tabular-nums">
                ★ {(activeShop.ratingAvg ?? 4.8).toFixed(1)} ({activeShop.ratingCount ?? 0})
              </span>
            </div>

            {activeShop.cliqAlias && (
              <div className="text-xs space-y-1">
                <p className="text-zinc-600">
                  {lang === 'ar' ? 'دفع CliQ مباشر:' : 'Direct CliQ Alias:'}
                </p>
                <p className="font-mono font-semibold text-zinc-900">
                  {activeShop.cliqAlias} · {activeShop.bankName || 'Jordan Bank'}
                </p>
              </div>
            )}

            {activeShop.shippingZones && activeShop.shippingZones.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-zinc-200">
                <p className="text-xs font-medium text-zinc-800 flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-[#0B4A6F]" />
                  <span>{lang === 'ar' ? 'مناطق الشحن' : 'Shipping Zones'}</span>
                </p>
                {activeShop.shippingZones.map((zone) => (
                  <div key={zone.id} className="flex items-center justify-between text-xs text-zinc-600">
                    <span>
                      {zone.name} ({zone.cities.join(', ')})
                    </span>
                    <span className="font-mono tabular-nums">
                      {zone.price.toFixed(3)} {dict.jod}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 border-t border-zinc-200 text-xs text-zinc-600 leading-relaxed">
              <p className="font-medium text-zinc-800 mb-1">
                {lang === 'ar' ? 'سياسة الإرجاع والاستبدال' : 'Return Policy'}
              </p>
              <p>{lang === 'ar' ? activeShop.returnPolicyAr : activeShop.returnPolicyEn}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Shop Catalog */}
      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold text-zinc-900">
            {lang === 'ar' ? 'كتالوج المحل' : 'Shop Inventory'} ({shopProducts.length})
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {shopProducts.map((product) => {
            const brand = brandMap.get(product.brandId);
            const eyePowerLabel = formatProductEyePowerLabel(product, lang);
            return (
              <article
                key={product.id}
                className="group bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(product)}
                  className="text-start cursor-pointer"
                >
                  <ProductVisual
                    src={product.imageUrl}
                    alt={lang === 'ar' ? product.nameAr : product.nameEn}
                    subtitle={product.sku}
                  />
                </button>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-xs text-zinc-600 mb-1">
                      <span className="font-semibold text-[#0B4A6F]">{brand?.name}</span> · <span className="font-mono">{product.sku}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="text-start font-semibold text-base text-zinc-900 hover:text-[#0B4A6F] cursor-pointer"
                    >
                      {lang === 'ar' ? product.nameAr : product.nameEn}
                    </button>
                    {eyePowerLabel && (
                      <p className="mt-1.5 font-mono text-[11px] text-[#0B4A6F] font-medium truncate">
                        {eyePowerLabel}
                      </p>
                    )}
                  </div>
                  <div className="pt-4 mt-4 border-t border-zinc-200 flex items-center justify-between">
                    <span className="font-mono text-base font-semibold text-[#0B4A6F] tabular-nums">
                      {product.basePrice.toFixed(3)} {dict.jod}
                    </span>
                    <button
                      type="button"
                      onClick={() => onQuickAdd(product)}
                      className="px-3.5 py-2 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] cursor-pointer"
                    >
                      {dict.addToBag}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Shop Reviews */}
      {shopReviews.length > 0 && (
        <section className="space-y-4 pt-4 border-t border-zinc-200">
          <h3 className="text-base font-semibold text-[#0B4A6F]">
            {lang === 'ar' ? 'تقييمات عملاء المحل' : 'Shop Customer Reviews'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {shopReviews.map((rev) => (
              <div key={rev.id} className="bg-zinc-50 border border-zinc-200 rounded-xl p-4">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-zinc-900">{rev.customerName}</span>
                  <span className="font-mono text-xs text-amber-700 tabular-nums">★ {rev.rating}.0</span>
                </div>
                <p className="text-xs text-zinc-600 leading-relaxed">{rev.comment}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
