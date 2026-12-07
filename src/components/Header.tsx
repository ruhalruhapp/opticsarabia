import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Globe, MapPin, Menu, ShoppingBag, UserRound, X } from 'lucide-react';
import { JORDAN_CITIES } from '../data/seedData.ts';
import {
  Brand,
  Category,
  FacetFilters,
  Language,
  Product,
  Shop,
  UserProfile,
} from '../types/optics.ts';
import { DesktopMegaMenu, MegaMenuSection } from './DesktopMegaMenu.tsx';
import { ActiveTab } from './Navbar.tsx';

interface HeaderProps {
  lang: Language;
  shops: Shop[];
  categories: Category[];
  brands: Brand[];
  products: Product[];
  filters: FacetFilters;
  selectedCity: string;
  user: UserProfile | null;
  cartCount: number;
  onSelectCity: (city: string) => void;
  onOpenCatalog: (override?: Partial<FacetFilters>) => void;
  onSelectProduct: (product: Product) => void;
  onOpenShopPage: (shopId: string) => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenAuth: () => void;
  onOpenCart: () => void;
  onToggleLang?: () => void;
}

export function OptiJordanLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 shrink-0">
      <svg
        viewBox="0 0 64 38"
        className={compact ? 'w-10 h-6' : 'w-12 h-7'}
        fill="none"
        aria-hidden="true"
      >
        <path d="M4 17C14 4 36 2 58 14C44 9 23 11 4 17Z" fill="#ED4968" />
        <path d="M8 21C19 31 44 31 59 19C46 27 22 27 8 21Z" fill="#102B55" />
        <circle cx="33" cy="19" r="7.5" fill="#102B55" />
        <circle cx="35.2" cy="16.8" r="2.1" fill="#FFFFFF" />
      </svg>
      <span className="leading-none text-start">
        <span
          className={`font-manrope font-extrabold tracking-tight block ${
            compact ? 'text-[19px]' : 'text-[23px]'
          }`}
        >
          <span className="text-[#102B55]">Opti</span>
          <span className="text-[#ED4968]">Jordan</span>
        </span>
        <span className="block font-dmsans text-[11px] font-medium text-[#102B55] mt-0.5 tracking-tight">
          See More. Find More.
        </span>
      </span>
    </span>
  );
}

export function Header({
  lang,
  shops,
  categories,
  brands,
  products,
  selectedCity,
  user,
  cartCount,
  onSelectCity,
  onOpenCatalog,
  onSelectProduct,
  onOpenShopPage,
  onNavigateTab,
  onOpenAuth,
  onOpenCart,
  onToggleLang,
}: HeaderProps) {
  const isAr = lang === 'ar';

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeMegaMenu, setActiveMegaMenu] = useState<MegaMenuSection | null>(null);

  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const lastHoverOpenRef = useRef<{ menu: MegaMenuSection | null; timestamp: number }>({
    menu: null,
    timestamp: 0,
  });
  const headerRef = useRef<HTMLElement | null>(null);

  const clearTimers = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveMegaMenu(null);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setActiveMegaMenu(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      clearTimers();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, []);

  const scheduleOpen = (menu: MegaMenuSection) => {
    clearTimers();
    if (activeMegaMenu === menu) return;
    const delay = activeMegaMenu ? 45 : 100;
    openTimerRef.current = window.setTimeout(() => {
      setActiveMegaMenu(menu);
      lastHoverOpenRef.current = { menu, timestamp: Date.now() };
      openTimerRef.current = null;
    }, delay);
  };

  const scheduleClose = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setActiveMegaMenu(null);
      closeTimerRef.current = null;
    }, 180);
  };

  const handleMenuMouseEnter = () => {
    clearTimers();
  };

  const handleTriggerClick = (menu: MegaMenuSection) => {
    clearTimers();
    const recentlyHoveredOpen =
      lastHoverOpenRef.current.menu === menu &&
      Date.now() - lastHoverOpenRef.current.timestamp < 550;

    if (activeMegaMenu === menu) {
      if (recentlyHoveredOpen) {
        // Guard: hovering a trigger and immediately clicking it keeps the mega menu open
        return;
      }
      setActiveMegaMenu(null);
      return;
    }
    setActiveMegaMenu(menu);
  };

  const triggers: { id: MegaMenuSection; labelEn: string; labelAr: string }[] = [
    { id: 'eyewear', labelEn: 'Eyewear', labelAr: 'النظارات' },
    { id: 'brands', labelEn: 'Brands', labelAr: 'الماركات' },
    { id: 'shops', labelEn: 'Shops', labelAr: 'المحلات' },
  ];

  return (
    <header ref={headerRef} className="w-full relative z-30">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-14 h-[76px] sm:h-[84px] flex items-center justify-between gap-6">
        <button
          type="button"
          onClick={() => {
            setActiveMegaMenu(null);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="text-start cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#102B55] rounded-lg"
          aria-label="OptiJordan Home"
        >
          <OptiJordanLogo />
        </button>

        {/* Desktop (md+) Navigation Triggers with Hover-Intent Mega Menu */}
        <nav
          className="hidden md:flex items-center gap-6 lg:gap-7 text-[14px] font-medium text-[#102B55]"
          onMouseLeave={scheduleClose}
        >
          {triggers.map((item) => {
            const isActive = activeMegaMenu === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-mega-trigger={item.id}
                aria-expanded={isActive}
                onMouseEnter={() => scheduleOpen(item.id)}
                onClick={() => handleTriggerClick(item.id)}
                className={`inline-flex items-center gap-1 py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#ED4968] border-[#ED4968]'
                    : 'text-[#102B55] border-transparent hover:text-[#ED4968]'
                }`}
              >
                <span>{isAr ? item.labelAr : item.labelEn}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${isActive ? 'rotate-180' : ''}`}
                />
              </button>
            );
          })}

          <button
            type="button"
            onMouseEnter={scheduleClose}
            onClick={() => {
              setActiveMegaMenu(null);
              onNavigateTab('b2b');
            }}
            className="hover:text-[#ED4968] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-2"
          >
            {isAr ? 'تجار الجملة' : 'Wholesalers'}
          </button>

          <button
            type="button"
            onMouseEnter={scheduleClose}
            onClick={() => {
              setActiveMegaMenu(null);
              onNavigateTab('orders');
            }}
            className="hover:text-[#ED4968] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-2"
          >
            {isAr ? 'طلباتي' : 'My Orders'}
          </button>
        </nav>

        {/* Desktop Utility & Auth Actions */}
        <div className="hidden md:flex items-center gap-2.5 lg:gap-3 shrink-0">
          {onToggleLang && (
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-1 rounded-full bg-white/95 border border-[#E5DDD9] px-3 py-2 text-[12px] font-semibold text-[#102B55] hover:border-[#ED4968] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Toggle Language"
            >
              <Globe className="w-3.5 h-3.5 text-[#102B55]" />
              <span>{lang === 'en' ? 'عربي' : 'EN'}</span>
            </button>
          )}

          <div className="relative hidden lg:inline-flex items-center rounded-full bg-white/95 border border-[#E5DDD9] px-3.5 py-2 text-[13px] font-medium text-[#102B55]">
            <MapPin className="w-3.5 h-3.5 text-[#102B55] me-1.5 shrink-0" />
            <select
              aria-label="Jordan Location"
              value={selectedCity}
              onChange={(e) => onSelectCity(e.target.value)}
              className="appearance-none bg-transparent pe-5 text-[13px] font-medium text-[#102B55] focus:outline-none cursor-pointer"
            >
              {JORDAN_CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
              <option value="All Jordan">All Jordan</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#102B55] pointer-events-none -ms-4" />
          </div>

          {cartCount > 0 && (
            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#ED4968] bg-white text-[#ED4968] px-3.5 py-2 text-[12px] font-bold whitespace-nowrap shrink-0 hover:bg-[#FFF0F1] transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{isAr ? `السلة (${cartCount})` : `Bag (${cartCount})`}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAuth}
            className="rounded-full bg-[#102B55] hover:bg-[#183C70] text-white px-4 lg:px-5 py-2.5 text-[13px] font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserRound className="w-4 h-4" />
            <span>
              {user ? user.fullName.split(' ')[0] : isAr ? 'دخول / تسجيل' : 'Login / Sign Up'}
            </span>
          </button>
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="md:hidden p-2 rounded-lg text-[#102B55] hover:bg-[#FFF0F1] cursor-pointer"
          aria-label="Toggle Menu"
        >
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-y border-[#EEE6E4] px-4 py-4 space-y-3 shadow-md">
          <div className="grid grid-cols-2 gap-2 text-sm font-medium">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenCatalog();
              }}
              className="p-2.5 rounded-xl bg-[#FFFAF7] text-start text-[#102B55]"
            >
              {isAr ? 'النظارات' : 'Eyewear'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigateTab('opticians');
              }}
              className="p-2.5 rounded-xl bg-[#FFFAF7] text-start text-[#102B55]"
            >
              {isAr ? 'المحلات' : 'Shops'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigateTab('b2b');
              }}
              className="p-2.5 rounded-xl bg-[#FFFAF7] text-start text-[#102B55]"
            >
              {isAr ? 'تجار الجملة' : 'Wholesalers'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigateTab('orders');
              }}
              className="p-2.5 rounded-xl bg-[#FFFAF7] text-start text-[#102B55]"
            >
              {isAr ? 'طلباتي' : 'My Orders'}
            </button>
          </div>
          <div className="flex items-center gap-2 pt-2 border-t border-[#EEE6E4]">
            <select
              aria-label="Jordan Location Mobile"
              value={selectedCity}
              onChange={(e) => onSelectCity(e.target.value)}
              className="flex-1 rounded-full bg-[#F1ECEB] border border-[#E5DDD9] px-3.5 py-2 text-xs font-medium text-[#102B55]"
            >
              {JORDAN_CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
              <option value="All Jordan">All Jordan</option>
            </select>
            {onToggleLang && (
              <button
                type="button"
                onClick={onToggleLang}
                className="rounded-full border border-[#E5DDD9] bg-white text-[#102B55] px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                {lang === 'en' ? 'عربي' : 'EN'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuth();
              }}
              className="rounded-full bg-[#102B55] text-white px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <UserRound className="w-3.5 h-3.5" />
              <span>
                {user ? user.fullName.split(' ')[0] : isAr ? 'دخول / تسجيل' : 'Login / Sign Up'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Desktop Mega Menu Panel */}
      <DesktopMegaMenu
        activeMenu={activeMegaMenu}
        lang={lang}
        shops={shops}
        categories={categories}
        brands={brands}
        products={products}
        onClose={() => setActiveMegaMenu(null)}
        onMouseEnterMenu={handleMenuMouseEnter}
        onMouseLeaveMenu={scheduleClose}
        onOpenCatalog={onOpenCatalog}
        onSelectProduct={onSelectProduct}
        onOpenShopPage={onOpenShopPage}
      />
    </header>
  );
}
