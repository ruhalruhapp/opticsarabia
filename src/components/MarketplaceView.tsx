import { useMemo } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { t } from '../data/i18n.ts';
import { JORDAN_CITIES } from '../data/seedData.ts';
import {
  Brand,
  Category,
  FacetFilters,
  Language,
  OpticsAttribute,
  Product,
  Shop,
} from '../types/optics.ts';
import {
  formatProductEyePowerLabel,
  getProductEyePowerMode,
  isEyePowerApplicable,
} from '../utils/eyePower.ts';
import { containsNormalizedQuery, formatJOD } from '../utils/jordanOptics.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface MarketplaceViewProps {
  lang: Language;
  shops: Shop[];
  categories: Category[];
  brands: Brand[];
  attributes: OpticsAttribute[];
  products: Product[];
  filters: FacetFilters;
  onChangeFilters: (next: FacetFilters) => void;
  onResetFilters: () => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onOpenShopPage: (shopId: string) => void;
  sortBy: 'featured' | 'price_asc' | 'price_desc';
  onChangeSort: (s: 'featured' | 'price_asc' | 'price_desc') => void;
}

export function MarketplaceView({
  lang,
  shops,
  categories,
  brands,
  attributes,
  products,
  filters,
  onChangeFilters,
  onResetFilters,
  onSelectProduct,
  onQuickAdd,
  onOpenShopPage,
  sortBy,
  onChangeSort,
}: MarketplaceViewProps) {
  const dict = t(lang);

  const shopMap = new Map(shops.map((s) => [s.id, s]));
  const brandMap = new Map(brands.map((b) => [b.id, b]));
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const getAttr = (code: string) => attributes.find((a) => a.code === code);
  const frameMaterialAttr = getAttr('frame_material');
  const frameShapeAttr = getAttr('frame_shape');
  const rimTypeAttr = getAttr('rim_type');
  const lensTypeAttr = getAttr('lens_type');
  const lensCoatingsAttr = getAttr('lens_coatings');

  const applySignaturePreset = () => {
    onChangeFilters({
      ...filters,
      city: 'Amman',
      frameMaterial: 'acetate',
      frameShape: 'cat_eye',
      lensType: 'progressive',
      lensCoatings: ['anti_reflective'],
      shopId: '',
    });
    document.getElementById('marketplace-catalog')?.scrollIntoView({ behavior: 'smooth' });
  };

  const toggleCoating = (val: string) => {
    const exists = filters.lensCoatings.includes(val);
    onChangeFilters({
      ...filters,
      lensCoatings: exists
        ? filters.lensCoatings.filter((c) => c !== val)
        : [...filters.lensCoatings, val],
    });
  };

  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        if (p.deletedAt) return false;
        const shop = shopMap.get(p.shopId);
        if (!shop || !shop.isActive || !p.isActive) return false;
        if (filters.shopId && p.shopId !== filters.shopId) return false;
        if (filters.city && shop.city !== filters.city) return false;
        if (filters.categoryId && p.categoryId !== filters.categoryId) return false;
        if (filters.brandId && p.brandId !== filters.brandId) return false;
        if (filters.gender && p.gender !== filters.gender) return false;
        if (filters.minRating > 0 && (shop.ratingAvg ?? 0) < filters.minRating) return false;
        if (p.basePrice > filters.maxPrice) return false;

        const attrs = p.attributes || {};
        if (filters.frameMaterial && attrs.frame_material !== filters.frameMaterial) return false;
        if (filters.frameShape && attrs.frame_shape !== filters.frameShape) return false;
        if (filters.rimType && attrs.rim_type !== filters.rimType) return false;
        if (filters.lensType && attrs.lens_type !== filters.lensType) return false;
        if (filters.polarizedOnly && attrs.polarized !== true) return false;
        if (filters.eyePowerFilter === 'power_supported' && !isEyePowerApplicable(p)) return false;
        if (filters.eyePowerFilter === 'plano_only' && getProductEyePowerMode(p) !== 'plano') {
          return false;
        }
        if (filters.lensCoatings.length > 0) {
          const prodCoatings = attrs.lens_coatings || p.coatingTags || [];
          if (!filters.lensCoatings.every((c) => prodCoatings.includes(c))) return false;
        }

        if (filters.search.trim()) {
          const brandName = brandMap.get(p.brandId)?.name ?? '';
          const matched = containsNormalizedQuery(
            [p.nameEn, p.nameAr, p.sku, p.barcode, brandName, shop.nameEn, shop.nameAr]
              .filter(Boolean)
              .join(' '),
            filters.search
          );
          if (!matched) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price_asc') return a.basePrice - b.basePrice;
        if (sortBy === 'price_desc') return b.basePrice - a.basePrice;
        return Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured));
      });
  }, [products, shopMap, brandMap, filters, sortBy]);

  const activeFilterCount =
    (filters.city ? 1 : 0) +
    (filters.shopId ? 1 : 0) +
    (filters.categoryId ? 1 : 0) +
    (filters.brandId ? 1 : 0) +
    (filters.gender ? 1 : 0) +
    (filters.frameMaterial ? 1 : 0) +
    (filters.frameShape ? 1 : 0) +
    (filters.rimType ? 1 : 0) +
    (filters.lensType ? 1 : 0) +
    (filters.eyePowerFilter ? 1 : 0) +
    filters.lensCoatings.length +
    (filters.polarizedOnly ? 1 : 0);

  return (
    <div className="bg-white">
      {/* Main Catalog Workspace */}
      <section id="marketplace-catalog" className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 mb-6 border-b border-zinc-200">
          <div>
            <h1 className="font-display text-3xl font-semibold text-[#0B4A6F]">
              {lang === 'ar' ? 'الكتالوج البصري في الأردن' : 'OptiJordan Optical Marketplace'}
            </h1>
            <p className="text-sm text-zinc-600 mt-1">
              {dict.heroSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={applySignaturePreset}
            className="px-4 py-2 rounded-lg border border-[#0B4A6F]/30 bg-white text-[#0B4A6F] text-xs font-semibold hover:border-[#FF6845] hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {dict.heroCtaPreset}
          </button>
        </div>

        {/* Search & Sort Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 mb-8 border-b border-zinc-200">
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-[#0B4A6F] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
              placeholder={dict.searchPlaceholder}
              className="w-full ps-10 pe-4 py-2.5 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0B4A6F]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-zinc-600 font-mono tabular-nums">
              {filteredProducts.length} {lang === 'ar' ? 'منتج' : 'items'}
            </span>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#111315] bg-[#FF6845]/15 border border-[#FF6845] rounded-lg hover:bg-[#FF6845]/25 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>
                  {dict.resetFilters} ({activeFilterCount})
                </span>
              </button>
            )}
            <select
              value={sortBy}
              onChange={(e) => onChangeSort(e.target.value as 'featured' | 'price_asc' | 'price_desc')}
              className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-medium text-zinc-800 focus:outline-none focus:border-[#0B4A6F]"
            >
              <option value="featured">{lang === 'ar' ? 'الأكثر تميزاً' : 'Featured'}</option>
              <option value="price_asc">{lang === 'ar' ? 'السعر: من الأقل' : 'Price: Low to High'}</option>
              <option value="price_desc">{lang === 'ar' ? 'السعر: من الأعلى' : 'Price: High to Low'}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Normalized Faceted Filter Sidebar */}
          <aside className="lg:col-span-3 bg-zinc-50 border border-zinc-200 rounded-xl p-5 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#0B4A6F]" />
                <h2 className="font-sans text-sm font-semibold text-[#0B4A6F]">
                  {dict.filtersTitle}
                </h2>
              </div>
            </div>

            {/* City Filter */}
            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                {lang === 'ar' ? 'المدينة' : 'City'}
              </label>
              <select
                value={filters.city}
                onChange={(e) => onChangeFilters({ ...filters, city: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-900 focus:outline-none focus:border-[#0B4A6F]"
              >
                <option value="">{dict.allCities}</option>
                {JORDAN_CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>

            {/* Category Filter */}
            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                {lang === 'ar' ? 'الفئة' : 'Category'}
              </label>
              <select
                value={filters.categoryId}
                onChange={(e) => onChangeFilters({ ...filters, categoryId: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-900 focus:outline-none focus:border-[#0B4A6F]"
              >
                <option value="">{dict.allCategories}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'ar' ? c.nameAr : c.nameEn}
                  </option>
                ))}
              </select>
            </div>

            {/* Brand & Gender */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  {lang === 'ar' ? 'العلامة' : 'Brand'}
                </label>
                <select
                  value={filters.brandId}
                  onChange={(e) => onChangeFilters({ ...filters, brandId: e.target.value })}
                  className="w-full px-2.5 py-2 bg-white border border-zinc-200 rounded-lg text-xs text-zinc-900 focus:outline-none focus:border-[#0B4A6F]"
                >
                  <option value="">{dict.allBrands}</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  {lang === 'ar' ? 'الفئة المستهدفة' : 'Gender'}
                </label>
                <select
                  value={filters.gender}
                  onChange={(e) => onChangeFilters({ ...filters, gender: e.target.value })}
                  className="w-full px-2.5 py-2 bg-white border border-zinc-200 rounded-lg text-xs text-zinc-900 focus:outline-none focus:border-[#0B4A6F]"
                >
                  <option value="">{dict.allGenders}</option>
                  <option value="women">{lang === 'ar' ? 'نسائي' : 'Women'}</option>
                  <option value="men">{lang === 'ar' ? 'رجالي' : 'Men'}</option>
                  <option value="unisex">{lang === 'ar' ? 'للجنسين' : 'Unisex'}</option>
                </select>
              </div>
            </div>

            {/* Eye Power Filter (Plano / Power) */}
            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                {dict.eyePowerTitle}
              </label>
              <select
                value={filters.eyePowerFilter}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    eyePowerFilter: e.target.value as FacetFilters['eyePowerFilter'],
                  })
                }
                className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-900 focus:outline-none focus:border-[#0B4A6F]"
              >
                <option value="">{lang === 'ar' ? 'الكل' : 'Any Eye Power'}</option>
                <option value="power_supported">
                  {lang === 'ar' ? 'متوفر بدرجة نظر (يمين/يسار)' : 'Sold with Eye Power (OD/OS)'}
                </option>
                <option value="plano_only">
                  {lang === 'ar' ? 'بلانو فقط (بدون درجة)' : 'Plano Only (No Power · 0.00)'}
                </option>
              </select>
            </div>

            {/* Normalized Attribute: Frame Material */}
            {frameMaterialAttr && (
              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  {lang === 'ar' ? frameMaterialAttr.nameAr : frameMaterialAttr.nameEn}
                </label>
                <select
                  value={filters.frameMaterial}
                  onChange={(e) => onChangeFilters({ ...filters, frameMaterial: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-900 focus:outline-none focus:border-[#0B4A6F]"
                >
                  <option value="">{lang === 'ar' ? 'الكل' : 'Any Material'}</option>
                  {frameMaterialAttr.options?.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {lang === 'ar' ? opt.labelAr : opt.labelEn}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Normalized Attribute: Frame Shape */}
            {frameShapeAttr && (
              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  {lang === 'ar' ? frameShapeAttr.nameAr : frameShapeAttr.nameEn}
                </label>
                <select
                  value={filters.frameShape}
                  onChange={(e) => onChangeFilters({ ...filters, frameShape: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-900 focus:outline-none focus:border-[#0B4A6F]"
                >
                  <option value="">{lang === 'ar' ? 'الكل' : 'Any Shape'}</option>
                  {frameShapeAttr.options?.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {lang === 'ar' ? opt.labelAr : opt.labelEn}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Normalized Attribute: Rim Type */}
            {rimTypeAttr && (
              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  {lang === 'ar' ? rimTypeAttr.nameAr : rimTypeAttr.nameEn}
                </label>
                <select
                  value={filters.rimType}
                  onChange={(e) => onChangeFilters({ ...filters, rimType: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-900 focus:outline-none focus:border-[#0B4A6F]"
                >
                  <option value="">{lang === 'ar' ? 'الكل' : 'Any Rim'}</option>
                  {rimTypeAttr.options?.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {lang === 'ar' ? opt.labelAr : opt.labelEn}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Normalized Attribute: Lens Type */}
            {lensTypeAttr && (
              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  {lang === 'ar' ? lensTypeAttr.nameAr : lensTypeAttr.nameEn}
                </label>
                <select
                  value={filters.lensType}
                  onChange={(e) => onChangeFilters({ ...filters, lensType: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-900 focus:outline-none focus:border-[#0B4A6F]"
                >
                  <option value="">{lang === 'ar' ? 'الكل' : 'Any Lens Type'}</option>
                  {lensTypeAttr.options?.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {lang === 'ar' ? opt.labelAr : opt.labelEn}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Normalized Attribute: Lens Coatings (Multiselect) */}
            {lensCoatingsAttr && (
              <div>
                <p className="text-xs font-medium text-zinc-600 mb-2">
                  {lang === 'ar' ? lensCoatingsAttr.nameAr : lensCoatingsAttr.nameEn}
                </p>
                <div className="space-y-1.5">
                  {lensCoatingsAttr.options?.map((opt) => {
                    const checked = filters.lensCoatings.includes(opt.value);
                    return (
                      <label
                        key={opt.value}
                        className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer py-0.5"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCoating(opt.value)}
                          className="rounded border-zinc-300 text-[#0B4A6F] focus:ring-[#0B4A6F]"
                        />
                        <span>{lang === 'ar' ? opt.labelAr : opt.labelEn}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Polarized & Max Price */}
            <div className="pt-2 border-t border-zinc-100 space-y-3">
              <label className="flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.polarizedOnly}
                  onChange={(e) =>
                    onChangeFilters({ ...filters, polarizedOnly: e.target.checked })
                  }
                  className="rounded border-zinc-300 text-[#0B4A6F] focus:ring-[#0B4A6F]"
                />
                <span>{lang === 'ar' ? 'عدسات مستقطبة فقط' : 'Polarized Lenses Only'}</span>
              </label>

              <div>
                <div className="flex items-center justify-between text-xs text-zinc-600 mb-1">
                  <span>{dict.maxPrice}</span>
                  <span className="font-mono tabular-nums font-medium text-zinc-900">
                    {filters.maxPrice.toFixed(0)} {dict.jod}
                  </span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={350}
                  step={5}
                  value={filters.maxPrice}
                  onChange={(e) =>
                    onChangeFilters({ ...filters, maxPrice: Number(e.target.value) })
                  }
                  className="w-full accent-[#FF6845]"
                />
              </div>
            </div>
          </aside>

          {/* 3-Column Product Catalog Grid */}
          <div className="lg:col-span-9">
            {filteredProducts.length === 0 ? (
              <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-12 text-center">
                <h3 className="text-lg font-semibold text-[#0B4A6F] mb-2">
                  {dict.noResultsTitle}
                </h3>
                <p className="text-sm text-zinc-600 max-w-md mx-auto mb-6">
                  {dict.noResultsBody}
                </p>
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="px-5 py-2.5 bg-[#FF6845] text-[#111315] text-sm font-semibold rounded-lg hover:bg-[#F25430] transition-colors cursor-pointer"
                >
                  {dict.resetFilters}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {filteredProducts.map((product) => {
                  const shop = shopMap.get(product.shopId);
                  const brand = brandMap.get(product.brandId);
                  const category = catMap.get(product.categoryId);
                  const attrs = product.attributes || {};
                  const dims =
                    attrs.lens_width_mm && attrs.bridge_width_mm && attrs.temple_length_mm
                      ? `${attrs.lens_width_mm}-${attrs.bridge_width_mm}-${attrs.temple_length_mm} mm`
                      : null;
                  const eyePowerLabel = formatProductEyePowerLabel(product, lang);

                  return (
                    <article
                      key={product.id}
                      className="group bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col shadow-xs transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:border-[#0B4A6F]/50"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="text-start focus-visible:outline-none cursor-pointer"
                      >
                        <ProductVisual
                          src={product.imageUrl}
                          alt={lang === 'ar' ? product.nameAr : product.nameEn}
                          subtitle={dims ?? product.sku}
                          categorySlug={category?.slug}
                          frameShape={attrs.frame_shape}
                          rimType={attrs.rim_type}
                          productType={product.productType}
                          lang={lang}
                        />
                      </button>

                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div>
                          {/* Unboxed Metadata Line (Zero-Pill Rule) */}
                          <div className="flex items-center gap-1.5 text-xs text-zinc-600 mb-1.5 truncate">
                            <span className="font-semibold text-[#0B4A6F] truncate">
                              {brand?.name ?? 'Optical'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">
                              {lang === 'ar' ? category?.nameAr : category?.nameEn}
                            </span>
                            {dims && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-[11px] tabular-nums shrink-0">
                                  {dims}
                                </span>
                              </>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => onSelectProduct(product)}
                            className="text-start block w-full cursor-pointer"
                          >
                            <h3 className="text-base font-semibold text-zinc-900 leading-snug line-clamp-2 group-hover:text-[#0B4A6F] transition-colors">
                              {lang === 'ar' ? product.nameAr : product.nameEn}
                            </h3>
                          </button>

                          {eyePowerLabel && (
                            <p className="mt-1.5 font-mono text-[11px] text-[#0B4A6F] font-medium truncate">
                              {eyePowerLabel}
                            </p>
                          )}

                          {shop && (
                            <button
                              type="button"
                              onClick={() => onOpenShopPage(shop.id)}
                              className="mt-1.5 text-xs text-zinc-600 hover:text-[#0B4A6F] transition-colors flex items-center gap-1.5 truncate cursor-pointer"
                            >
                              <span className="truncate">
                                {lang === 'ar' ? shop.nameAr : shop.nameEn}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="shrink-0">{shop.city}</span>
                              {shop.ratingAvg ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums shrink-0">
                                    ★ {shop.ratingAvg.toFixed(1)}
                                  </span>
                                </>
                              ) : null}
                            </button>
                          )}
                        </div>

                        <div className="pt-4 mt-4 border-t border-zinc-200 flex items-center justify-between gap-3">
                          <div className="flex items-baseline gap-2">
                            <span className="font-mono text-base font-semibold text-[#0B4A6F] tabular-nums">
                              {formatJOD(product.basePrice)} {dict.jod}
                            </span>
                            {product.compareAtPrice && product.compareAtPrice > product.basePrice && (
                              <span className="font-mono text-xs text-zinc-400 line-through tabular-nums">
                                {formatJOD(product.compareAtPrice)}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={product.stockQuantity <= 0}
                            onClick={() => onQuickAdd(product)}
                            className="px-3.5 py-2 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] disabled:bg-zinc-200 disabled:text-zinc-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {product.stockQuantity > 0 ? dict.addToBag : dict.outOfStock}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
