import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { Globe, KeyRound, LogIn, LogOut, Shield } from 'lucide-react';
import { AccessCredentialsModal } from './components/AccessCredentialsModal.tsx';
import { B2BWholesaleView } from './components/B2BWholesaleView.tsx';
import { CartDrawer, getCartItemKey } from './components/CartDrawer.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { MarketplaceView } from './components/MarketplaceView.tsx';
import { MyOrdersView } from './components/MyOrdersView.tsx';
import { ActiveTab, Navbar } from './components/Navbar.tsx';
import { ProductDetailModal } from './components/ProductDetailModal.tsx';
import { ShopDirectoryView } from './components/ShopDirectoryView.tsx';
import { ShopPortalView } from './components/ShopPortalView.tsx';
import {
  DEMO_B2B_ORDERS,
  DEMO_DISPUTES,
  DEMO_LEDGER,
  DEMO_ORDER_ITEMS,
  DEMO_ORDERS,
  SampleCredential,
} from './data/demoCredentials.ts';
import { t } from './data/i18n.ts';
import {
  INITIAL_ATTRIBUTE_GROUPS,
  INITIAL_ATTRIBUTES,
  INITIAL_BRANDS,
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
  INITIAL_SHOPS,
  INITIAL_WHOLESALE_PRODUCTS,
} from './data/seedData.ts';
import { ADMIN_EMAIL, auth, googleAuthProvider } from './lib/firebase.ts';
import {
  fetchAllOrdersForAdmin,
  fetchAllReviewsForAdmin,
  fetchAllShopsForAdmin,
  fetchB2BOrders,
  fetchCommissionLedger,
  fetchCustomerOrders,
  fetchDisputes,
  fetchMarketplaceCatalog,
  fetchOwnerShops,
  fetchShopOrders,
  fetchShopProducts,
  fetchWholesaleCatalog,
  seedDatabaseToFirestore,
  submitProductReview,
  syncUserProfile,
} from './services/firestoreService.ts';
import {
  AttributeGroup,
  B2BOrder,
  Brand,
  CartItem,
  Category,
  CommissionLedger,
  Dispute,
  EyePowerSelection,
  FacetFilters,
  Language,
  OpticsAttribute,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductVariant,
  Review,
  Shop,
  UserProfile,
  WholesaleProduct,
} from './types/optics.ts';
import { getProductEyePowerMode, isEyePowerApplicable } from './utils/eyePower.ts';

const INITIAL_FILTERS: FacetFilters = {
  search: '',
  city: '',
  shopId: '',
  categoryId: '',
  brandId: '',
  gender: '',
  frameMaterial: '',
  frameShape: '',
  rimType: '',
  lensType: '',
  eyePowerFilter: '',
  lensCoatings: [],
  polarizedOnly: false,
  maxPrice: 350,
  minRating: 0,
};

function OpticsArabiaApp() {
  const [lang, setLang] = useState<Language>('en');
  const [activeTab, setActiveTab] = useState<ActiveTab>('catalog');
  const [selectedShopId, setSelectedShopId] = useState<string>(INITIAL_SHOPS[0].id);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [credentialsOpen, setCredentialsOpen] = useState(false);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [demoCred, setDemoCred] = useState<SampleCredential | null>(null);

  // Public Marketplace Data
  const [shops, setShops] = useState<Shop[]>(INITIAL_SHOPS);
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [brands, setBrands] = useState<Brand[]>(INITIAL_BRANDS);
  const [attributeGroups, setAttributeGroups] = useState<AttributeGroup[]>(INITIAL_ATTRIBUTE_GROUPS);
  const [attributes, setAttributes] = useState<OpticsAttribute[]>(INITIAL_ATTRIBUTES);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [reviews, setReviews] = useState<Review[]>(INITIAL_REVIEWS);

  // Live Tenant / Auth-scoped Data
  const [ownerShops, setOwnerShops] = useState<Shop[]>([]);
  const [allShopsAdmin, setAllShopsAdmin] = useState<Shop[]>(INITIAL_SHOPS);
  const [portalProducts, setPortalProducts] = useState<Product[]>([]);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [portalOrders, setPortalOrders] = useState<Order[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<CommissionLedger[]>([]);
  const [wholesaleProducts, setWholesaleProducts] = useState<WholesaleProduct[]>(
    INITIAL_WHOLESALE_PRODUCTS
  );
  const [b2bOrders, setB2BOrders] = useState<B2BOrder[]>([]);
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [adminReviews, setAdminReviews] = useState<Review[]>(INITIAL_REVIEWS);

  // Interactive Review Session Datasets (for testing all 4 role dashboards cleanly)
  const [demoShops, setDemoShops] = useState<Shop[]>(INITIAL_SHOPS);
  const [demoProducts, setDemoProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [demoOrders, setDemoOrders] = useState<Order[]>(DEMO_ORDERS);
  const [demoOrderItems, setDemoOrderItems] = useState<Record<string, OrderItem[]>>(DEMO_ORDER_ITEMS);
  const [demoLedger, setDemoLedger] = useState<CommissionLedger[]>(DEMO_LEDGER);
  const [demoB2BOrders, setDemoB2BOrders] = useState<B2BOrder[]>(DEMO_B2B_ORDERS);
  const [demoDisputes, setDemoDisputes] = useState<Dispute[]>(DEMO_DISPUTES);
  const [demoReviews, setDemoReviews] = useState<Review[]>(INITIAL_REVIEWS);

  const [filters, setFilters] = useState<FacetFilters>(INITIAL_FILTERS);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const signInInFlightRef = useRef(false);
  const langRef = useRef<Language>(lang);
  const noticeTimerRef = useRef<number | null>(null);

  const demoUserProfile: UserProfile | null = demoCred
    ? {
        uid: demoCred.uid,
        email: demoCred.email,
        fullName: demoCred.fullName,
        role: demoCred.role,
        preferredLanguage: lang,
        isActive: true,
      }
    : null;

  const effectiveUser = demoUserProfile ?? user;
  const isAdmin = demoCred
    ? demoCred.role === 'admin'
    : Boolean(user && user.email === ADMIN_EMAIL);
  const effectiveUserRole: UserProfile['role'] | undefined = demoCred
    ? demoCred.role
    : isAdmin
      ? 'admin'
      : ownerShops.length > 0
        ? 'shop_owner'
        : user?.role;
  const dict = t(lang);

  const showNotice = useCallback((message: string, durationMs = 3200) => {
    setStatusNotice(message);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setStatusNotice(null);
      noticeTimerRef.current = null;
    }, durationMs);
  }, []);

  useEffect(() => {
    langRef.current = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  const loadCatalog = useCallback(async () => {
    const data = await fetchMarketplaceCatalog();
    setShops(data.shops);
    setCategories(data.categories);
    setBrands(data.brands);
    setAttributeGroups(data.attributeGroups);
    setAttributes(data.attributes);
    setProducts(data.products);
    setReviews(data.reviews);
    return data;
  }, []);

  const loadUserScopedData = useCallback(async (profile: UserProfile) => {
    const adminMode = profile.email === ADMIN_EMAIL;
    const myShops = await fetchOwnerShops(profile.uid);
    setOwnerShops(myShops);

    const custOrders = await fetchCustomerOrders(profile.uid);
    setCustomerOrders(custOrders);

    if (adminMode) {
      const [allS, allO, led, ws, b2b, dsp, revs] = await Promise.all([
        fetchAllShopsForAdmin(),
        fetchAllOrdersForAdmin(),
        fetchCommissionLedger(null, true),
        fetchWholesaleCatalog(),
        fetchB2BOrders(null, true),
        fetchDisputes(profile.uid, 'admin'),
        fetchAllReviewsForAdmin(),
      ]);
      setAllShopsAdmin(allS);
      setPortalOrders(allO);
      setLedgerEntries(led);
      setWholesaleProducts(ws);
      setB2BOrders(b2b);
      setDisputes(dsp);
      setAdminReviews(revs);
    } else if (myShops.length > 0) {
      const [shopProds, shopOrds, led, ws, b2b, dsp] = await Promise.all([
        fetchShopProducts(profile.uid),
        fetchShopOrders(profile.uid),
        fetchCommissionLedger(profile.uid, false),
        fetchWholesaleCatalog(),
        fetchB2BOrders(profile.uid, false),
        fetchDisputes(profile.uid, 'shop_owner'),
      ]);
      setPortalProducts(shopProds);
      setPortalOrders(shopOrds);
      setLedgerEntries(led);
      setWholesaleProducts(ws);
      setB2BOrders(b2b);
      setDisputes(dsp);
    } else {
      const dsp = await fetchDisputes(profile.uid, 'customer');
      setDisputes(dsp);
    }
  }, []);

  useEffect(() => {
    loadCatalog().catch((err) => {
      console.error(err);
    });
  }, [loadCatalog]);

  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      try {
        if (fbUser && fbUser.email) {
          const profile = await syncUserProfile(
            fbUser.uid,
            fbUser.email,
            fbUser.displayName || fbUser.email.split('@')[0],
            langRef.current
          );
          if (!active) return;
          setUser(profile);

          // If admin signs in and Firestore has not been seeded yet, seed starter catalog automatically
          const cat = await loadCatalog();
          if (!active) return;
          if (fbUser.email === ADMIN_EMAIL && !cat.fromFirestore) {
            await seedDatabaseToFirestore();
            await loadCatalog();
          }
          if (!active) return;
          await loadUserScopedData(profile);
        } else {
          if (!active) return;
          setUser(null);
          setOwnerShops([]);
          setCustomerOrders([]);
          setPortalOrders([]);
          setLedgerEntries([]);
          setB2BOrders([]);
        }
      } catch (err) {
        console.error('Auth state synchronization error:', err);
      } finally {
        if (active) {
          setAuthReady(true);
        }
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, [loadCatalog, loadUserScopedData]);

  const handleSignIn = async () => {
    if (signInInFlightRef.current) return;
    signInInFlightRef.current = true;
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
      setDemoCred(null);
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === 'auth/cancelled-popup-request' || code === 'auth/popup-closed-by-user') {
        showNotice(
          langRef.current === 'ar'
            ? 'تم إلغاء نافذة تسجيل الدخول.'
            : 'Google sign-in window was closed.'
        );
      } else if (code === 'auth/popup-blocked') {
        showNotice(
          langRef.current === 'ar'
            ? 'يرجى السماح بالنوافذ المنبثقة لإتمام تسجيل الدخول.'
            : 'Pop-up was blocked by your browser. Allow pop-ups to sign in.',
          4500
        );
      } else {
        console.error('Google sign-in error:', err);
        showNotice(
          langRef.current === 'ar'
            ? 'تعذّر إتمام تسجيل الدخول. يرجى المحاولة مرة أخرى.'
            : 'Unable to complete sign-in. Please try again.',
          4000
        );
      }
    } finally {
      signInInFlightRef.current = false;
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    if (demoCred) {
      setDemoCred(null);
      showNotice(
        langRef.current === 'ar' ? 'تم إنهاء وضع المراجعة التجريبي.' : 'Exited sample access session.'
      );
      return;
    }
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Sign-out error:', err);
      showNotice(
        langRef.current === 'ar' ? 'تعذّر تسجيل الخروج.' : 'Unable to sign out right now.'
      );
    }
  };

  const handleSelectCredential = (cred: SampleCredential) => {
    setDemoCred(cred);
    if (cred.role === 'customer') {
      setActiveTab('orders');
    } else {
      setActiveTab('portal');
    }
    showNotice(
      lang === 'ar'
        ? `تم تفعيل حساب الاختبار: ${cred.titleAr}`
        : `Active test role: ${cred.titleEn}`,
      3600
    );
  };

  const handleAddToCart = (
    product: Product,
    variant?: ProductVariant,
    eyePowerSelection?: EyePowerSelection
  ) => {
    const unitPrice = variant?.price ?? product.basePrice;
    const sku = variant?.sku ?? product.sku;
    const variantId = variant?.id;
    const variantName = variant?.name;
    const nextItemKey = getCartItemKey({
      productId: product.id,
      variantId,
      eyePowerSelection,
    });

    setCart((prev) => {
      const idx = prev.findIndex((i) => getCartItemKey(i) === nextItemKey);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + 1 };
        return updated;
      }
      return [
        ...prev,
        {
          productId: product.id,
          variantId,
          variantName,
          shopId: product.shopId,
          shopOwnerId: product.shopOwnerId,
          nameEn: product.nameEn,
          nameAr: product.nameAr,
          sku,
          unitPrice,
          quantity: 1,
          imageUrl: product.imageUrl,
          attributesSnapshot: {
            ...(product.attributes || {}),
            ...(eyePowerSelection ? { eyePowerSelection } : {}),
          },
          eyePowerSelection,
        },
      ];
    });
    showNotice(
      lang === 'ar' ? `تمت إضافة ${product.nameAr} إلى السلة` : `Added ${product.nameEn} to bag`,
      2600
    );
  };

  const handleQuickAdd = (product: Product) => {
    if (isEyePowerApplicable(product)) {
      setSelectedProduct(product);
      return;
    }
    if (getProductEyePowerMode(product) === 'plano') {
      handleAddToCart(product, product.variants?.[0], { mode: 'plano' });
      return;
    }
    handleAddToCart(product, product.variants?.[0]);
  };

  const handleRefreshAll = async () => {
    if (demoCred) return;
    const cat = await loadCatalog();
    if (isAdmin) {
      setPortalProducts(cat.products);
    }
    if (user) {
      await loadUserScopedData(user);
    }
  };

  // Interactive Review Session scoped datasets
  const activeShopsList = demoCred ? demoShops : shops;
  const activeProductsList = demoCred ? demoProducts : products;
  const activeReviewsList = demoCred ? demoReviews : reviews;

  const demoOwnerShops = demoCred
    ? demoCred.role === 'admin'
      ? demoShops
      : demoCred.assignedShopId
        ? demoShops.filter(
            (s) => s.id === demoCred.assignedShopId || s.ownerId === demoCred.uid
          )
        : []
    : ownerShops;

  const demoScopedProducts = demoCred
    ? demoCred.role === 'admin'
      ? demoProducts
      : demoProducts.filter((p) => demoOwnerShops.some((s) => s.id === p.shopId))
    : portalProducts;

  const demoScopedOrders = demoCred
    ? demoCred.role === 'admin'
      ? demoOrders
      : demoOrders.filter((o) => demoOwnerShops.some((s) => s.id === o.shopId))
    : portalOrders;

  const demoScopedCustomerOrders = demoCred
    ? demoOrders.filter((o) => o.customerId === demoCred.uid)
    : customerOrders;

  const demoScopedLedger = demoCred
    ? demoCred.role === 'admin'
      ? demoLedger
      : demoLedger.filter((l) => demoOwnerShops.some((s) => s.id === l.shopId))
    : ledgerEntries;

  const demoScopedB2BOrders = demoCred
    ? demoCred.role === 'admin'
      ? demoB2BOrders
      : demoB2BOrders.filter((b) => demoOwnerShops.some((s) => s.id === b.buyerShopId))
    : b2bOrders;

  const demoScopedDisputes = demoCred
    ? demoCred.role === 'admin'
      ? demoDisputes
      : demoCred.role === 'customer'
        ? demoDisputes.filter((d) => d.customerId === demoCred.uid)
        : demoDisputes.filter((d) => demoOwnerShops.some((s) => s.id === d.shopId))
    : disputes;

  const totalBagCount = cart.reduce((acc, i) => acc + i.quantity, 0);
  const verifiedOwnerShops = demoOwnerShops.filter((s) => s.isVerified);

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111315]">
      <Navbar
        lang={lang}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        cartCount={totalBagCount}
        onOpenCart={() => setCartOpen(true)}
      />

      {/* Secondary Workspace Utility Strip (below strict 3-zone header) */}
      <div className="bg-zinc-50 border-b border-zinc-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Mobile Tab Switcher */}
          <div className="flex md:hidden items-center gap-3 overflow-x-auto">
            {(
              [
                ['catalog', dict.navCatalog],
                ['opticians', dict.navOpticians],
                ['b2b', dict.navB2B],
                ['portal', dict.navPortal],
                ['orders', dict.navOrders],
              ] as [ActiveTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`whitespace-nowrap shrink-0 font-medium ${
                  activeTab === id ? 'text-[#0B4A6F] underline decoration-[#FF6845] underline-offset-4' : 'text-zinc-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-2 text-zinc-800">
            <span>
              {lang === 'ar'
                ? 'منصة متعددة التجار لقطاع البصريات في الأردن · عمّان · إربد · العقبة'
                : 'Multi-Tenant Optical Marketplace & B2B Trade · Amman · Irbid · Aqaba'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 ms-auto">
            {statusNotice && (
              <span className="px-2.5 py-0.5 rounded bg-[#FF6845] text-[#111315] font-semibold">
                {statusNotice}
              </span>
            )}

            <button
              type="button"
              onClick={() => setCredentialsOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-zinc-200 bg-white text-[#0B4A6F] font-semibold hover:bg-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#FF6845]" />
              <span>{dict.sampleAccess}</span>
            </button>

            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'en' ? 'ar' : 'en'))}
              className="inline-flex items-center gap-1.5 text-zinc-900 hover:text-[#0B4A6F] font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#0B4A6F]" />
              <span>{lang === 'en' ? 'العربية' : 'English'}</span>
            </button>

            {(authReady || demoCred) && (
              effectiveUser ? (
                <div className="flex items-center gap-3">
                  <span className="text-zinc-900 font-medium inline-flex items-center gap-1">
                    {isAdmin && <Shield className="w-3.5 h-3.5 text-[#0B4A6F]" />}
                    <span className="truncate max-w-[180px]">
                      {effectiveUser.fullName}
                      {demoCred ? (lang === 'ar' ? ' (اختبار)' : ' (Test)') : ''}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex items-center gap-1 text-zinc-800 hover:text-[#0B4A6F] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{demoCred ? (lang === 'ar' ? 'إنهاء الاختبار' : 'Exit Test') : dict.signOut}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={handleSignIn}
                  className="inline-flex items-center gap-1.5 text-[#0B4A6F] font-semibold hover:underline disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{dict.signIn}</span>
                </button>
              )
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1">
        {activeTab === 'catalog' && (
          <MarketplaceView
            lang={lang}
            shops={activeShopsList}
            categories={categories}
            brands={brands}
            attributes={attributes}
            products={activeProductsList}
            filters={filters}
            onChangeFilters={setFilters}
            onResetFilters={() => setFilters(INITIAL_FILTERS)}
            onSelectProduct={setSelectedProduct}
            onQuickAdd={handleQuickAdd}
            onOpenShopPage={(shopId) => {
              setSelectedShopId(shopId);
              setActiveTab('opticians');
            }}
            sortBy={sortBy}
            onChangeSort={setSortBy}
          />
        )}

        {activeTab === 'opticians' && (
          <ShopDirectoryView
            lang={lang}
            shops={activeShopsList}
            selectedShopId={selectedShopId}
            onSelectShop={setSelectedShopId}
            products={activeProductsList}
            brands={brands}
            reviews={activeReviewsList}
            onSelectProduct={setSelectedProduct}
            onQuickAdd={handleQuickAdd}
          />
        )}

        {activeTab === 'b2b' && (
          <B2BWholesaleView
            lang={lang}
            user={effectiveUser}
            isAdmin={isAdmin}
            verifiedOwnerShops={
              effectiveUserRole === 'shop_staff'
                ? []
                : isAdmin
                  ? (demoCred ? demoShops : allShopsAdmin).filter((s) => s.isVerified)
                  : verifiedOwnerShops
            }
            wholesaleProducts={wholesaleProducts}
            b2bOrders={demoScopedB2BOrders}
            onRequestSignIn={handleSignIn}
            onOpenCredentials={() => setCredentialsOpen(true)}
            onGoToPortal={() => setActiveTab('portal')}
            onOrderPlaced={handleRefreshAll}
            onPlaceB2BOrder={
              demoCred
                ? async ({ buyerShopId, buyerOwnerId, wholesaleProduct, quantity, unitPrice }) => {
                    const orderNumber = `B2B-2026-${Math.floor(1000 + Math.random() * 8999)}`;
                    const newOrder: B2BOrder = {
                      id: `b2b_demo_${Date.now()}`,
                      orderNumber,
                      buyerShopId,
                      buyerOwnerId,
                      wholesaleProductId: wholesaleProduct.id,
                      productName: wholesaleProduct.nameEn,
                      quantity,
                      unitPrice,
                      totalAmount: Number((quantity * unitPrice).toFixed(3)),
                      status: 'pending',
                    };
                    setDemoB2BOrders((prev) => [newOrder, ...prev]);
                    return orderNumber;
                  }
                : undefined
            }
          />
        )}

        {activeTab === 'portal' && (
          <ShopPortalView
            lang={lang}
            user={effectiveUser}
            userRole={effectiveUserRole}
            isAdmin={isAdmin}
            ownerShops={demoOwnerShops}
            allShops={demoCred ? demoShops : allShopsAdmin}
            categories={categories}
            brands={brands}
            attributeGroups={attributeGroups}
            attributes={attributes}
            portalProducts={isAdmin ? activeProductsList : demoScopedProducts}
            portalOrders={demoScopedOrders}
            ledgerEntries={demoScopedLedger}
            disputes={demoScopedDisputes}
            adminReviews={demoCred ? demoReviews : adminReviews}
            onRequestSignIn={handleSignIn}
            onOpenCredentials={() => setCredentialsOpen(true)}
            onRefreshAll={handleRefreshAll}
            onRegisterShop={
              demoCred
                ? async (shopData) => {
                    const id = `shop_demo_${Date.now().toString(36)}`;
                    const newShop: Shop = {
                      ...shopData,
                      id,
                      isVerified: false,
                      isActive: true,
                      commissionRate: 10,
                      ratingAvg: 0,
                      ratingCount: 0,
                    };
                    setDemoShops((prev) => [newShop, ...prev]);
                    return id;
                  }
                : undefined
            }
            onSaveProduct={
              demoCred
                ? async (product, isNew) => {
                    setDemoProducts((prev) =>
                      isNew
                        ? [product, ...prev]
                        : prev.map((p) => (p.id === product.id ? product : p))
                    );
                  }
                : undefined
            }
            onDeleteProduct={
              demoCred
                ? async (productId) => {
                    setDemoProducts((prev) => prev.filter((p) => p.id !== productId));
                  }
                : undefined
            }
            onUpdateOrderStatus={
              demoCred
                ? async (orderId, updates) => {
                    setDemoOrders((prev) =>
                      prev.map((o) => (o.id === orderId ? { ...o, ...updates } : o))
                    );
                  }
                : undefined
            }
            onUpdateShopSettings={
              demoCred
                ? async (shopId, updates) => {
                    setDemoShops((prev) =>
                      prev.map((s) => (s.id === shopId ? { ...s, ...updates } : s))
                    );
                  }
                : undefined
            }
            onUpdateLedgerStatus={
              demoCred
                ? async (ledgerId, status) => {
                    setDemoLedger((prev) =>
                      prev.map((l) => (l.id === ledgerId ? { ...l, status } : l))
                    );
                  }
                : undefined
            }
            onResolveDispute={
              demoCred
                ? async (disputeId, status, resolutionNote) => {
                    setDemoDisputes((prev) =>
                      prev.map((d) =>
                        d.id === disputeId ? { ...d, status, resolutionNote } : d
                      )
                    );
                  }
                : undefined
            }
            onModerateReview={
              demoCred
                ? async (reviewId, isApproved) => {
                    setDemoReviews((prev) =>
                      prev.map((r) => (r.id === reviewId ? { ...r, isApproved } : r))
                    );
                  }
                : undefined
            }
            onSeedCatalog={
              demoCred
                ? async () => {
                    setDemoShops(INITIAL_SHOPS);
                    setDemoProducts(INITIAL_PRODUCTS);
                    setDemoReviews(INITIAL_REVIEWS);
                    showNotice('Test session catalog reset to Optics Arabia starter data.');
                  }
                : undefined
            }
          />
        )}

        {activeTab === 'orders' && (
          <MyOrdersView
            lang={lang}
            user={effectiveUser}
            orders={demoScopedCustomerOrders}
            disputes={demoScopedDisputes}
            shops={activeShopsList}
            demoOrderItems={demoCred ? demoOrderItems : undefined}
            onRequestSignIn={handleSignIn}
            onOpenCredentials={() => setCredentialsOpen(true)}
            onRefresh={handleRefreshAll}
            onCancelOrder={
              demoCred
                ? async (orderId) => {
                    setDemoOrders((prev) =>
                      prev.map((o) =>
                        o.id === orderId ? { ...o, status: 'cancelled' as OrderStatus } : o
                      )
                    );
                  }
                : undefined
            }
            onSubmitDispute={
              demoCred
                ? async ({ order, reason, details }) => {
                    const nextDispute: Dispute = {
                      id: `dsp_demo_${Date.now()}`,
                      orderId: order.id,
                      orderNumber: order.orderNumber,
                      shopId: order.shopId,
                      shopOwnerId: order.shopOwnerId,
                      customerId: order.customerId,
                      reason,
                      details,
                      status: 'open',
                    };
                    setDemoDisputes((prev) => [nextDispute, ...prev]);
                  }
                : undefined
            }
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-zinc-200 bg-zinc-50 mt-16">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-800">
          <p className="font-medium text-[#0B4A6F]">
            {dict.brandName} · {lang === 'ar' ? 'السوق الأردني للبصريات وتجارة الجملة' : 'Jordan Multi-Tenant Optical Marketplace & B2B Trade'}
          </p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              className="hover:text-[#0B4A6F] cursor-pointer"
            >
              {dict.navCatalog}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('opticians')}
              className="hover:text-[#0B4A6F] cursor-pointer"
            >
              {dict.navOpticians}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('portal')}
              className="hover:text-[#0B4A6F] cursor-pointer"
            >
              {dict.navPortal}
            </button>
            <button
              type="button"
              onClick={() => setCredentialsOpen(true)}
              className="text-[#0B4A6F] font-semibold hover:underline cursor-pointer"
            >
              {dict.sampleAccess}
            </button>
          </div>
        </div>
      </footer>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <ProductDetailModal
          lang={lang}
          product={selectedProduct}
          shop={activeShopsList.find((s) => s.id === selectedProduct.shopId) || activeShopsList[0]}
          brand={brands.find((b) => b.id === selectedProduct.brandId)}
          attributeGroups={attributeGroups}
          attributes={attributes}
          reviews={activeReviewsList.filter((r) => r.productId === selectedProduct.id && r.isApproved)}
          isSignedIn={Boolean(effectiveUser)}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={handleAddToCart}
          onOpenShopPage={(shopId) => {
            setSelectedShopId(shopId);
            setActiveTab('opticians');
          }}
          onSubmitReview={async (rating, title, comment) => {
            if (!effectiveUser) return;
            if (demoCred) {
              const newRev: Review = {
                id: `rev_demo_${Date.now()}`,
                productId: selectedProduct.id,
                shopId: selectedProduct.shopId,
                customerId: effectiveUser.uid,
                customerName: effectiveUser.fullName,
                rating,
                title,
                comment,
                isVerifiedPurchase: true,
                isApproved: true,
              };
              setDemoReviews((prev) => [newRev, ...prev]);
              return;
            }
            await submitProductReview({
              productId: selectedProduct.id,
              shopId: selectedProduct.shopId,
              customerId: effectiveUser.uid,
              customerName: effectiveUser.fullName,
              rating,
              title,
              comment,
            });
            await handleRefreshAll();
          }}
          onRequestSignIn={handleSignIn}
        />
      )}

      {/* Per-Shop Slide-Over Cart Drawer */}
      <CartDrawer
        isOpen={cartOpen}
        lang={lang}
        items={cart}
        shops={activeShopsList}
        user={effectiveUser}
        onClose={() => setCartOpen(false)}
        onUpdateQty={(productId, variantId, delta, cartKey) => {
          setCart((prev) =>
            prev
              .map((i) => {
                const matches = cartKey
                  ? getCartItemKey(i) === cartKey
                  : i.productId === productId && i.variantId === variantId;
                return matches ? { ...i, quantity: i.quantity + delta } : i;
              })
              .filter((i) => i.quantity > 0)
          );
        }}
        onRemoveItem={(productId, variantId, cartKey) => {
          setCart((prev) =>
            prev.filter((i) =>
              cartKey
                ? getCartItemKey(i) !== cartKey
                : !(i.productId === productId && i.variantId === variantId)
            )
          );
        }}
        onClearShopItems={(shopId) => {
          setCart((prev) => prev.filter((i) => i.shopId !== shopId));
        }}
        onRequestSignIn={handleSignIn}
        onOrderCreated={handleRefreshAll}
        onSubmitOrder={
          demoCred
            ? async (payload) => {
                const orderId = `ord_demo_${Date.now()}`;
                const orderNumber = `OA-2026-${Math.floor(1000 + Math.random() * 8999)}`;
                const subtotal = payload.items.reduce(
                  (sum, it) => sum + it.unitPrice * it.quantity,
                  0
                );
                const totalAmount = Number((subtotal + payload.shippingCost).toFixed(3));
                const commissionRate = payload.shop.commissionRate || 10;
                const commissionAmount = Number(((subtotal * commissionRate) / 100).toFixed(3));

                const newOrder: Order = {
                  id: orderId,
                  orderNumber,
                  shopId: payload.shop.id,
                  shopOwnerId: payload.shop.ownerId,
                  customerId: payload.customerId,
                  customerName: payload.customerName,
                  customerPhone: payload.customerPhone,
                  customerEmail: payload.customerEmail,
                  customerCity: payload.customerCity,
                  customerAddress: payload.customerAddress,
                  status: 'pending',
                  paymentMethod: payload.paymentMethod as PaymentMethod,
                  paymentStatus: 'pending',
                  subtotal: Number(subtotal.toFixed(3)),
                  shippingCost: payload.shippingCost,
                  totalAmount,
                  commissionRate,
                  commissionAmount,
                  notes: payload.notes,
                };

                const newOrderItems: OrderItem[] = payload.items.map((it, idx) => ({
                  id: `itm_demo_${Date.now()}_${idx}`,
                  orderId,
                  customerId: payload.customerId,
                  shopOwnerId: payload.shop.ownerId,
                  productId: it.productId,
                  variantId: it.variantId,
                  productName: it.nameEn,
                  sku: it.sku,
                  quantity: it.quantity,
                  unitPrice: it.unitPrice,
                  totalPrice: Number((it.unitPrice * it.quantity).toFixed(3)),
                  attributesSnapshot: it.attributesSnapshot,
                }));

                const newLedger: CommissionLedger = {
                  id: `led_demo_${Date.now()}`,
                  shopId: payload.shop.id,
                  shopOwnerId: payload.shop.ownerId,
                  customerId: payload.customerId,
                  orderId,
                  orderNumber,
                  orderTotal: totalAmount,
                  commissionRate,
                  commissionAmount,
                  status: 'pending',
                  periodMonth: '2026-12',
                };

                setDemoOrders((prev) => [newOrder, ...prev]);
                setDemoOrderItems((prev) => ({ ...prev, [orderId]: newOrderItems }));
                setDemoLedger((prev) => [newLedger, ...prev]);
                return { orderId, orderNumber };
              }
            : undefined
        }
      />

      {/* Sample Access Credentials Modal */}
      <AccessCredentialsModal
        isOpen={credentialsOpen}
        lang={lang}
        activeEmail={effectiveUser?.email}
        isLiveGoogleUser={Boolean(user && !demoCred)}
        onClose={() => setCredentialsOpen(false)}
        onSelectCredential={handleSelectCredential}
        onGoogleSignIn={handleSignIn}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <OpticsArabiaApp />
    </ErrorBoundary>
  );
}
