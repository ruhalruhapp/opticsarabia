import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, MapPin, Sparkles, Store } from 'lucide-react';
import { JORDAN_CITIES } from '../data/seedData.ts';
import {
  getCategoryShowcaseImage,
  getProductImageSpec,
  VisualStyle,
} from '../shared/productImages.ts';
import {
  Brand,
  Category,
  FacetFilters,
  Language,
  Product,
  Shop,
} from '../types/optics.ts';
import { formatJOD, isBusinessApproved } from '../utils/jordanOptics.ts';
import { EyewearVisual } from './ProductVisual.tsx';

export type MegaMenuSection = 'eyewear' | 'brands' | 'shops';

export type MegaFrameShapeFilter =
  | 'all'
  | 'wayfarer'
  | 'aviator'
  | 'cat_eye'
  | 'round'
  | 'rimless';

interface CanonicalShowcaseItem {
  id: string;
  brandName: string;
  nameEn: string;
  nameAr: string;
  categorySlug: string;
  categoryId: string;
  frameShape: string;
  visualStyle: VisualStyle;
  price: number;
  shopLabelEn: string;
  shopLabelAr: string;
  city: string;
}

export const CANONICAL_SHOWCASE_ITEMS: CanonicalShowcaseItem[] = [
  {
    id: 'canon_wayfarer_acetate',
    brandName: 'Amman Atelier',
    nameEn: 'Havana Wayfarer Italian Acetate · AR',
    nameAr: 'نظارة وايفرر أسيتات إيطالي هافانا',
    categorySlug: 'eyeglasses',
    categoryId: 'cat_eyeglasses',
    frameShape: 'wayfarer',
    visualStyle: 'wayfarer',
    price: 135.0,
    shopLabelEn: 'Abdoun Optical Atelier',
    shopLabelAr: 'نظارات عبدون أتيليه',
    city: 'Amman',
  },
  {
    id: 'canon_aviator_polarized',
    brandName: 'Ray-Ban',
    nameEn: 'Brushed Gold Polarized Aviator · UV400',
    nameAr: 'نظارة شمسية أفياتور ذهبية مستقطبة',
    categorySlug: 'sunglasses',
    categoryId: 'cat_sunglasses',
    frameShape: 'aviator',
    visualStyle: 'aviator',
    price: 128.0,
    shopLabelEn: 'Red Sea Optics & Sun',
    shopLabelAr: 'بصريات البحر الأحمر',
    city: 'Aqaba',
  },
  {
    id: 'canon_rimless_titanium',
    brandName: 'Lindberg',
    nameEn: 'Sabae Screwless Rimless Titanium Frame',
    nameAr: 'إطار تيتانيوم ياباني بدون إطار فائق الخفة',
    categorySlug: 'eyeglasses',
    categoryId: 'cat_eyeglasses',
    frameShape: 'rimless',
    visualStyle: 'rimless',
    price: 245.0,
    shopLabelEn: 'Abdoun Optical Atelier',
    shopLabelAr: 'نظارات عبدون أتيليه',
    city: 'Amman',
  },
  {
    id: 'canon_cateye_blueblock',
    brandName: 'Tom Ford',
    nameEn: 'Sculpted Amber Cat-Eye · Blue-Light AR',
    nameAr: 'إطار عين القطة عنبري مع فلتر الضوء الأزرق',
    categorySlug: 'eyeglasses',
    categoryId: 'cat_eyeglasses',
    frameShape: 'cat_eye',
    visualStyle: 'cat_eye',
    price: 168.0,
    shopLabelEn: 'Mecca Street Vision Lab',
    shopLabelAr: 'مختبر رؤية شارع مكة',
    city: 'Amman',
  },
  {
    id: 'canon_titanium_round',
    brandName: 'Lindberg',
    nameEn: 'Minimalist Beta-Titanium Round · 9g',
    nameAr: 'إطار تيتانيوم دائري كلاسيكي ٩ غرام',
    categorySlug: 'eyeglasses',
    categoryId: 'cat_eyeglasses',
    frameShape: 'round',
    visualStyle: 'round',
    price: 215.0,
    shopLabelEn: 'Abdoun Optical Atelier',
    shopLabelAr: 'نظارات عبدون أتيليه',
    city: 'Amman',
  },
  {
    id: 'canon_contact_lenses',
    brandName: 'Acuvue',
    nameEn: 'Daily Silicone-Hydrogel Contact Lenses (30pk)',
    nameAr: 'عدسات لاصقة يومية مرطبة (٣٠ عدسة)',
    categorySlug: 'contact-lenses',
    categoryId: 'cat_contact_lenses',
    frameShape: 'round',
    visualStyle: 'contact_lenses',
    price: 29.5,
    shopLabelEn: 'Al-Hashemiya Optics Irbid',
    shopLabelAr: 'بصريات الهاشمية — إربد',
    city: 'Irbid',
  },
];

const FRAME_SHAPE_CHIPS: {
  id: MegaFrameShapeFilter;
  labelEn: string;
  labelAr: string;
}[] = [
  { id: 'all', labelEn: 'All Shapes', labelAr: 'كل الأشكال' },
  { id: 'wayfarer', labelEn: 'Wayfarer', labelAr: 'وايفرر' },
  { id: 'aviator', labelEn: 'Aviator', labelAr: 'أفياتور' },
  { id: 'cat_eye', labelEn: 'Cat-Eye', labelAr: 'عين القطة' },
  { id: 'round', labelEn: 'Round', labelAr: 'دائري' },
  { id: 'rimless', labelEn: 'Rimless', labelAr: 'بدون إطار' },
];

interface DesktopMegaMenuProps {
  activeMenu: MegaMenuSection | null;
  lang: Language;
  shops: Shop[];
  categories: Category[];
  brands: Brand[];
  products: Product[];
  onClose: () => void;
  onMouseEnterMenu: () => void;
  onMouseLeaveMenu: () => void;
  onOpenCatalog: (override?: Partial<FacetFilters>) => void;
  onSelectProduct: (product: Product) => void;
  onOpenShopPage: (shopId: string) => void;
}

interface DisplayCardItem {
  id: string;
  liveProduct?: Product;
  canonical?: CanonicalShowcaseItem;
  src: string;
  alt: string;
  brandName: string;
  title: string;
  shopLabel: string;
  city: string;
  price: number;
  visualStyle: string;
  categorySlug: string;
  frameShape?: string;
}

export function DesktopMegaMenu({
  activeMenu,
  lang,
  shops,
  categories,
  brands,
  products,
  onClose,
  onMouseEnterMenu,
  onMouseLeaveMenu,
  onOpenCatalog,
  onSelectProduct,
  onOpenShopPage,
}: DesktopMegaMenuProps) {
  const isAr = lang === 'ar';

  const [hoveredCategoryId, setHoveredCategoryId] = useState<string>('');
  const [hoveredBrandId, setHoveredBrandId] = useState<string>('');
  const [hoveredCity, setHoveredCity] = useState<string>('Amman');
  const [selectedShape, setSelectedShape] = useState<MegaFrameShapeFilter>('all');
  const [spotlightImgErr, setSpotlightImgErr] = useState(false);

  const shopMap = useMemo(() => new Map(shops.map((s) => [s.id, s])), [shops]);
  const brandMap = useMemo(() => new Map(brands.map((b) => [b.id, b])), [brands]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const verifiedRetailShops = useMemo(
    () =>
      shops.filter(
        (s) =>
          s.isActive &&
          isBusinessApproved(s) &&
          (!s.capabilities || s.capabilities.includes('retail_shop'))
      ),
    [shops]
  );

  useEffect(() => {
    setHoveredCategoryId('');
    setHoveredBrandId('');
    setHoveredCity('Amman');
    setSelectedShape('all');
    setSpotlightImgErr(false);
  }, [activeMenu]);

  const focusedCategory = useMemo(
    () => (hoveredCategoryId ? categoryMap.get(hoveredCategoryId) : undefined),
    [categoryMap, hoveredCategoryId]
  );

  const focusedBrand = useMemo(
    () => (hoveredBrandId ? brandMap.get(hoveredBrandId) : undefined),
    [brandMap, hoveredBrandId]
  );

  const activeCategorySlug = useMemo(() => {
    if (activeMenu === 'eyewear' && focusedCategory) {
      return focusedCategory.slug || 'eyeglasses';
    }
    if (activeMenu === 'brands') return 'brands';
    if (activeMenu === 'shops') return 'shops';
    return 'eyeglasses';
  }, [activeMenu, focusedCategory]);

  const spotlight = useMemo(
    () => getCategoryShowcaseImage(activeCategorySlug),
    [activeCategorySlug]
  );

  const featuredCards = useMemo<DisplayCardItem[]>(() => {
    if (!activeMenu) return [];

    const activeProducts = products.filter((p) => {
      if (p.deletedAt || !p.isActive) return false;
      const shop = shopMap.get(p.shopId);
      if (!shop || !shop.isActive) return false;

      if (activeMenu === 'eyewear' && hoveredCategoryId && p.categoryId !== hoveredCategoryId) {
        return false;
      }
      if (activeMenu === 'brands' && hoveredBrandId && p.brandId !== hoveredBrandId) {
        return false;
      }
      if (activeMenu === 'shops' && hoveredCity && shop.city !== hoveredCity) {
        return false;
      }

      if (selectedShape !== 'all') {
        const shape = p.attributes?.frame_shape;
        const rim = p.attributes?.rim_type;
        if (selectedShape === 'rimless') {
          if (rim !== 'rimless' && shape !== 'rimless') return false;
        } else if (shape !== selectedShape) {
          return false;
        }
      }
      return true;
    });

    const liveItems: DisplayCardItem[] = activeProducts.slice(0, 4).map((p) => {
      const shop = shopMap.get(p.shopId);
      const brand = brandMap.get(p.brandId);
      const cat = categoryMap.get(p.categoryId);
      const spec = getProductImageSpec({
        categorySlug: cat?.slug,
        categoryId: p.categoryId,
        frameShape: p.attributes?.frame_shape,
        rimType: p.attributes?.rim_type,
        productType: p.productType,
        imageUrl: p.imageUrl,
      });

      return {
        id: p.id,
        liveProduct: p,
        src: spec.src,
        alt: isAr ? p.nameAr : p.nameEn,
        brandName: brand?.name || 'OptiJordan',
        title: isAr ? p.nameAr : p.nameEn,
        shopLabel: shop ? (isAr ? shop.nameAr : shop.nameEn) : '',
        city: shop?.city || 'Amman',
        price: p.basePrice,
        visualStyle: spec.visualStyle,
        categorySlug: cat?.slug || 'eyeglasses',
        frameShape: p.attributes?.frame_shape,
      };
    });

    if (liveItems.length >= 4) {
      return liveItems;
    }

    // Backfill remaining slots cleanly with CANONICAL_SHOWCASE_ITEMS so real product photos always populate
    const canonicalCandidates = CANONICAL_SHOWCASE_ITEMS.filter((item) => {
      if (selectedShape !== 'all' && item.frameShape !== selectedShape) {
        return false;
      }
      if (activeMenu === 'eyewear' && hoveredCategoryId) {
        return item.categoryId === hoveredCategoryId;
      }
      return true;
    });

    const fallbackPool =
      canonicalCandidates.length > 0 ? canonicalCandidates : CANONICAL_SHOWCASE_ITEMS;

    const existingIds = new Set(liveItems.map((i) => i.id));
    for (const c of fallbackPool) {
      if (liveItems.length >= 4) break;
      if (existingIds.has(c.id)) continue;
      const spec = getProductImageSpec({
        visualStyle: c.visualStyle,
        categorySlug: c.categorySlug,
        frameShape: c.frameShape,
      });
      liveItems.push({
        id: c.id,
        canonical: c,
        src: spec.src,
        alt: isAr ? spec.altAr : spec.altEn,
        brandName: c.brandName,
        title: isAr ? c.nameAr : c.nameEn,
        shopLabel: isAr ? c.shopLabelAr : c.shopLabelEn,
        city: c.city,
        price: c.price,
        visualStyle: c.visualStyle,
        categorySlug: c.categorySlug,
        frameShape: c.frameShape,
      });
    }

    return liveItems;
  }, [
    activeMenu,
    brandMap,
    categoryMap,
    hoveredBrandId,
    hoveredCategoryId,
    hoveredCity,
    isAr,
    products,
    selectedShape,
    shopMap,
  ]);

  if (!activeMenu) return null;

  const handleCardClick = (card: DisplayCardItem) => {
    onClose();
    if (card.liveProduct) {
      onSelectProduct(card.liveProduct);
      return;
    }
    if (card.canonical) {
      onOpenCatalog({
        categoryId: card.canonical.categoryId,
        frameShape:
          card.canonical.frameShape === 'wayfarer' || card.canonical.frameShape === 'rimless'
            ? ''
            : card.canonical.frameShape,
        rimType: card.canonical.frameShape === 'rimless' ? 'rimless' : '',
        search: card.canonical.frameShape === 'wayfarer' ? '' : '',
      });
    }
  };

  return (
    <div
      data-testid="desktop-mega-menu"
      data-menu-section={activeMenu}
      onMouseEnter={onMouseEnterMenu}
      onMouseLeave={onMouseLeaveMenu}
      className="hidden md:block absolute inset-x-0 top-full z-40 px-4 lg:px-10 pt-1.5"
    >
      <div className="mega-panel-slide-in max-w-[1320px] mx-auto bg-white border border-[#E8DFDC] rounded-[22px] shadow-[0_24px_60px_rgba(16,43,85,0.16)] overflow-hidden">
        <div className="grid grid-cols-12 divide-x rtl:divide-x-reverse divide-[#EEE6E4]">
          {/* LEFT COLUMN: Categories / Curated Brands / Jordanian Cities */}
          <div className="col-span-3 bg-[#FFFAF7] p-5 flex flex-col justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#ED4968] mb-3">
                {activeMenu === 'eyewear'
                  ? isAr
                    ? 'الأقسام البصرية'
                    : 'Eyewear Categories'
                  : activeMenu === 'brands'
                    ? isAr
                      ? 'الماركات المعتمدة'
                      : 'Curated Optical Houses'
                    : isAr
                      ? 'مدن ومحافظات الأردن'
                      : 'Opticians Across Jordan'}
              </p>

              {activeMenu === 'eyewear' && (
                <ul className="space-y-1">
                  {categories.map((cat) => {
                    const count = products.filter(
                      (p) => p.categoryId === cat.id && p.isActive && !p.deletedAt
                    ).length;
                    const isFocused = hoveredCategoryId === cat.id;
                    return (
                      <li key={cat.id}>
                        <button
                          type="button"
                          onMouseEnter={() => {
                            setHoveredCategoryId(cat.id);
                            setSpotlightImgErr(false);
                          }}
                          onClick={() => {
                            onClose();
                            onOpenCatalog({ categoryId: cat.id });
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${
                            isFocused
                              ? 'bg-white text-[#102B55] shadow-xs border border-[#E8DFDC]'
                              : 'text-[#2D3E58] hover:bg-white/80 hover:text-[#102B55]'
                          }`}
                        >
                          <span className="truncate">{isAr ? cat.nameAr : cat.nameEn}</span>
                          <span className="text-[11px] font-mono tabular-nums text-[#69778A] shrink-0">
                            {count}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {activeMenu === 'brands' && (
                <ul className="space-y-1">
                  {brands.map((brand) => {
                    const count = products.filter(
                      (p) => p.brandId === brand.id && p.isActive && !p.deletedAt
                    ).length;
                    const isFocused = hoveredBrandId === brand.id;
                    return (
                      <li key={brand.id}>
                        <button
                          type="button"
                          onMouseEnter={() => setHoveredBrandId(brand.id)}
                          onClick={() => {
                            onClose();
                            onOpenCatalog({ brandId: brand.id });
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${
                            isFocused
                              ? 'bg-white text-[#102B55] shadow-xs border border-[#E8DFDC]'
                              : 'text-[#2D3E58] hover:bg-white/80 hover:text-[#102B55]'
                          }`}
                        >
                          <span className="truncate">{brand.name}</span>
                          <span className="text-[11px] font-mono tabular-nums text-[#69778A] shrink-0">
                            {count > 0 ? count : 'New'}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {activeMenu === 'shops' && (
                <div className="space-y-3">
                  <ul className="space-y-1">
                    {JORDAN_CITIES.map((city) => {
                      const cityShops = verifiedRetailShops.filter((s) => s.city === city);
                      const isFocused = hoveredCity === city;
                      return (
                        <li key={city}>
                          <button
                            type="button"
                            onMouseEnter={() => setHoveredCity(city)}
                            onClick={() => {
                              onClose();
                              onOpenCatalog({ city, shopId: '' });
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${
                              isFocused
                                ? 'bg-white text-[#102B55] shadow-xs border border-[#E8DFDC]'
                                : 'text-[#2D3E58] hover:bg-white/80 hover:text-[#102B55]'
                            }`}
                          >
                            <span className="inline-flex items-center gap-1.5 truncate">
                              <MapPin className="w-3.5 h-3.5 text-[#ED4968] shrink-0" />
                              <span>{city}</span>
                            </span>
                            <span className="text-[11px] font-mono tabular-nums text-[#69778A] shrink-0">
                              {cityShops.length}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="pt-2 border-t border-[#EEE6E4] space-y-1.5">
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#69778A]">
                      {isAr ? 'متاجر موثقة' : 'Featured Storefronts'}
                    </p>
                    {verifiedRetailShops.slice(0, 3).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenShopPage(s.id);
                        }}
                        className="w-full text-start px-2.5 py-1.5 rounded-lg hover:bg-white text-xs text-[#102B55] flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Store className="w-3.5 h-3.5 text-[#0B4A6F] shrink-0" />
                        <span className="truncate font-medium">
                          {isAr ? s.nameAr : s.nameEn}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#EEE6E4]">
              <button
                type="button"
                data-testid="mega-menu-shop-all"
                onClick={() => {
                  onClose();
                  if (activeMenu === 'eyewear') {
                    onOpenCatalog(focusedCategory ? { categoryId: focusedCategory.id } : {});
                  } else if (activeMenu === 'brands') {
                    onOpenCatalog(focusedBrand ? { brandId: focusedBrand.id } : {});
                  } else if (activeMenu === 'shops' && hoveredCity) {
                    onOpenCatalog({ city: hoveredCity });
                  } else {
                    onOpenCatalog();
                  }
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#ED4968] hover:text-[#D93A58] hover:underline underline-offset-4 transition-colors cursor-pointer"
              >
                <span>
                  {activeMenu === 'eyewear'
                    ? focusedCategory
                      ? isAr
                        ? `تسوق الكل · ${focusedCategory.nameAr}`
                        : `Shop All ${focusedCategory.nameEn}`
                      : isAr
                        ? 'تسوق الكل'
                        : 'Shop All'
                    : activeMenu === 'brands'
                      ? focusedBrand
                        ? isAr
                          ? `تسوق الكل · ${focusedBrand.name}`
                          : `Shop All ${focusedBrand.name}`
                        : isAr
                          ? 'تسوق كل الماركات'
                          : 'Shop All'
                      : hoveredCity
                        ? isAr
                          ? `تسوق الكل في ${hoveredCity}`
                          : `Shop All in ${hoveredCity}`
                        : isAr
                          ? 'تسوق كل المحلات'
                          : 'Shop All'}
                </span>
                <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
              </button>
            </div>
          </div>

          {/* CENTER COLUMN: Shape Filters + 2x2 Featured Product Image Grid */}
          <div className="col-span-6 p-5 space-y-4 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F0E9E7]">
              <span className="text-xs font-bold text-[#102B55]">
                {isAr ? 'تصفية حسب شكل الإطار' : 'Filter by Frame Shape'}
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                {FRAME_SHAPE_CHIPS.map((chip) => {
                  const active = selectedShape === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      data-mega-shape={chip.id}
                      onClick={() => setSelectedShape(chip.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#102B55] text-white'
                          : 'bg-[#FFFAF7] text-[#2D3E58] border border-[#EAE0DD] hover:border-[#102B55]/40'
                      }`}
                    >
                      {isAr ? chip.labelAr : chip.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              key={`${activeMenu}-${hoveredCategoryId}-${hoveredBrandId}-${hoveredCity}-${selectedShape}`}
              className="grid grid-cols-2 gap-3.5"
            >
              {featuredCards.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid="mega-menu-product-card"
                  onClick={() => handleCardClick(item)}
                  className={`mega-card-slide-in mega-card-delay-${Math.min(idx, 3)} group text-start rounded-2xl border border-[#ECE4E1] bg-white overflow-hidden hover:border-[#ED4968]/70 hover:scale-[1.02] hover:-translate-y-0.5 active:scale-[0.99] hover:shadow-[0_12px_28px_rgba(16,43,85,0.11)] transition-all duration-200 ease-out flex flex-col cursor-pointer will-change-transform`}
                >
                  <EyewearVisual
                    src={item.src}
                    alt={item.alt}
                    visualStyle={item.visualStyle}
                    categorySlug={item.categorySlug}
                    frameShape={item.frameShape}
                    lang={lang}
                    aspectClass="aspect-[4/3]"
                  />
                  <div className="p-3 flex-1 flex flex-col justify-between gap-1.5 w-full">
                    <div>
                      <p className="text-[10.5px] font-bold uppercase tracking-wide text-[#0B4A6F] truncate">
                        {item.brandName} · {item.city}
                      </p>
                      <h4 className="text-[12.5px] font-semibold text-[#102B55] leading-snug line-clamp-1 group-hover:text-[#ED4968] transition-colors mt-0.5">
                        {item.title}
                      </h4>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[10.5px] text-[#69778A] truncate">
                        {item.shopLabel}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#102B55] tabular-nums shrink-0">
                        {formatJOD(item.price)} {isAr ? 'د.أ' : 'JOD'}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
            <div className="pt-3 border-t border-[#F0E9E7] flex items-center justify-between gap-3">
              <span className="text-[11px] text-[#69778A]">
                {focusedCategory
                  ? isAr
                    ? `عرض مختارات ${focusedCategory.nameAr}`
                    : `Featured in ${focusedCategory.nameEn}`
                  : isAr
                    ? 'منتجات مختارة من محلات الأردن الموثقة'
                    : 'Curated from verified Jordan optical shops'}
              </span>
              <button
                type="button"
                data-testid="mega-menu-grid-shop-all"
                onClick={() => {
                  onClose();
                  const shapeFilter: Partial<FacetFilters> =
                    selectedShape === 'rimless'
                      ? { rimType: 'rimless' }
                      : selectedShape !== 'all' && selectedShape !== 'wayfarer'
                        ? { frameShape: selectedShape }
                        : {};
                  if (activeMenu === 'eyewear' && focusedCategory) {
                    onOpenCatalog({ categoryId: focusedCategory.id, ...shapeFilter });
                  } else if (activeMenu === 'brands' && focusedBrand) {
                    onOpenCatalog({ brandId: focusedBrand.id, ...shapeFilter });
                  } else if (activeMenu === 'shops' && hoveredCity) {
                    onOpenCatalog({ city: hoveredCity, ...shapeFilter });
                  } else {
                    onOpenCatalog(shapeFilter);
                  }
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#102B55] hover:text-[#ED4968] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>
                  {activeMenu === 'eyewear' && focusedCategory
                    ? isAr
                      ? `تسوق كل ${focusedCategory.nameAr}`
                      : `Shop All ${focusedCategory.nameEn}`
                    : activeMenu === 'brands' && focusedBrand
                      ? isAr
                        ? `تسوق كل ${focusedBrand.name}`
                        : `Shop All ${focusedBrand.name}`
                      : activeMenu === 'shops' && hoveredCity
                        ? isAr
                          ? `تسوق الكل في ${hoveredCity}`
                          : `Shop All in ${hoveredCity}`
                        : isAr
                          ? 'تسوق الكل'
                          : 'Shop All'}
                </span>
                <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN: Editorial Spotlight Panel */}
          <div className="col-span-3 p-5 bg-[#FFFAF7] flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-[#EAE0DD] bg-[#F2ECE9]">
                {!spotlightImgErr ? (
                  <img
                    src={spotlight.src}
                    alt={isAr ? spotlight.altAr : spotlight.altEn}
                    referrerPolicy="no-referrer"
                    onError={() => setSpotlightImgErr(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#102B55] to-[#183C70]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0A1931]/75 via-[#0A1931]/15 to-transparent" />
                <span className="absolute bottom-2.5 start-3 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-white/95">
                  <Sparkles className="w-3 h-3 text-[#ED4968]" />
                  <span>{isAr ? spotlight.eyebrowAr : spotlight.eyebrowEn}</span>
                </span>
              </div>

              <div>
                <h3 className="font-manrope font-extrabold text-[15px] text-[#102B55] leading-snug">
                  {isAr ? spotlight.titleAr : spotlight.titleEn}
                </h3>
                <p className="text-[12px] text-[#3E4C63] leading-relaxed mt-1.5">
                  {isAr ? spotlight.subtitleAr : spotlight.subtitleEn}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                if (activeMenu === 'shops' && hoveredCity) {
                  onOpenCatalog({ city: hoveredCity });
                } else if (activeMenu === 'brands' && hoveredBrandId) {
                  onOpenCatalog({ brandId: hoveredBrandId });
                } else if (activeMenu === 'eyewear' && hoveredCategoryId) {
                  onOpenCatalog({ categoryId: hoveredCategoryId });
                } else {
                  onOpenCatalog();
                }
              }}
              className="w-full rounded-full bg-[#ED4968] hover:bg-[#D93A58] text-white px-4 py-2.5 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>
                {isAr ? 'استكشف التشكيلة الآن' : 'Explore Collection'}
              </span>
              <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
