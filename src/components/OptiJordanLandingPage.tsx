import { useState } from 'react';
import {
  ArrowRight,
  Package,
  Search,
  Store,
  UserRound,
  X,
} from 'lucide-react';
import {
  Brand,
  Category,
  FacetFilters,
  Language,
  Product,
  Shop,
  UserProfile,
} from '../types/optics.ts';
import { Header, OptiJordanLogo } from './Header.tsx';
import { ActiveTab } from './Navbar.tsx';

export { OptiJordanLogo };

interface OptiJordanLandingPageProps {
  lang: Language;
  shops: Shop[];
  categories: Category[];
  brands: Brand[];
  products: Product[];
  filters: FacetFilters;
  user: UserProfile | null;
  cartCount: number;
  onChangeFilters: (next: FacetFilters) => void;
  onOpenCatalog: (overrideFilters?: Partial<FacetFilters>) => void;
  onSelectProduct: (product: Product) => void;
  onOpenShopPage: (shopId: string) => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenAuth: () => void;
  onOpenCart: () => void;
  onToggleLang?: () => void;
}

const MAP_PINS: { id: string; city: string; x: number; y: number; tone: 'pink' | 'navy' }[] = [
  { id: 'p_irbid', city: 'Irbid', x: 146, y: 42, tone: 'pink' },
  { id: 'p_mafraq', city: 'Irbid', x: 186, y: 54, tone: 'navy' },
  { id: 'p_ruwaished', city: 'Zarqa', x: 268, y: 50, tone: 'pink' },
  { id: 'p_salt', city: 'Salt', x: 132, y: 84, tone: 'navy' },
  { id: 'p_amman_w', city: 'Amman', x: 146, y: 102, tone: 'navy' },
  { id: 'p_amman_c', city: 'Amman', x: 158, y: 112, tone: 'pink' },
  { id: 'p_zarqa', city: 'Zarqa', x: 184, y: 102, tone: 'navy' },
  { id: 'p_madaba', city: 'Madaba', x: 142, y: 136, tone: 'pink' },
  { id: 'p_karak', city: 'Madaba', x: 122, y: 184, tone: 'pink' },
  { id: 'p_maan', city: 'Aqaba', x: 142, y: 238, tone: 'navy' },
  { id: 'p_tafilah', city: 'Aqaba', x: 112, y: 214, tone: 'pink' },
  { id: 'p_aqaba', city: 'Aqaba', x: 84, y: 274, tone: 'pink' },
];

export function OptiJordanLandingPage({
  lang,
  shops,
  categories,
  brands,
  products,
  filters,
  user,
  cartCount,
  onChangeFilters,
  onOpenCatalog,
  onSelectProduct,
  onOpenShopPage,
  onNavigateTab,
  onOpenAuth,
  onOpenCart,
  onToggleLang,
}: OptiJordanLandingPageProps) {
  const [selectedCity, setSelectedCity] = useState<string>(filters.city || 'Amman');
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | 'contact' | null>(null);
  const [heroImgErr, setHeroImgErr] = useState(false);

  const isAr = lang === 'ar';

  const handleCitySelect = (city: string) => {
    setSelectedCity(city);
    onChangeFilters({
      ...filters,
      city: city === 'All Jordan' ? '' : city,
      shopId: '',
    });
  };

  const handleBrandClick = (brandName: string) => {
    const matched = brands.find(
      (b) => b.name.toLowerCase().includes(brandName.toLowerCase())
    );
    onOpenCatalog({
      brandId: matched ? matched.id : '',
      search: matched ? '' : brandName,
    });
  };

  const selectedCityShopCount = shops.filter(
    (s) => s.isVerified && s.isActive && (selectedCity === 'All Jordan' || s.city === selectedCity)
  ).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFAF7] text-[#102B55] font-dmsans selection:bg-[#ED4968] selection:text-white">
      {/* SECTION 1 & 2 — UNIFIED HEADER + HERO CANVAS (seamless sky blend on desktop) */}
      <div className="w-full relative bg-[#FFFAF7]">
        {/* Isolated Background Layer so DesktopMegaMenu never gets clipped */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {/* Desktop Full-Bleed Photographic Background Spanning Seamlessly Behind Header */}
          {!heroImgErr ? (
            <img
              src="/src/assets/images/optijordan_hero_amman_1796158619416.jpg"
              alt={
                isAr
                  ? 'سيدة أردنية مبتسمة ترتدي نظارة طبية في أجواء عمّان المشمسة مع العلم الأردني'
                  : 'Smiling Jordanian woman wearing eyeglasses in Amman sunlight with the Jordan flag'
              }
              referrerPolicy="no-referrer"
              onError={() => setHeroImgErr(true)}
              className="hidden lg:block absolute inset-0 w-full h-full object-cover object-[78%_22%] rtl:-scale-x-100 select-none pointer-events-none"
            />
          ) : (
            <div
              aria-hidden="true"
              className="hidden lg:block absolute inset-0 bg-gradient-to-br from-[#FFFAF7] via-[#F7EDF0] to-[#E6EDF7] pointer-events-none"
            />
          )}

          {/* Desktop Warm Cream-to-Transparent Contrast Scrim + Top Sky Veil (masks image seam cleanly at >=39%) */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute inset-0 pointer-events-none ltr:bg-gradient-to-r rtl:bg-gradient-to-l from-[#FFFAF7] from-[39%] via-[#FFFAF7]/85 via-[50%] to-transparent to-[73%]"
          />
          <div
            aria-hidden="true"
            className="hidden lg:block absolute inset-0 pointer-events-none bg-gradient-to-b from-[#FFFAF7]/90 from-0% via-[#FFFAF7]/25 via-[15%] to-transparent to-[30%]"
          />

          {/* Subtle Decorative Pink Ribbon Waves at Edges */}
          <svg
            viewBox="0 0 1440 680"
            className="hidden lg:block absolute inset-0 w-full h-full pointer-events-none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M-40 490 C 120 555, 240 615, 430 685"
              stroke="#ED4968"
              strokeOpacity="0.16"
              strokeWidth="26"
              fill="none"
            />
            <path
              d="M1260 -20 C 1390 140, 1425 300, 1345 480"
              stroke="#ED4968"
              strokeOpacity="0.14"
              strokeWidth="22"
              fill="none"
            />
          </svg>
        </div>

        {/* SECTION 1 — HEADER WITH DESKTOP MEGA MENU */}
        <Header
          lang={lang}
          shops={shops}
          categories={categories}
          brands={brands}
          products={products}
          filters={filters}
          selectedCity={selectedCity}
          user={user}
          cartCount={cartCount}
          onSelectCity={handleCitySelect}
          onOpenCatalog={onOpenCatalog}
          onSelectProduct={onSelectProduct}
          onOpenShopPage={onOpenShopPage}
          onNavigateTab={onNavigateTab}
          onOpenAuth={onOpenAuth}
          onOpenCart={onOpenCart}
          onToggleLang={onToggleLang}
        />

        {/* SECTION 2 — HERO */}
        <section className="max-w-[1440px] mx-auto relative lg:min-h-[560px] flex flex-col lg:flex-row lg:items-center">
          <div className="relative z-10 w-full max-w-[610px] px-4 sm:px-8 lg:px-14 pt-5 pb-7 sm:pt-7 sm:pb-9 lg:pt-10 lg:pb-24">
            <h1 className="font-manrope font-extrabold text-[#102B55] text-[34px] sm:text-[48px] lg:text-[56px] leading-[1.06] tracking-[-0.03em] text-balance">
              {isAr ? (
                <>
                  جميع محلات البصريات
                  <br />
                  وموزعي الجملة في الأردن
                  <br />
                  <span className="text-[#ED4968]">في مكان واحد</span>
                </>
              ) : (
                <>
                  All Jordanian
                  <br />
                  Optics Shops &amp;
                  <br />
                  Wholesalers
                  <br />
                  <span className="text-[#ED4968]">in One Place</span>
                </>
              )}
            </h1>

            <h2 className="font-manrope font-bold text-[#102B55] text-[19px] sm:text-[22px] mt-4">
              {isAr ? 'ابحث. قارن. تواصل.' : 'Find. Compare. Connect.'}
            </h2>

            <p className="text-[14.5px] sm:text-[15px] text-[#2D3E58] leading-relaxed mt-2 max-w-[435px]">
              {isAr
                ? 'اكتشف أفضل محلات النظارات وموردي الجملة المعتمدين في مختلف محافظات الأردن بسهولة وموثوقية.'
                : 'Discover the best eyewear shops and wholesalers across Jordan — easily and reliably.'}
            </p>

            {/* Prominent White Search Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onOpenCatalog();
              }}
              className="mt-6 w-full max-w-[505px] min-h-[50px] sm:min-h-[54px] bg-white rounded-full p-1.5 ps-3.5 sm:ps-5 border border-[#EDE5E2] shadow-[0_12px_35px_rgba(16,43,85,0.10)] flex items-center gap-2 sm:gap-3 focus-within:ring-2 focus-within:ring-[#ED4968]/40 focus-within:border-[#ED4968]"
            >
              <Search className="w-4 h-4 text-[#102B55] shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
                placeholder={
                  isAr
                    ? 'ابحث عن محل، ماركة، أو نظارة...'
                    : 'Search shops, brands or products...'
                }
                aria-label="Search for shops, brands or products"
                className="min-w-0 flex-1 bg-transparent border-0 outline-none text-[12.5px] sm:text-[13.5px] text-[#102B55] placeholder:text-[#69778A]"
              />
              <button
                type="submit"
                className="min-h-[40px] rounded-full bg-[#ED4968] hover:bg-[#D93A58] text-white px-5 sm:px-7 py-2 sm:py-2.5 text-[13px] sm:text-[13.5px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#102B55]"
              >
                {isAr ? 'بحث' : 'Search'}
              </button>
            </form>
          </div>

          {/* Mobile/Tablet Hero Photographic Backdrop (stacked below copy for crisp readability) */}
          <div className="lg:hidden relative w-full h-[270px] sm:h-[340px] md:h-[380px] overflow-hidden">
            {!heroImgErr ? (
              <img
                src="/src/assets/images/optijordan_hero_amman_1796158619416.jpg"
                alt={
                  isAr
                    ? 'سيدة أردنية مبتسمة ترتدي نظارة طبية في أجواء عمّان المشمسة مع العلم الأردني'
                    : 'Smiling Jordanian woman wearing eyeglasses in Amman sunlight with the Jordan flag'
                }
                referrerPolicy="no-referrer"
                onError={() => setHeroImgErr(true)}
                className="w-full h-full object-cover object-right scale-[1.62] origin-[96%_24%]"
              />
            ) : (
              <div
                aria-hidden="true"
                className="w-full h-full bg-gradient-to-br from-[#F7EDF0] via-[#FFFAF7] to-[#E6EDF7]"
              />
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none bg-gradient-to-b from-[#FFFAF7] from-0% via-[#FFFAF7]/35 via-[22%] to-transparent to-[48%]"
            />
          </div>
        </section>
      </div>

      {/* SECTION 3 — FOUR BENEFIT CARDS */}
      <section
        aria-label="OptiJordan Benefits"
        className="w-full max-w-[1240px] mx-auto px-4 sm:px-6 -mt-8 lg:-mt-12 relative z-20"
      >
        <div className="bg-white rounded-[24px] shadow-[0_15px_45px_rgba(16,43,85,0.08)] border border-[#F0E9E7] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#EEE6E4]">
          <div className="py-6 px-5 flex flex-col items-center text-center">
            <svg viewBox="0 0 44 40" className="w-10 h-9 mb-3" fill="none" aria-hidden="true">
              <path
                d="M7 16V33H37V16"
                stroke="#102B55"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M5 14L9 7H35L39 14C39 16.5 36.8 18 34.5 18C32.2 18 30.5 16.2 30.5 14C30.5 16.2 28.5 18 26.2 18C24 18 22 16.2 22 14C22 16.2 20 18 17.8 18C15.5 18 13.5 16.2 13.5 14C13.5 16.2 11.8 18 9.5 18C7.2 18 5 16.5 5 14Z"
                stroke="#102B55"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <rect x="17" y="22" width="10" height="11" rx="1" stroke="#ED4968" strokeWidth="2" />
            </svg>
            <h3 className="font-manrope font-bold text-[15px] text-[#102B55]">
              All in One Platform
            </h3>
            <p className="text-[12.5px] text-[#69778A] mt-1 leading-snug max-w-[200px]">
              Every optics shop and wholesaler in Jordan
            </p>
          </div>

          <div className="py-6 px-5 flex flex-col items-center text-center">
            <svg viewBox="0 0 44 40" className="w-10 h-9 mb-3" fill="none" aria-hidden="true">
              <path d="M22 6V33" stroke="#102B55" strokeWidth="2" strokeLinecap="round" />
              <path d="M14 33H30" stroke="#102B55" strokeWidth="2" strokeLinecap="round" />
              <path d="M9 12H35" stroke="#102B55" strokeWidth="2" strokeLinecap="round" />
              <path
                d="M9 12L5 22H13L9 12Z"
                stroke="#102B55"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M35 12L31 22H39L35 12Z"
                stroke="#102B55"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <circle cx="22" cy="8" r="2.5" fill="#ED4968" />
            </svg>
            <h3 className="font-manrope font-bold text-[15px] text-[#102B55]">
              Trusted &amp; Verified
            </h3>
            <p className="text-[12.5px] text-[#69778A] mt-1 leading-snug max-w-[200px]">
              Reliable businesses, verified listings
            </p>
          </div>

          <div className="py-6 px-5 flex flex-col items-center text-center">
            <svg viewBox="0 0 48 40" className="w-11 h-9 mb-3" fill="none" aria-hidden="true">
              <path
                d="M6 19C6 15.5 8.5 13 12 13C15.5 13 18.5 15.5 18.5 19C18.5 22.5 16 25 12 25C8.5 25 6 22.5 6 19Z"
                stroke="#102B55"
                strokeWidth="2"
              />
              <path
                d="M27.5 19C27.5 15.5 30 13 33.5 13C37 13 39.5 15.5 39.5 19C39.5 22.5 37 25 33.5 25C30 25 27.5 22.5 27.5 19Z"
                stroke="#102B55"
                strokeWidth="2"
              />
              <path d="M18.5 18C20.5 16.5 25.5 16.5 27.5 18" stroke="#102B55" strokeWidth="2" />
              <path
                d="M32 10H42M42 10L39 7M42 10L39 13"
                stroke="#ED4968"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M29 29H21M21 29L24 26M21 29L24 32"
                stroke="#ED4968"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <h3 className="font-manrope font-bold text-[15px] text-[#102B55]">Compare Easily</h3>
            <p className="text-[12.5px] text-[#69778A] mt-1 leading-snug max-w-[200px]">
              Prices, brands and services at a glance
            </p>
          </div>

          <div className="py-6 px-5 flex flex-col items-center text-center">
            <svg viewBox="0 0 40 40" className="w-10 h-9 mb-3" fill="none" aria-hidden="true">
              <path
                d="M20 35C20 35 31 24.5 31 15.5C31 9.7 26.1 5 20 5C13.9 5 9 9.7 9 15.5C9 24.5 20 35 20 35Z"
                stroke="#102B55"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <circle cx="20" cy="15.5" r="4.5" stroke="#ED4968" strokeWidth="2" />
            </svg>
            <h3 className="font-manrope font-bold text-[15px] text-[#102B55]">Find Nearby</h3>
            <p className="text-[12.5px] text-[#69778A] mt-1 leading-snug max-w-[200px]">
              Locate shops &amp; wholesalers across Jordan
            </p>
          </div>
        </div>
      </section>

      {/* SECTION 4 — THREE AUDIENCE CARDS */}
      <section
        id="oj-audience"
        className="w-full max-w-[1240px] mx-auto px-4 sm:px-6 py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center"
      >
        <div className="lg:col-span-4 space-y-4">
          <h2 className="font-manrope font-extrabold text-[#102B55] text-[30px] sm:text-[34px] leading-[1.14] tracking-[-0.02em]">
            For Everyone, Anywhere in Jordan
          </h2>
          <p className="text-[14.5px] text-[#3E4C63] leading-[1.65]">
            Whether you&apos;re looking for a new pair of glasses, professional lenses, or
            wholesale options — OptiJordan connects you with the right place.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onOpenCatalog()}
              className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#ED4968] bg-white text-[#ED4968] hover:bg-[#FFF0F1] px-6 py-2.5 text-[13.5px] font-bold transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Explore More</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => onOpenCatalog()}
            className="group relative aspect-[3/4.1] rounded-[20px] overflow-hidden shadow-[0_10px_28px_rgba(16,43,85,0.08)] text-start cursor-pointer"
          >
            <img
              src="/src/assets/images/audience_shopper_frames_1796157290566.jpg"
              alt="Eyewear shopper wearing optical frames"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A1931]/90 via-[#0A1931]/30 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-5 text-white">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-full bg-white text-[#102B55] grid place-items-center shrink-0">
                  <UserRound className="w-4 h-4" />
                </span>
                <span className="font-manrope font-bold text-[16px]">Shoppers</span>
              </div>
              <p className="text-[12.5px] text-white/90 mt-2">Find the perfect eyewear</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('portal')}
            className="group relative aspect-[3/4.1] rounded-[20px] overflow-hidden shadow-[0_10px_28px_rgba(16,43,85,0.08)] text-start cursor-pointer"
          >
            <img
              src="/src/assets/images/audience_optician_clinic_1796157291348.jpg"
              alt="Optician inspecting optical frames in a clinic"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A1931]/90 via-[#0A1931]/30 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-5 text-white">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-full bg-white text-[#102B55] grid place-items-center shrink-0">
                  <Store className="w-4 h-4" />
                </span>
                <span className="font-manrope font-bold text-[16px]">Opticians &amp; Shops</span>
              </div>
              <p className="text-[12.5px] text-white/90 mt-2">Grow your business</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('b2b')}
            className="group relative aspect-[3/4.1] rounded-[20px] overflow-hidden shadow-[0_10px_28px_rgba(16,43,85,0.08)] text-start cursor-pointer"
          >
            <img
              src="/src/assets/images/audience_wholesaler_logistics_1796157291495.jpg"
              alt="Optical wholesaler reviewing stock on a tablet"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A1931]/90 via-[#0A1931]/30 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-5 text-white">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-full bg-white text-[#102B55] grid place-items-center shrink-0">
                  <Package className="w-4 h-4" />
                </span>
                <span className="font-manrope font-bold text-[16px]">Wholesalers</span>
              </div>
              <p className="text-[12.5px] text-white/90 mt-2">Reach more customers</p>
            </div>
          </button>
        </div>
      </section>

      {/* SECTION 5 — JORDAN MAP */}
      <section className="w-full max-w-[1240px] mx-auto px-4 sm:px-6 pb-8">
        <div className="relative rounded-[24px] overflow-hidden bg-gradient-to-r from-[#F9EAEB] via-[#FBF3F4] to-[#F7EFF1] border border-[#EDE2E4] min-h-[340px] grid grid-cols-1 lg:grid-cols-12 items-center">
          {/* Bottom-left subtle Jordanian architectural ruins with seamless edge fade */}
          <div className="hidden sm:block absolute bottom-0 left-0 w-[38%] h-[82%] pointer-events-none">
            <img
              src="/src/assets/images/optijordan_jordan_ruins_1796158620639.jpg"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-bottom opacity-60"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to right, rgba(249,234,235,0.05) 35%, #F9EAEB 96%), linear-gradient(to bottom, #F9EAEB 0%, rgba(249,234,235,0.15) 45%, rgba(249,234,235,0) 100%)',
              }}
            />
          </div>

          {/* Left: Stylized 3D Map of Jordan + Pink & Navy Pins + Amman Badge */}
          <div className="lg:col-span-5 relative z-10 flex items-center justify-center p-4 sm:p-6 min-h-[260px] sm:min-h-[310px]">
            <div className="relative w-[240px] h-[230px] sm:w-[290px] sm:h-[280px]">
              <svg
                viewBox="0 0 320 310"
                className="w-full h-full"
                role="img"
                aria-label="Map of Jordan optics locations"
              >
                <path
                  d="M126 30 L172 34 L208 42 L286 22 L292 48 L224 114 L236 164 L182 184 L196 220 L152 246 L112 248 L88 286 L62 280 L76 232 L102 188 L112 130 L118 76 Z"
                  fill="#D6DCE8"
                  transform="translate(5, 8)"
                />
                <path
                  d="M126 30 L172 34 L208 42 L286 22 L292 48 L224 114 L236 164 L182 184 L196 220 L152 246 L112 248 L88 286 L62 280 L76 232 L102 188 L112 130 L118 76 Z"
                  fill="#EFF3F8"
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <path
                  d="M18 82 Q 160 120 302 84"
                  fill="none"
                  stroke="#94A3B8"
                  strokeOpacity="0.45"
                  strokeWidth="1.2"
                  strokeDasharray="4 4"
                />

                {MAP_PINS.map((pin) => {
                  const fill = pin.tone === 'pink' ? '#ED4968' : '#102B55';
                  return (
                    <g
                      key={pin.id}
                      transform={`translate(${pin.x}, ${pin.y})`}
                      onClick={() => handleCitySelect(pin.city)}
                      className="cursor-pointer"
                    >
                      <path
                        d="M0 -18 C-5.5 -18 -10 -13.5 -10 -8 C-10 -2 0 6 0 6 C0 6 10 -2 10 -8 C10 -13.5 5.5 -18 0 -18 Z"
                        fill={fill}
                        stroke="#FFFFFF"
                        strokeWidth="1.2"
                      />
                      <circle cx="0" cy="-8.5" r="3.2" fill="#FFFFFF" />
                    </g>
                  );
                })}
              </svg>

              <button
                type="button"
                onClick={() => onNavigateTab('opticians')}
                className="absolute left-[44%] top-[32%] bg-white rounded-full pl-1.5 pr-3.5 py-1.5 shadow-[0_8px_22px_rgba(16,43,85,0.14)] border border-[#EEE6E4] flex items-center gap-2 hover:border-[#ED4968] transition-colors cursor-pointer"
              >
                <img
                  src="/src/assets/images/optijordan_hero_amman_1796158619416.jpg"
                  alt="Amman"
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 sm:w-7 sm:h-7 rounded-full object-cover border border-[#EEE6E4]"
                />
                <span className="text-start leading-tight">
                  <strong className="block font-manrope font-bold text-[11px] sm:text-[12px] text-[#102B55]">
                    {selectedCity}
                  </strong>
                  <span className="block text-[9px] text-[#69778A]">
                    {selectedCityShopCount} verified shops
                  </span>
                </span>
              </button>
            </div>
          </div>

          {/* Center / Right Copy */}
          <div className="lg:col-span-4 relative z-10 px-6 py-6 sm:py-8 lg:px-4">
            <h2 className="font-manrope font-extrabold text-[#102B55] text-[28px] sm:text-[32px] leading-[1.15] tracking-[-0.02em]">
              A Complete Map of Optics in Jordan
            </h2>
            <p className="text-[14px] text-[#3E4C63] leading-relaxed mt-3 max-w-[320px]">
              Find the nearest shop or wholesaler with just a click.
            </p>
            <div className="mt-5">
              <button
                type="button"
                onClick={() => onNavigateTab('opticians')}
                className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#ED4968] bg-white text-[#ED4968] hover:bg-[#FFF0F1] px-6 py-2.5 text-[13px] font-bold transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>View Interactive Map</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Far Right: Eyeglasses Product Photograph on Pedestal */}
          <div className="lg:col-span-3 h-full min-h-[280px] relative hidden lg:block overflow-hidden">
            <img
              src="/src/assets/images/optijordan_map_eyewear_1796158620229.jpg"
              alt="Tortoiseshell and gold optical eyeglasses on a stone pedestal"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
            <div
              className="absolute inset-y-0 left-0 w-28 pointer-events-none"
              style={{
                background: 'linear-gradient(to right, #F7EFF1 0%, rgba(247,239,241,0) 100%)',
              }}
            />
          </div>
        </div>
      </section>

      {/* SECTION 6 — BRANDS STRIP */}
      <section id="oj-brands" className="w-full max-w-[1240px] mx-auto px-4 sm:px-6 pb-8">
        <div className="bg-white border border-[#E8DFDC] rounded-[20px] shadow-[0_8px_24px_rgba(16,43,85,0.04)] px-6 sm:px-10 py-6 flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="lg:border-e lg:border-[#DFD5D3] lg:pe-8 shrink-0 text-center lg:text-start">
            <p className="font-manrope font-extrabold text-[14px] text-[#102B55] leading-snug">
              Top Brands
            </p>
            <p className="font-manrope font-bold text-[14px] text-[#102B55] leading-snug">
              All in One Place
            </p>
          </div>

          <div className="flex-1 w-full flex flex-wrap items-center justify-around gap-x-6 gap-y-4">
            <button
              type="button"
              onClick={() => handleBrandClick('Ray-Ban')}
              className="font-manrope italic font-extrabold text-[22px] tracking-tight text-[#DC2626] hover:opacity-80 transition-opacity cursor-pointer"
            >
              Ray-Ban
            </button>
            <button
              type="button"
              onClick={() => handleBrandClick('Prada')}
              className="font-serif font-bold text-[20px] tracking-[0.22em] text-[#111827] hover:opacity-75 transition-opacity cursor-pointer"
            >
              PRADA
            </button>
            <button
              type="button"
              onClick={() => handleBrandClick('Oakley')}
              className="inline-flex flex-col items-center leading-none text-[#111827] hover:opacity-75 transition-opacity cursor-pointer"
            >
              <span className="w-11 h-4 rounded-full border-[3.5px] border-[#111827] mb-1" />
              <span className="font-manrope font-extrabold text-[12px] tracking-[0.22em]">
                OAKLEY
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleBrandClick('Zeiss')}
              className="w-11 h-11 bg-[#1D4ED8] text-white font-manrope font-extrabold text-[12px] tracking-tight grid place-items-center rounded-b-xl hover:opacity-90 transition-opacity cursor-pointer"
            >
              ZEISS
            </button>
            <button
              type="button"
              onClick={() => handleBrandClick('Transitions')}
              className="font-manrope font-semibold text-[19px] tracking-tight text-[#0369A1] hover:opacity-80 transition-opacity cursor-pointer"
            >
              Transitions<sup className="text-[10px]">®</sup>
            </button>
            <button
              type="button"
              onClick={() => handleBrandClick('Acuvue')}
              className="font-manrope font-bold text-[18px] tracking-[0.14em] text-[#102B55] hover:opacity-80 transition-opacity cursor-pointer"
            >
              ACUVUE<sup className="text-[10px]">®</sup>
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 7 — FINAL CALL TO ACTION */}
      <section className="w-full max-w-[1240px] mx-auto px-4 sm:px-6 pb-10">
        <div className="relative rounded-[24px] overflow-hidden bg-gradient-to-r from-[#102B55] via-[#133567] to-[#183C70] text-white px-7 sm:px-12 py-8 sm:py-9 flex flex-col md:flex-row items-center justify-between gap-6">
          <img
            src="/src/assets/images/optijordan_amman_skyline_1796158620743.jpg"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-25 grayscale pointer-events-none"
          />

          <svg
            viewBox="0 0 1200 180"
            className="absolute inset-0 w-full h-full pointer-events-none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M-10 110 C 40 165, 110 180, 175 185"
              stroke="#ED4968"
              strokeOpacity="0.45"
              strokeWidth="14"
              fill="none"
            />
            <path
              d="M1040 185 C 1110 170, 1175 135, 1215 80"
              stroke="#ED4968"
              strokeOpacity="0.45"
              strokeWidth="16"
              fill="none"
            />
          </svg>

          <div className="relative z-10 flex flex-col sm:flex-row items-center gap-6 text-center sm:text-start">
            <svg
              viewBox="0 0 88 34"
              className="w-16 h-7 text-white shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <path d="M5 12C5 7.5 8.5 5 15 5H29C34.5 5 38 8 38 13C38 22 33 28 22 28C11 28 5 22 5 12Z" />
              <path d="M50 13C50 8 53.5 5 59 5H73C79.5 5 83 7.5 83 12C83 22 77 28 66 28C55 28 50 22 50 13Z" />
              <path d="M38 12C41.5 9.5 46.5 9.5 50 12" />
            </svg>

            <span className="hidden sm:block w-px h-11 bg-white/30" aria-hidden="true" />

            <div>
              <h2 className="font-manrope font-extrabold text-[24px] sm:text-[28px] leading-tight">
                See Better. Live Brighter.
              </h2>
              <p className="text-[13.5px] text-white/85 mt-1">
                With OptiJordan, your trusted guide to the world of eyewear in Jordan.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenCatalog()}
            className="relative z-10 rounded-full bg-[#ED4968] hover:bg-[#D93A58] text-white px-7 py-3 text-[13.5px] font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Get Started</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* SECTION 8 — FOOTER */}
      <footer className="mt-auto w-full bg-[#FFFAF7] border-t border-[#EAE0DD]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <OptiJordanLogo compact />

          <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px] font-medium text-[#102B55]">
            <button
              type="button"
              onClick={() => onOpenCatalog()}
              className="hover:text-[#ED4968] transition-colors cursor-pointer"
            >
              Shops
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('b2b')}
              className="hover:text-[#ED4968] transition-colors cursor-pointer"
            >
              Wholesalers
            </button>
            <a href="#oj-brands" className="hover:text-[#ED4968] transition-colors">
              Brands
            </a>
            <a href="#oj-audience" className="hover:text-[#ED4968] transition-colors">
              About
            </a>
            <button
              type="button"
              onClick={() => setLegalModal('contact')}
              className="hover:text-[#ED4968] transition-colors cursor-pointer"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="hover:text-[#ED4968] transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="hover:text-[#ED4968] transition-colors cursor-pointer"
            >
              Terms and Conditions
            </button>
          </nav>

          <p className="text-[12px] text-[#69778A]">
            © {new Date().getFullYear()} OptiJordan. All rights reserved.
          </p>
        </div>
      </footer>

      {/* Lightweight Legal / Contact Modal for Footer Links */}
      {legalModal && (
        <div className="fixed inset-0 z-50 bg-[#102B55]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#EEE6E4] rounded-[20px] max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-manrope font-bold text-lg text-[#102B55]">
                {legalModal === 'privacy'
                  ? 'Privacy Policy'
                  : legalModal === 'terms'
                    ? 'Terms and Conditions'
                    : 'Contact OptiJordan'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="p-1.5 rounded-full hover:bg-[#FFF0F1] text-[#102B55] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-[#3E4C63] leading-relaxed">
              {legalModal === 'privacy'
                ? 'OptiJordan protects customer prescription details (OD/OS sphere, cylinder, axis, PD) and shares order data strictly with the verified optical shop fulfilling your order.'
                : legalModal === 'terms'
                  ? 'All optical shops handle frame fulfillment, delivery, CliQ / Cash on Delivery settlement, and prescription verification independently across Jordan.'
                  : 'Reach the OptiJordan team at care@optijordan.jo or visit verified partner opticians in Amman, Irbid, and Aqaba.'}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="rounded-full bg-[#102B55] text-white px-5 py-2 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
