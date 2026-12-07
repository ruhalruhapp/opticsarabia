import { ShoppingBag } from 'lucide-react';
import { t } from '../data/i18n.ts';
import { Language } from '../types/optics.ts';

export type ActiveTab = 'landing' | 'catalog' | 'opticians' | 'b2b' | 'portal' | 'orders';

interface NavbarProps {
  lang: Language;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  cartCount: number;
  onOpenCart: () => void;
}

export function Navbar({
  lang,
  activeTab,
  onSelectTab,
  cartCount,
  onOpenCart,
}: NavbarProps) {
  const dict = t(lang);

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'catalog', label: dict.navCatalog },
    { id: 'opticians', label: dict.navOpticians },
    { id: 'b2b', label: dict.navB2B },
    { id: 'portal', label: dict.navPortal },
    { id: 'orders', label: dict.navOrders },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-zinc-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('landing')}
          className="font-display text-2xl font-semibold tracking-tight text-[#0B4A6F] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A6F] rounded"
        >
          OptiJordan
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#0B4A6F] border-[#FF6845]'
                    : 'text-zinc-700 border-transparent hover:text-[#0B4A6F] hover:border-[#0B4A6F]/40'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <button
          type="button"
          onClick={onOpenCart}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FF6845] text-[#111315] text-sm font-semibold whitespace-nowrap shrink-0 hover:bg-[#F25430] transition-colors cursor-pointer"
        >
          <ShoppingBag className="w-4 h-4" />
          <span>{dict.bag}</span>
          <span className="font-mono text-xs tabular-nums">({cartCount})</span>
        </button>
      </div>
    </header>
  );
}
