import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { Bell, Globe, KeyRound, LogIn, LogOut, Shield } from 'lucide-react';
import { AccessCredentialsModal } from './components/AccessCredentialsModal.tsx';
import { B2BWholesaleView } from './components/B2BWholesaleView.tsx';
import { CartDrawer, getCartItemKey } from './components/CartDrawer.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { MarketplaceView } from './components/MarketplaceView.tsx';
import { MyOrdersView } from './components/MyOrdersView.tsx';
import { ActiveTab, Navbar } from './components/Navbar.tsx';
import { OptiJordanLandingPage } from './components/OptiJordanLandingPage.tsx';
import { ProductDetailModal } from './components/ProductDetailModal.tsx';
import { ShopDirectoryView } from './components/ShopDirectoryView.tsx';
import { ShopPortalView } from './components/ShopPortalView.tsx';
import {
  DEMO_B2B_ORDERS,
  DEMO_COMMISSION_ADJUSTMENTS,
  DEMO_COMMISSION_RULES,
  DEMO_DISPUTES,
  DEMO_INVENTORY_MOVEMENTS,
  DEMO_INVOICES,
  DEMO_LEDGER,
  DEMO_NOTIFICATIONS,
  DEMO_ORDER_ITEMS,
  DEMO_ORDERS,
  DEMO_PAYOUTS,
  DEMO_PRESCRIPTIONS,
  DEMO_RETURNS,
  SampleCredential,
} from './data/demoCredentials.ts';
import { t } from './data/i18n.ts';
import {
  INITIAL_ATTRIBUTE_GROUPS,
  INITIAL_ATTRIBUTES,
  INITIAL_AUDIT_LOGS,
  INITIAL_BRANDS,
  INITIAL_BUSINESS_DOCS,
  INITIAL_BUSINESS_SUBSCRIPTIONS,
  INITIAL_CATEGORIES,
  INITIAL_MEMBERSHIPS,
  INITIAL_PRODUCT_MASTERS,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
  INITIAL_SHOPS,
  INITIAL_SUBSCRIPTION_PLANS,
  INITIAL_VERIFICATION_EVENTS,
  INITIAL_WHOLESALE_PRODUCTS,
} from './data/seedData.ts';
import { ADMIN_EMAIL, auth, googleAuthProvider } from './lib/firebase.ts';
import {
  anonymizeCustomerAccount,
  assignBusinessSubscription,
  cancelRetailOrderWithRestock,
  computeWholesaleTierPrice,
  createNotification,
  createPayoutStatement,
  deletePrescription,
  fetchAllOrdersForAdmin,
  fetchAllReviewsForAdmin,
  fetchAllShopsForAdmin,
  fetchAuditLogs,
  fetchB2BOrders,
  fetchBusinessDocuments,
  fetchBusinessMemberships,
  fetchBusinessSubscriptions,
  fetchCommissionAdjustments,
  fetchCommissionLedger,
  fetchCommissionRules,
  fetchCustomerOrders,
  fetchCustomerPrescriptions,
  fetchDisputes,
  fetchInventoryMovements,
  fetchInvoices,
  fetchMarketplaceCatalog,
  fetchOwnerShops,
  fetchPayouts,
  fetchReturns,
  fetchShopOrders,
  fetchShopProducts,
  fetchSubscriptionPlans,
  fetchSupplierWholesaleCatalog,
  fetchUserNotifications,
  fetchVerificationEvents,
  fetchWholesaleCatalog,
  logAuditEvent,
  markNotificationRead,
  moderateReview,
  placeB2BOrder,
  processRetailReturnRefund,
  receiveWholesaleIntoRetailStock,
  recordVerificationEvent,
  recordWholesalePayment,
  registerShop,
  removeBusinessMembership,
  removeWholesaleProduct,
  requestRetailReturn,
  resolveDispute,
  reviewBusinessDocument,
  sanitizeId,
  saveBusinessMembership,
  saveCommissionRule,
  savePrescription,
  saveWholesaleProduct,
  seedDatabaseToFirestore,
  submitBusinessDocument,
  submitProductReview,
  subscribeToCustomerOrders,
  subscribeToUserNotifications,
  syncUserProfile,
  updateB2BOrderStatus,
  updateLedgerStatus,
  updateOrderStatus,
  updatePayoutStatus,
  updateShopSettings,
  updateUserNotificationPreferences,
  validateWholesaleOrderQuantity,
} from './services/firestoreService.ts';
import {
  AppNotification,
  AttributeGroup,
  AuditLog,
  B2BOrder,
  B2BOrderStatus,
  Brand,
  BusinessDocument,
  BusinessMembership,
  BusinessSubscription,
  BusinessVerificationEvent,
  CartItem,
  Category,
  CommissionAdjustment,
  CommissionLedger,
  CommissionRule,
  Dispute,
  EyePowerSelection,
  FacetFilters,
  InventoryMovement,
  Invoice,
  Language,
  NotificationPreferences,
  OpticsAttribute,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Payout,
  Prescription,
  Product,
  ProductMaster,
  ProductVariant,
  RetailOrderEvent,
  ReturnRequest,
  Review,
  Shop,
  SubscriptionPlan,
  UserProfile,
  WholesaleOrderStatusHistory,
  WholesalePaymentRecord,
  WholesalePaymentStatus,
  WholesaleProduct,
} from './types/optics.ts';
import { getProductEyePowerMode, isEyePowerApplicable } from './utils/eyePower.ts';
import {
  computeOrderFinancials,
  formatAmmanDateTime,
  formatStructuredAddress,
  isBusinessApproved,
  roundJOD,
} from './utils/jordanOptics.ts';

const CART_STORAGE_KEY = 'opti_jordan_cart_v1';

function getShopSlugFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/shops\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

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
  const initialSlug =
    typeof window !== 'undefined' ? getShopSlugFromPath(window.location.pathname) : null;
  const initialSlugShop = initialSlug
    ? INITIAL_SHOPS.find((s) => s.slug === initialSlug)
    : undefined;

  const [lang, setLang] = useState<Language>('en');
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialSlugShop ? 'opticians' : 'landing');
  const [selectedShopId, setSelectedShopId] = useState<string>(
    initialSlugShop ? initialSlugShop.id : INITIAL_SHOPS[0].id
  );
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
  const [productMasters, setProductMasters] = useState<ProductMaster[]>(INITIAL_PRODUCT_MASTERS);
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
  const [memberships, setMemberships] = useState<BusinessMembership[]>([]);
  const [businessDocs, setBusinessDocs] = useState<BusinessDocument[]>([]);
  const [verificationEvents, setVerificationEvents] = useState<BusinessVerificationEvent[]>([]);
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlan[]>(
    INITIAL_SUBSCRIPTION_PLANS
  );
  const [businessSubscriptions, setBusinessSubscriptions] = useState<BusinessSubscription[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [adminReviews, setAdminReviews] = useState<Review[]>(INITIAL_REVIEWS);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [returns, setReturns] = useState<ReturnRequest[]>([]);
  const [commissionAdjustments, setCommissionAdjustments] = useState<CommissionAdjustment[]>([]);
  const [commissionRules, setCommissionRules] = useState<CommissionRule[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [inventoryMovements, setInventoryMovements] = useState<InventoryMovement[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  // Interactive Review Session Datasets (for testing all role dashboards cleanly)
  const [demoShops, setDemoShops] = useState<Shop[]>(INITIAL_SHOPS);
  const [demoProductMasters] = useState<ProductMaster[]>(INITIAL_PRODUCT_MASTERS);
  const [demoProducts, setDemoProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [demoOrders, setDemoOrders] = useState<Order[]>(DEMO_ORDERS);
  const [demoOrderItems, setDemoOrderItems] = useState<Record<string, OrderItem[]>>(DEMO_ORDER_ITEMS);
  const [demoLedger, setDemoLedger] = useState<CommissionLedger[]>(DEMO_LEDGER);
  const [demoWholesaleOffers, setDemoWholesaleOffers] = useState<WholesaleProduct[]>(
    INITIAL_WHOLESALE_PRODUCTS
  );
  const [demoB2BOrders, setDemoB2BOrders] = useState<B2BOrder[]>(DEMO_B2B_ORDERS);
  const [demoMemberships, setDemoMemberships] = useState<BusinessMembership[]>(INITIAL_MEMBERSHIPS);
  const [demoBusinessDocs, setDemoBusinessDocs] = useState<BusinessDocument[]>(INITIAL_BUSINESS_DOCS);
  const [demoVerificationEvents, setDemoVerificationEvents] = useState<BusinessVerificationEvent[]>(
    INITIAL_VERIFICATION_EVENTS
  );
  const [demoSubscriptionPlans] = useState<SubscriptionPlan[]>(INITIAL_SUBSCRIPTION_PLANS);
  const [demoBusinessSubs, setDemoBusinessSubs] = useState<BusinessSubscription[]>(
    INITIAL_BUSINESS_SUBSCRIPTIONS
  );
  const [demoAuditLogs, setDemoAuditLogs] = useState<AuditLog[]>(INITIAL_AUDIT_LOGS);
  const [demoDisputes, setDemoDisputes] = useState<Dispute[]>(DEMO_DISPUTES);
  const [demoReviews, setDemoReviews] = useState<Review[]>(INITIAL_REVIEWS);
  const [demoPrescriptions, setDemoPrescriptions] = useState<Prescription[]>(DEMO_PRESCRIPTIONS);
  const [demoInvoices, setDemoInvoices] = useState<Invoice[]>(DEMO_INVOICES);
  const [demoReturns, setDemoReturns] = useState<ReturnRequest[]>(DEMO_RETURNS);
  const [demoCommissionAdjustments, setDemoCommissionAdjustments] = useState<CommissionAdjustment[]>(
    DEMO_COMMISSION_ADJUSTMENTS
  );
  const [demoCommissionRules, setDemoCommissionRules] =
    useState<CommissionRule[]>(DEMO_COMMISSION_RULES);
  const [demoPayouts, setDemoPayouts] = useState<Payout[]>(DEMO_PAYOUTS);
  const [demoInventoryMovements, setDemoInventoryMovements] = useState<InventoryMovement[]>(
    DEMO_INVENTORY_MOVEMENTS
  );
  const [demoNotifications, setDemoNotifications] = useState<AppNotification[]>(DEMO_NOTIFICATIONS);

  const [filters, setFilters] = useState<FacetFilters>(INITIAL_FILTERS);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem(CART_STORAGE_KEY) : null;
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [notificationsOpen, setNotificationsOpen] = useState(false);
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
        ? ownerShops[0].capabilities?.includes('wholesale_supplier') &&
          !ownerShops[0].capabilities?.includes('retail_shop')
          ? 'supplier_owner'
          : 'shop_owner'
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

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [cart]);

  const loadCatalog = useCallback(async () => {
    const data = await fetchMarketplaceCatalog();
    setShops(data.shops);
    setCategories(data.categories);
    setBrands(data.brands);
    setAttributeGroups(data.attributeGroups);
    setAttributes(data.attributes);
    setProductMasters(data.productMasters);
    setProducts(data.products);
    setReviews(data.reviews);
    const pathSlug = getShopSlugFromPath(window.location.pathname);
    if (pathSlug) {
      const matched = data.shops.find((s) => s.slug === pathSlug);
      if (matched) {
        setSelectedShopId(matched.id);
        setActiveTab('opticians');
      }
    }
    return data;
  }, []);

  const loadUserScopedData = useCallback(async (profile: UserProfile) => {
    const adminMode = profile.email === ADMIN_EMAIL;
    const myShops = await fetchOwnerShops(profile.uid);
    setOwnerShops(myShops);

    const [custOrders, plans, myRx, myNotifs] = await Promise.all([
      fetchCustomerOrders(profile.uid),
      fetchSubscriptionPlans(),
      fetchCustomerPrescriptions(profile.uid),
      fetchUserNotifications(profile.uid),
    ]);
    setCustomerOrders(custOrders);
    setSubscriptionPlans(plans);
    setPrescriptions(myRx);
    setNotifications(myNotifs);

    if (adminMode) {
      const [allS, allO, led, ws, b2b, dsp, revs, mems, docs, verEv, subs, logs, invs, rets, adjs, movs, cRules, allPayouts] =
        await Promise.all([
          fetchAllShopsForAdmin(),
          fetchAllOrdersForAdmin(),
          fetchCommissionLedger(null, true),
          fetchWholesaleCatalog(),
          fetchB2BOrders(null, true),
          fetchDisputes(profile.uid, 'admin'),
          fetchAllReviewsForAdmin(),
          fetchBusinessMemberships(null, true),
          fetchBusinessDocuments(null, true),
          fetchVerificationEvents(null, true),
          fetchBusinessSubscriptions(),
          fetchAuditLogs(),
          fetchInvoices(null, 'admin'),
          fetchReturns(null, 'admin'),
          fetchCommissionAdjustments(null, true),
          fetchInventoryMovements(null, true),
          fetchCommissionRules(),
          fetchPayouts(null, true),
        ]);
      setAllShopsAdmin(allS);
      setPortalOrders(allO);
      setLedgerEntries(led);
      setWholesaleProducts(ws);
      setB2BOrders(b2b);
      setDisputes(dsp);
      setAdminReviews(revs);
      setMemberships(mems);
      setBusinessDocs(docs);
      setVerificationEvents(verEv);
      setBusinessSubscriptions(subs);
      setAuditLogs(logs);
      setInvoices(invs);
      setReturns(rets);
      setCommissionAdjustments(adjs);
      setInventoryMovements(movs);
      setCommissionRules(cRules);
      setPayouts(allPayouts);
    } else if (myShops.length > 0) {
      const primaryShopId = myShops[0].id;
      const [shopProds, shopOrds, led, ws, supWs, b2b, dsp, mems, docs, verEv, shopInvs, shopRets, shopAdjs, shopMovs, shopPayouts] = await Promise.all([
        fetchShopProducts(profile.uid),
        fetchShopOrders(profile.uid),
        fetchCommissionLedger(profile.uid, false),
        fetchWholesaleCatalog(),
        fetchSupplierWholesaleCatalog(profile.uid),
        fetchB2BOrders(profile.uid, false, profile.uid),
        fetchDisputes(profile.uid, 'shop_owner'),
        fetchBusinessMemberships(primaryShopId, false),
        fetchBusinessDocuments(primaryShopId, false),
        fetchVerificationEvents(primaryShopId, false),
        fetchInvoices(profile.uid, 'shop_owner'),
        fetchReturns(profile.uid, 'shop_owner'),
        fetchCommissionAdjustments(profile.uid, false),
        fetchInventoryMovements(profile.uid, false),
        fetchPayouts(profile.uid, false),
      ]);
      const mergedWs = new Map<string, WholesaleProduct>();
      for (const item of ws) mergedWs.set(item.id, item);
      for (const item of supWs) mergedWs.set(item.id, item);
      setPortalProducts(shopProds);
      setPortalOrders(shopOrds);
      setLedgerEntries(led);
      setWholesaleProducts(Array.from(mergedWs.values()));
      setB2BOrders(b2b);
      setDisputes(dsp);
      setMemberships(mems);
      setBusinessDocs(docs);
      setVerificationEvents(verEv);
      setInvoices(shopInvs);
      setReturns(shopRets);
      setCommissionAdjustments(shopAdjs);
      setInventoryMovements(shopMovs);
      setPayouts(shopPayouts);
    } else {
      const [dsp, custInvs, custRets] = await Promise.all([
        fetchDisputes(profile.uid, 'customer'),
        fetchInvoices(profile.uid, 'customer'),
        fetchReturns(profile.uid, 'customer'),
      ]);
      setDisputes(dsp);
      setInvoices(custInvs);
      setReturns(custRets);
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
          setPrescriptions([]);
          setInvoices([]);
          setReturns([]);
          setCommissionAdjustments([]);
          setCommissionRules([]);
          setPayouts([]);
          setInventoryMovements([]);
          setNotifications([]);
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

  useEffect(() => {
    if (!authReady || !user || demoCred) return;
    const unsubNotifs = subscribeToUserNotifications(user.uid, (list) => {
      setNotifications(list);
    });
    const unsubOrders = subscribeToCustomerOrders(user.uid, (list) => {
      setCustomerOrders(list);
    });
    return () => {
      unsubNotifs();
      unsubOrders();
    };
  }, [authReady, user?.uid, demoCred]);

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
    if (window.location.pathname.startsWith('/shops/')) {
      window.history.pushState({}, '', '/');
    }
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
          brandName: brands.find((b) => b.id === product.brandId)?.name,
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
  const activeWholesaleOffers = demoCred ? demoWholesaleOffers : wholesaleProducts;

  const syncShopUrl = useCallback(
    (shopId: string, shopSource: Shop[] = activeShopsList) => {
      const target =
        shopSource.find((s) => s.id === shopId) ||
        shopSource.find((s) => !s.capabilities || s.capabilities.includes('retail_shop')) ||
        shopSource[0];
      if (target) {
        setSelectedShopId(target.id);
        const targetPath = `/shops/${target.slug}`;
        if (window.location.pathname !== targetPath) {
          window.history.pushState({}, '', targetPath);
        }
      }
    },
    [activeShopsList]
  );

  const handleNavigateTab = useCallback(
    (nextTab: ActiveTab) => {
      setActiveTab(nextTab);
      if (nextTab === 'opticians') {
        syncShopUrl(selectedShopId);
      } else if (window.location.pathname.startsWith('/shops/')) {
        window.history.pushState({}, '', '/');
      }
    },
    [selectedShopId, syncShopUrl]
  );

  const handleOpenShopPage = useCallback(
    (shopId: string) => {
      syncShopUrl(shopId);
      setActiveTab('opticians');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [syncShopUrl]
  );

  useEffect(() => {
    const onPopState = () => {
      const slug = getShopSlugFromPath(window.location.pathname);
      if (slug) {
        const matched = activeShopsList.find((s) => s.slug === slug);
        if (matched) {
          setSelectedShopId(matched.id);
        }
        setActiveTab('opticians');
      } else {
        setActiveTab((prev) => (prev === 'opticians' ? 'landing' : prev));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [activeShopsList]);

  const appendAuditLog = useCallback(
    async (entry: Omit<AuditLog, 'id' | 'createdAt'>) => {
      if (demoCred) {
        const newLog: AuditLog = {
          ...entry,
          id: `aud_demo_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          createdAt: new Date().toISOString(),
        };
        setDemoAuditLogs((prev) => [newLog, ...prev]);
        return;
      }
      try {
        await logAuditEvent(entry);
      } catch (err) {
        console.warn('Audit log write skipped:', err);
      }
    },
    [demoCred]
  );

  const demoOwnerShops = demoCred
    ? demoCred.role === 'admin' || demoCred.role === 'support'
      ? demoShops
      : demoCred.assignedShopId
        ? demoShops.filter(
            (s) => s.id === demoCred.assignedShopId || s.ownerId === demoCred.uid
          )
        : demoShops.filter((s) => s.ownerId === demoCred.uid)
    : ownerShops;

  const demoScopedProducts = demoCred
    ? demoCred.role === 'admin'
      ? demoProducts
      : demoProducts.filter((p) => demoOwnerShops.some((s) => s.id === p.shopId))
    : portalProducts;

  const demoScopedOrders = demoCred
    ? demoCred.role === 'admin' || demoCred.role === 'support'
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
    ? demoCred.role === 'admin' || demoCred.role === 'support'
      ? demoB2BOrders
      : demoB2BOrders.filter((b) =>
          demoOwnerShops.some(
            (s) =>
              s.id === b.buyerShopId ||
              s.id === b.supplierBusinessId ||
              s.ownerId === b.supplierOwnerId
          )
        )
    : b2bOrders;

  const demoScopedDisputes = demoCred
    ? demoCred.role === 'admin' || demoCred.role === 'support'
      ? demoDisputes
      : demoCred.role === 'customer'
        ? demoDisputes.filter((d) => d.customerId === demoCred.uid)
        : demoDisputes.filter((d) => demoOwnerShops.some((s) => s.id === d.shopId))
    : disputes;

  const totalBagCount = cart.reduce((acc, i) => acc + i.quantity, 0);
  const verifiedOwnerShops = demoOwnerShops.filter((s) => isBusinessApproved(s));

  const scopedPrescriptions = demoCred
    ? demoPrescriptions.filter((p) => p.customerId === demoCred.uid)
    : prescriptions;
  const scopedInvoices = demoCred
    ? demoCred.role === 'admin' || demoCred.role === 'support'
      ? demoInvoices
      : demoCred.role === 'customer'
        ? demoInvoices.filter((inv) => inv.customerId === demoCred.uid)
        : demoInvoices.filter((inv) => demoOwnerShops.some((s) => s.id === inv.shopId))
    : invoices;
  const scopedReturns = demoCred
    ? demoCred.role === 'admin' || demoCred.role === 'support'
      ? demoReturns
      : demoCred.role === 'customer'
        ? demoReturns.filter((r) => r.customerId === demoCred.uid)
        : demoReturns.filter((r) => demoOwnerShops.some((s) => s.id === r.shopId))
    : returns;
  const scopedAdjustments = demoCred
    ? demoCred.role === 'admin'
      ? demoCommissionAdjustments
      : demoCommissionAdjustments.filter((a) => demoOwnerShops.some((s) => s.id === a.shopId))
    : commissionAdjustments;
  const scopedMovements = demoCred
    ? demoCred.role === 'admin'
      ? demoInventoryMovements
      : demoInventoryMovements.filter((m) => demoOwnerShops.some((s) => s.id === m.shopId))
    : inventoryMovements;
  const scopedNotifications = demoCred
    ? demoNotifications.filter(
        (n) =>
          n.recipientUid === demoCred.uid ||
          demoOwnerShops.some((s) => s.id === n.recipientBusinessId)
      )
    : notifications;
  const unreadNotifCount = scopedNotifications.filter((n) => !n.isRead).length;

  const pushDemoOrLiveNotification = useCallback(
    async (payload: Omit<AppNotification, 'id' | 'isRead' | 'createdAt'>) => {
      if (demoCred) {
        const nextNotif: AppNotification = {
          ...payload,
          id: `ntf_demo_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          isRead: false,
          createdAt: new Date().toISOString(),
        };
        setDemoNotifications((prev) => [nextNotif, ...prev]);
        return;
      }
      await createNotification(payload);
    },
    [demoCred]
  );

  // Unified mutation handlers (demo + live Firestore with audit logging)
  const handleUpdateB2BStatusUnified = async (params: {
    order: B2BOrder;
    toStatus: B2BOrderStatus;
    changedById: string;
    changedByName: string;
    notes?: string;
    rejectionReason?: string;
    trackingNumber?: string;
    shippingMethod?: string;
    expectedDeliveryAt?: string;
  }) => {
    if (demoCred) {
      const nowIso = new Date().toISOString();
      const entry: WholesaleOrderStatusHistory = {
        id: `hist_demo_${Date.now()}`,
        wholesaleOrderId: params.order.id,
        fromStatus: params.order.status,
        toStatus: params.toStatus,
        changedById: params.changedById,
        changedByName: params.changedByName,
        notes: params.notes || params.rejectionReason,
        createdAt: nowIso,
      };
      const isCancelOrReject = ['rejected', 'cancelled', 'cancelled_by_buyer', 'cancelled_by_supplier'].includes(
        params.toStatus
      );
      if (
        isCancelOrReject &&
        ['pending', 'pending_supplier_confirmation', 'confirmed', 'preparing'].includes(
          params.order.status
        )
      ) {
        setDemoWholesaleOffers((prev) =>
          prev.map((w) =>
            w.id === params.order.wholesaleProductId
              ? { ...w, stockAvailable: w.stockAvailable + params.order.quantity }
              : w
          )
        );
      }
      setDemoB2BOrders((prev) =>
        prev.map((o) =>
          o.id === params.order.id
            ? {
                ...o,
                status: params.toStatus,
                rejectionReason: params.rejectionReason ?? o.rejectionReason,
                trackingNumber: params.trackingNumber ?? o.trackingNumber,
                shippingMethod: params.shippingMethod ?? o.shippingMethod,
                expectedDeliveryAt: params.expectedDeliveryAt ?? o.expectedDeliveryAt,
                confirmedAt: params.toStatus === 'confirmed' ? nowIso : o.confirmedAt,
                dispatchedAt: params.toStatus === 'dispatched' ? nowIso : o.dispatchedAt,
                deliveredAt:
                  params.toStatus === 'delivered' || params.toStatus === 'received'
                    ? nowIso
                    : o.deliveredAt,
                completedAt: params.toStatus === 'completed' ? nowIso : o.completedAt,
                statusHistory: [...(o.statusHistory || []), entry],
              }
            : o
        )
      );
    } else {
      await updateB2BOrderStatus(params);
    }
    await pushDemoOrLiveNotification({
      recipientUid: params.order.buyerOwnerId,
      recipientBusinessId: params.order.buyerShopId,
      category: 'wholesale',
      titleEn: `Wholesale Order ${params.order.orderNumber} → ${params.toStatus}`,
      titleAr: `طلب الجملة ${params.order.orderNumber} → ${params.toStatus}`,
      bodyEn: params.notes || params.rejectionReason || `Status updated by ${params.changedByName}.`,
      bodyAr: params.notes || params.rejectionReason || `تم تحديث الحالة بواسطة ${params.changedByName}.`,
      relatedId: params.order.id,
    });
    await appendAuditLog({
      actorUserId: effectiveUser?.uid || params.changedById,
      actorName: effectiveUser?.fullName || params.changedByName,
      actorBusinessId: params.order.supplierBusinessId || params.order.buyerShopId,
      entityType: 'wholesale_order',
      entityId: params.order.orderNumber,
      action: `status_changed_to_${params.toStatus}`,
      notes: params.notes || params.rejectionReason,
    });
  };

  const handleReceiveWholesaleIntoRetailStock = async (params: {
    order: B2BOrder;
    targetProduct: Product;
  }) => {
    if (!effectiveUser) return;
    if (demoCred) {
      const nowIso = new Date().toISOString();
      const nextStock = params.targetProduct.stockQuantity + params.order.quantity;
      const nextStatus: B2BOrderStatus =
        params.order.status === 'completed' ? 'completed' : 'received';
      const entry: WholesaleOrderStatusHistory = {
        id: `hist_demo_recv_${Date.now()}`,
        wholesaleOrderId: params.order.id,
        fromStatus: params.order.status,
        toStatus: nextStatus,
        changedById: effectiveUser.uid,
        changedByName: effectiveUser.fullName,
        notes: `Received ${params.order.quantity} units into retail SKU ${params.targetProduct.sku}`,
        createdAt: nowIso,
      };
      setDemoProducts((prev) =>
        prev.map((p) =>
          p.id === params.targetProduct.id
            ? { ...p, stockQuantity: p.stockQuantity + params.order.quantity }
            : p
        )
      );
      setDemoInventoryMovements((prev) => [
        {
          id: `mov_demo_b2b_${Date.now()}`,
          productId: params.targetProduct.id,
          productName: params.targetProduct.nameEn,
          sku: params.targetProduct.sku,
          shopId: params.order.buyerShopId,
          shopOwnerId: params.order.buyerOwnerId,
          movementType: 'wholesale_received',
          quantityDelta: params.order.quantity,
          previousStock: params.targetProduct.stockQuantity,
          newStock: nextStock,
          referenceId: params.order.id,
          referenceNumber: params.order.orderNumber,
          performedById: effectiveUser.uid,
          performedByName: effectiveUser.fullName,
          notes: `Received from ${params.order.supplierName || 'Wholesale Supplier'}`,
          createdAt: nowIso,
        },
        ...prev,
      ]);
      setDemoB2BOrders((prev) =>
        prev.map((o) =>
          o.id === params.order.id
            ? {
                ...o,
                status: nextStatus,
                receivedIntoRetailAt: nowIso,
                receivedTargetProductId: params.targetProduct.id,
                statusHistory: [...(o.statusHistory || []), entry],
              }
            : o
        )
      );
    } else {
      await receiveWholesaleIntoRetailStock({
        order: params.order,
        targetProduct: params.targetProduct,
        performedById: effectiveUser.uid,
        performedByName: effectiveUser.fullName,
      });
    }
    await appendAuditLog({
      actorUserId: effectiveUser.uid,
      actorName: effectiveUser.fullName,
      actorBusinessId: params.order.buyerShopId,
      entityType: 'wholesale_order',
      entityId: params.order.orderNumber,
      action: 'wholesale_received_into_retail_stock',
      notes: `+${params.order.quantity} units into ${params.targetProduct.sku}`,
    });
  };

  const handleRecordB2BPaymentUnified = async (params: {
    order: B2BOrder;
    record: Omit<WholesalePaymentRecord, 'id' | 'wholesaleOrderId' | 'recordedAt'>;
    nextPaymentStatus: WholesalePaymentStatus;
  }) => {
    if (demoCred) {
      const fullRec: WholesalePaymentRecord = {
        ...params.record,
        id: `pay_demo_${Date.now()}`,
        wholesaleOrderId: params.order.id,
        recordedAt: new Date().toISOString(),
      };
      setDemoB2BOrders((prev) =>
        prev.map((o) =>
          o.id === params.order.id
            ? {
                ...o,
                paymentStatus: params.nextPaymentStatus,
                paymentRecords: [...(o.paymentRecords || []), fullRec],
              }
            : o
        )
      );
    } else {
      await recordWholesalePayment(params);
    }
    await appendAuditLog({
      actorUserId: effectiveUser?.uid || params.record.recordedByUserId,
      actorName: effectiveUser?.fullName || params.record.recordedByUserName,
      actorBusinessId: params.record.recordedByBusinessId,
      entityType: 'wholesale_order',
      entityId: params.order.orderNumber,
      action: `offline_payment_logged_${params.nextPaymentStatus}`,
      notes: `${params.record.amount.toFixed(3)} JOD via ${params.record.paymentMethod} (${params.record.paymentReference || 'offline'})`,
    });
  };

  const handleCancelRetailOrder = async (order: Order, cancelReason: string) => {
    if (!effectiveUser) return;
    if (demoCred) {
      const nowIso = new Date().toISOString();
      const items = demoOrderItems[order.id] || [];
      setDemoProducts((prev) =>
        prev.map((prod) => {
          const restockQty = items
            .filter((it) => it.productId === prod.id)
            .reduce((sum, it) => sum + it.quantity, 0);
          return restockQty > 0
            ? { ...prod, stockQuantity: prod.stockQuantity + restockQty }
            : prod;
        })
      );
      const cancelMovs: InventoryMovement[] = items.map((it, idx) => ({
        id: `mov_demo_cancel_${order.id}_${idx}`,
        productId: it.productId,
        productName: it.productName,
        sku: it.sku || '',
        shopId: order.shopId,
        shopOwnerId: order.shopOwnerId,
        movementType: 'order_cancelled_restock',
        quantityDelta: it.quantity,
        previousStock: 0,
        newStock: it.quantity,
        referenceId: order.id,
        referenceNumber: order.orderNumber,
        performedById: effectiveUser.uid,
        performedByName: effectiveUser.fullName,
        notes: cancelReason,
        createdAt: nowIso,
      }));
      if (cancelMovs.length > 0) {
        setDemoInventoryMovements((prev) => [...cancelMovs, ...prev]);
      }
      const nextEvent: RetailOrderEvent = {
        id: `ev_demo_cancel_${Date.now()}`,
        orderId: order.id,
        fromStatus: order.status,
        toStatus: 'cancelled',
        actorId: effectiveUser.uid,
        actorName: effectiveUser.fullName,
        note: cancelReason,
        createdAt: nowIso,
      };
      setDemoOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? {
                ...o,
                status: 'cancelled',
                cancelledAt: nowIso,
                cancelReason,
                statusHistory: [...(o.statusHistory || []), nextEvent],
              }
            : o
        )
      );
      if (order.commissionAmount > 0) {
        setDemoCommissionAdjustments((prev) => [
          {
            id: `cadj_demo_cancel_${order.id}`,
            ledgerId: `led_${order.id}`,
            shopId: order.shopId,
            shopOwnerId: order.shopOwnerId,
            orderId: order.id,
            orderNumber: order.orderNumber,
            reason: 'customer_cancellation',
            adjustmentAmount: -roundJOD(order.commissionAmount),
            notes: cancelReason,
            createdById: effectiveUser.uid,
            createdAt: nowIso,
          },
          ...prev,
        ]);
      }
    } else {
      await cancelRetailOrderWithRestock({
        order,
        actorId: effectiveUser.uid,
        actorName: effectiveUser.fullName,
        cancelReason,
      });
    }
    await appendAuditLog({
      actorUserId: effectiveUser.uid,
      actorName: effectiveUser.fullName,
      actorBusinessId: order.shopId,
      entityType: 'retail_order',
      entityId: order.orderNumber,
      action: 'retail_order_cancelled',
      notes: cancelReason,
    });
  };

  const handleRequestReturn = async (params: {
    order: Order;
    reason: string;
    itemCondition: ReturnRequest['itemCondition'];
    restockItems: boolean;
  }) => {
    if (demoCred) {
      const nowIso = new Date().toISOString();
      const newReq: ReturnRequest = {
        id: `ret_demo_${Date.now()}`,
        orderId: params.order.id,
        orderNumber: params.order.orderNumber,
        shopId: params.order.shopId,
        shopOwnerId: params.order.shopOwnerId,
        customerId: params.order.customerId,
        customerName: params.order.customerName,
        reason: params.reason.trim(),
        itemCondition: params.itemCondition,
        requestedRefundAmount: roundJOD(
          params.order.subtotal - (params.order.discountAmount || 0)
        ),
        restockItems: params.restockItems,
        status: 'requested',
        createdAt: nowIso,
      };
      setDemoReturns((prev) => [newReq, ...prev]);
      const retEvent: RetailOrderEvent = {
        id: `ev_demo_retreq_${Date.now()}`,
        orderId: params.order.id,
        fromStatus: params.order.status,
        toStatus: 'return_requested',
        actorId: params.order.customerId,
        actorName: params.order.customerName,
        note: `Return requested (${params.itemCondition}): ${params.reason.trim()}`,
        createdAt: nowIso,
      };
      setDemoOrders((prev) =>
        prev.map((o) =>
          o.id === params.order.id
            ? {
                ...o,
                status: 'return_requested',
                statusHistory: [...(o.statusHistory || []), retEvent],
              }
            : o
        )
      );
      await pushDemoOrLiveNotification({
        recipientUid: params.order.shopOwnerId,
        recipientBusinessId: params.order.shopId,
        category: 'return',
        titleEn: `Return Request on ${params.order.orderNumber}`,
        titleAr: `طلب إرجاع للطلب ${params.order.orderNumber}`,
        bodyEn: `${params.order.customerName} requested a return (${params.itemCondition}).`,
        bodyAr: `طلب ${params.order.customerName} إرجاع الطلب (${params.reason.trim()}).`,
        relatedId: newReq.id,
      });
    } else {
      await requestRetailReturn(params);
    }
  };

  const handleProcessReturn = async (params: {
    returnReq: ReturnRequest;
    order: Order;
    shop: Shop;
    decision: 'approved' | 'rejected' | 'refunded';
    actorId: string;
    actorName: string;
    shopNotes?: string;
  }) => {
    if (demoCred) {
      const nowIso = new Date().toISOString();
      const nextOrderStatus: OrderStatus =
        params.decision === 'rejected'
          ? 'completed'
          : params.decision === 'approved'
            ? 'returned'
            : 'refunded';

      if (params.decision !== 'rejected' && params.returnReq.restockItems) {
        const items = demoOrderItems[params.order.id] || [];
        setDemoProducts((prev) =>
          prev.map((prod) => {
            const qty = items
              .filter((it) => it.productId === prod.id)
              .reduce((sum, it) => sum + it.quantity, 0);
            return qty > 0 ? { ...prod, stockQuantity: prod.stockQuantity + qty } : prod;
          })
        );
        const retMovs: InventoryMovement[] = items.map((it, idx) => ({
          id: `mov_demo_ret_${params.returnReq.id}_${idx}`,
          productId: it.productId,
          productName: it.productName,
          sku: it.sku || '',
          shopId: params.order.shopId,
          shopOwnerId: params.order.shopOwnerId,
          movementType: 'return_restocked',
          quantityDelta: it.quantity,
          previousStock: 0,
          newStock: it.quantity,
          referenceId: params.order.id,
          referenceNumber: params.order.orderNumber,
          performedById: params.actorId,
          performedByName: params.actorName,
          notes: params.shopNotes || 'Return approved and restocked',
          createdAt: nowIso,
        }));
        if (retMovs.length > 0) {
          setDemoInventoryMovements((prev) => [...retMovs, ...prev]);
        }
      }

      setDemoReturns((prev) =>
        prev.map((r) =>
          r.id === params.returnReq.id
            ? {
                ...r,
                status: params.decision,
                approvedRefundAmount:
                  params.decision === 'rejected' ? 0 : params.returnReq.requestedRefundAmount,
                shopNotes: params.shopNotes,
                resolvedAt: nowIso,
              }
            : r
        )
      );
      setDemoOrders((prev) =>
        prev.map((o) =>
          o.id === params.order.id
            ? {
                ...o,
                status: nextOrderStatus,
                paymentStatus: params.decision === 'refunded' ? 'refunded' : o.paymentStatus,
                statusHistory: [
                  ...(o.statusHistory || []),
                  {
                    id: `ev_demo_ret_${Date.now()}`,
                    orderId: o.id,
                    fromStatus: o.status,
                    toStatus: nextOrderStatus,
                    actorId: params.actorId,
                    actorName: params.actorName,
                    note: params.shopNotes || `Return ${params.decision}`,
                    createdAt: nowIso,
                  },
                ],
              }
            : o
        )
      );

      if (params.decision !== 'rejected') {
        if (params.order.commissionAmount > 0) {
          setDemoCommissionAdjustments((prev) => [
            {
              id: `cadj_demo_ret_${params.returnReq.id}`,
              ledgerId: `led_${params.order.id}`,
              shopId: params.order.shopId,
              shopOwnerId: params.order.shopOwnerId,
              orderId: params.order.id,
              orderNumber: params.order.orderNumber,
              reason: 'return_refund',
              adjustmentAmount: -roundJOD(params.order.commissionAmount),
              notes: params.shopNotes || 'Commission reversed on approved return',
              createdById: params.actorId,
              createdAt: nowIso,
            },
            ...prev,
          ]);
        }
        const cnFin = computeOrderFinancials({
          subtotal: params.returnReq.requestedRefundAmount,
          shippingCost: 0,
          discountAmount: 0,
          commissionRate: params.order.commissionRate,
        });
        setDemoInvoices((prev) => [
          {
            id: `cn_demo_${params.returnReq.id}`,
            invoiceNumber: `CN-JO-2026-${Math.floor(1000 + Math.random() * 8999)}`,
            invoiceType: 'credit_note',
            orderId: params.order.id,
            orderNumber: params.order.orderNumber,
            shopId: params.shop.id,
            shopOwnerId: params.shop.ownerId,
            customerId: params.order.customerId,
            sellerLegalName: params.shop.legalNameEn || params.shop.nameEn,
            sellerRegistrationNumber: params.shop.registrationNumber,
            sellerTaxNumber: params.shop.taxNumber,
            sellerLicenseNumber: params.shop.licenseNumber,
            buyerName: params.order.customerName,
            buyerPhone: params.order.customerPhone,
            buyerAddress: `${params.order.customerAddress}, ${params.order.customerCity}`,
            currency: 'JOD',
            subtotal: -cnFin.subtotal,
            discountAmount: 0,
            taxableAmount: -cnFin.taxableAmount,
            taxRate: cnFin.taxRate,
            taxAmount: -cnFin.taxAmount,
            shippingCost: 0,
            totalAmount: -cnFin.subtotal,
            jofotaraStatus: 'hook_ready_local',
            issuedAt: nowIso,
          },
          ...prev,
        ]);
      }
      await pushDemoOrLiveNotification({
        recipientUid: params.order.customerId,
        category: 'return',
        titleEn: `Return ${params.decision} for ${params.order.orderNumber}`,
        titleAr: `قرار الإرجاع (${params.decision}) للطلب ${params.order.orderNumber}`,
        bodyEn: params.shopNotes || `Your return request was marked ${params.decision}.`,
        bodyAr: params.shopNotes || `تم تحديث حالة طلب الإرجاع إلى ${params.decision}.`,
        relatedId: params.returnReq.id,
      });
    } else {
      await processRetailReturnRefund(params);
    }
    await appendAuditLog({
      actorUserId: params.actorId,
      actorName: params.actorName,
      actorBusinessId: params.shop.id,
      entityType: 'retail_order',
      entityId: params.order.orderNumber,
      action: `return_${params.decision}`,
      notes: params.shopNotes,
    });
  };

  const handleSavePrescription = async (rxData: Omit<Prescription, 'id' | 'createdAt'>) => {
    const fullRx: Prescription = {
      ...rxData,
      id: sanitizeId(`rx_${Date.now().toString(36)}`),
      createdAt: new Date().toISOString(),
    };
    if (demoCred) {
      setDemoPrescriptions((prev) => [fullRx, ...prev]);
    } else {
      await savePrescription(fullRx, true);
    }
    showNotice(lang === 'ar' ? 'تم حفظ الوصفة الطبية بنجاح' : 'Prescription saved to vault.');
  };

  const handleDeletePrescription = async (rxId: string) => {
    if (demoCred) {
      setDemoPrescriptions((prev) => prev.filter((p) => p.id !== rxId));
    } else {
      await deletePrescription(rxId);
    }
  };

  const handleMarkNotificationRead = async (notifId: string) => {
    if (demoCred) {
      setDemoNotifications((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n))
      );
    } else {
      await markNotificationRead(notifId);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n))
      );
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    const unread = scopedNotifications.filter((n) => !n.isRead);
    if (demoCred) {
      setDemoNotifications((prev) =>
        prev.map((n) =>
          unread.some((u) => u.id === n.id) ? { ...n, isRead: true } : n
        )
      );
    } else {
      await Promise.all(unread.map((n) => markNotificationRead(n.id)));
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    }
  };

  const handleUpdateShopSettingsUnified = async (shopId: string, updates: Partial<Shop>) => {
    if (demoCred) {
      setDemoShops((prev) => prev.map((s) => (s.id === shopId ? { ...s, ...updates } : s)));
    } else {
      await updateShopSettings(shopId, updates);
    }
    if (
      updates.commissionRate !== undefined ||
      updates.isVerified !== undefined ||
      updates.verificationStatus !== undefined ||
      updates.subscriptionPlan !== undefined
    ) {
      await appendAuditLog({
        actorUserId: effectiveUser?.uid || 'system',
        actorName: effectiveUser?.fullName || 'Platform User',
        actorBusinessId: shopId,
        entityType: 'business',
        entityId: shopId,
        action:
          updates.isVerified !== undefined || updates.verificationStatus
            ? `verification_updated_${updates.verificationStatus || (updates.isVerified ? 'verified' : 'unverified')}`
            : updates.commissionRate !== undefined
              ? `commission_updated_${updates.commissionRate}pct`
              : `plan_updated_${updates.subscriptionPlan}`,
      });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111315]">
      {activeTab === 'landing' ? (
        <OptiJordanLandingPage
          lang={lang}
          shops={activeShopsList}
          categories={categories}
          brands={brands}
          products={activeProductsList}
          filters={filters}
          user={effectiveUser}
          cartCount={totalBagCount}
          onChangeFilters={setFilters}
          onOpenCatalog={(override) => {
            setFilters(() => ({
              ...INITIAL_FILTERS,
              ...(override || {}),
            }));
            handleNavigateTab('catalog');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSelectProduct={setSelectedProduct}
          onOpenShopPage={handleOpenShopPage}
          onNavigateTab={(tab) => {
            handleNavigateTab(tab);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenAuth={() => setCredentialsOpen(true)}
          onOpenCart={() => setCartOpen(true)}
          onToggleLang={() => setLang((prev) => (prev === 'en' ? 'ar' : 'en'))}
        />
      ) : (
        <>
          <Navbar
            lang={lang}
            activeTab={activeTab}
            onSelectTab={handleNavigateTab}
            cartCount={totalBagCount}
            onOpenCart={() => setCartOpen(true)}
          />

          {/* Secondary Workspace Utility Strip (below strict 3-zone header) */}
          <div className="bg-zinc-50 border-b border-zinc-200">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              {/* Mobile Tab Switcher */}
              <div className="flex md:hidden items-center gap-3 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => handleNavigateTab('landing')}
                  className="whitespace-nowrap shrink-0 font-semibold text-[#0B4A6F]"
                >
                  {lang === 'ar' ? 'الرئيسية' : 'Home'}
                </button>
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
                    onClick={() => handleNavigateTab(id)}
                    className={`whitespace-nowrap shrink-0 font-medium ${
                      activeTab === id ? 'text-[#0B4A6F] underline decoration-[#FF6845] underline-offset-4' : 'text-zinc-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="hidden md:flex items-center gap-3 text-zinc-800">
                <button
                  type="button"
                  onClick={() => handleNavigateTab('landing')}
                  className="font-semibold text-[#0B4A6F] hover:text-[#ED4968] cursor-pointer"
                >
                  ← {lang === 'ar' ? 'الصفحة الرئيسية' : 'OptiJordan Home'}
                </button>
                <span className="text-zinc-300">|</span>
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
                <div className="flex items-center gap-3 relative">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen((v) => !v)}
                      aria-label={dict.notificationsTitle}
                      className="relative inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-zinc-200 bg-white text-[#0B4A6F] hover:bg-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      {unreadNotifCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-[#FF6845] text-[#111315] text-[10px] font-bold">
                          {unreadNotifCount}
                        </span>
                      )}
                    </button>

                    {notificationsOpen && (
                      <div className="absolute end-0 mt-2 w-80 max-w-[92vw] bg-white border border-zinc-200 rounded-xl shadow-xl z-50 overflow-hidden">
                        <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between bg-zinc-50">
                          <span className="text-xs font-semibold text-[#0B4A6F]">
                            {dict.notificationsTitle}
                          </span>
                          {unreadNotifCount > 0 && (
                            <button
                              type="button"
                              onClick={handleMarkAllNotificationsRead}
                              className="text-[11px] font-semibold text-[#0B4A6F] hover:underline cursor-pointer"
                            >
                              {dict.markAllRead}
                            </button>
                          )}
                        </div>
                        <div className="max-h-72 overflow-y-auto divide-y divide-zinc-100">
                          {scopedNotifications.length === 0 ? (
                            <p className="p-4 text-xs text-zinc-500 text-center">
                              {dict.noNotifications}
                            </p>
                          ) : (
                            scopedNotifications.map((n) => (
                              <button
                                key={n.id}
                                type="button"
                                onClick={() => handleMarkNotificationRead(n.id)}
                                className={`w-full text-start p-3.5 text-xs space-y-1 hover:bg-zinc-50 cursor-pointer ${
                                  n.isRead ? 'bg-white text-zinc-600' : 'bg-[#FFF8F6] text-zinc-900'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-[#0B4A6F]">
                                    {lang === 'ar' ? n.titleAr : n.titleEn}
                                  </span>
                                  {!n.isRead && (
                                    <span className="w-2 h-2 rounded-full bg-[#FF6845] shrink-0" />
                                  )}
                                </div>
                                <p className="text-[11px] leading-relaxed">
                                  {lang === 'ar' ? n.bodyAr : n.bodyEn}
                                </p>
                                <p className="text-[10px] font-mono text-zinc-400">
                                  {formatAmmanDateTime(n.createdAt, lang)}
                                </p>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>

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
            onOpenShopPage={handleOpenShopPage}
            sortBy={sortBy}
            onChangeSort={setSortBy}
          />
        )}

        {activeTab === 'opticians' && (
          <ShopDirectoryView
            lang={lang}
            shops={activeShopsList}
            selectedShopId={selectedShopId}
            onSelectShop={syncShopUrl}
            products={activeProductsList}
            brands={brands}
            reviews={activeReviewsList}
            isSignedIn={Boolean(effectiveUser)}
            onSelectProduct={setSelectedProduct}
            onQuickAdd={handleQuickAdd}
            onRequestSignIn={handleSignIn}
            onSubmitShopReview={async (shop, rating, title, comment) => {
              if (!effectiveUser) return;
              if (demoCred) {
                const nextRev: Review = {
                  id: `rev_shop_demo_${Date.now()}`,
                  productId: `shop_${shop.id}`,
                  shopId: shop.id,
                  customerId: effectiveUser.uid,
                  customerName: effectiveUser.fullName,
                  rating,
                  title,
                  comment,
                  reviewType: 'shop',
                  isVerifiedPurchase: true,
                  isApproved: true,
                };
                setDemoReviews((prev) => [nextRev, ...prev]);
                showNotice(
                  lang === 'ar' ? 'تم نشر تقييمك للمحل بنجاح' : 'Storefront review published.'
                );
                return;
              }
              await submitProductReview({
                productId: `shop_${shop.id}`,
                shopId: shop.id,
                customerId: effectiveUser.uid,
                customerName: effectiveUser.fullName,
                rating,
                title,
                comment,
                reviewType: 'shop',
              });
              await handleRefreshAll();
            }}
          />
        )}

        {activeTab === 'b2b' && (
          <B2BWholesaleView
            lang={lang}
            user={effectiveUser}
            isAdmin={isAdmin}
            verifiedOwnerShops={
              effectiveUserRole === 'shop_staff' ||
              effectiveUserRole === 'supplier_staff' ||
              effectiveUserRole === 'support'
                ? []
                : isAdmin
                  ? (demoCred ? demoShops : allShopsAdmin).filter(
                      (s) =>
                        isBusinessApproved(s) &&
                        (!s.capabilities || s.capabilities.includes('retail_shop'))
                    )
                  : verifiedOwnerShops.filter(
                      (s) => !s.capabilities || s.capabilities.includes('retail_shop')
                    )
            }
            allShops={activeShopsList}
            buyerRetailProducts={isAdmin ? activeProductsList : demoScopedProducts}
            wholesaleProducts={activeWholesaleOffers}
            b2bOrders={demoScopedB2BOrders}
            onRequestSignIn={handleSignIn}
            onOpenCredentials={() => setCredentialsOpen(true)}
            onGoToPortal={() => handleNavigateTab('portal')}
            onOrderPlaced={handleRefreshAll}
            onReceiveIntoRetailStock={handleReceiveWholesaleIntoRetailStock}
            onPlaceB2BOrder={
              demoCred
                ? async ({
                    buyerShopId,
                    buyerShopName,
                    buyerOwnerId,
                    buyerActorName,
                    wholesaleProduct,
                    quantity,
                    paymentArrangement,
                    notes,
                  }) => {
                    const validationErr = validateWholesaleOrderQuantity(
                      wholesaleProduct,
                      quantity
                    );
                    if (validationErr) {
                      throw new Error(validationErr);
                    }
                    const { unitPrice: tierPrice, appliedTierMinQty } =
                      computeWholesaleTierPrice(wholesaleProduct, quantity);
                    const b2bOrderId = `b2b_demo_${Date.now()}`;
                    const orderNumber = `B2B-2026-${Math.floor(1000 + Math.random() * 8999)}`;
                    const subtotal = Number((quantity * tierPrice).toFixed(3));
                    const initialHistory: WholesaleOrderStatusHistory = {
                      id: `hist_demo_${Date.now()}`,
                      wholesaleOrderId: b2bOrderId,
                      toStatus: 'pending_supplier_confirmation',
                      changedById: buyerOwnerId,
                      changedByName: buyerActorName || buyerShopName || buyerShopId,
                      notes: notes?.trim() || 'Wholesale order submitted by verified optical shop.',
                      createdAt: new Date().toISOString(),
                    };
                    const newOrder: B2BOrder = {
                      id: b2bOrderId,
                      orderNumber,
                      buyerShopId,
                      buyerShopName,
                      buyerOwnerId,
                      supplierBusinessId: wholesaleProduct.supplierBusinessId,
                      supplierOwnerId: wholesaleProduct.supplierOwnerId,
                      supplierName: wholesaleProduct.supplierName,
                      wholesaleProductId: wholesaleProduct.id,
                      productName: wholesaleProduct.nameEn,
                      skuSnapshot: wholesaleProduct.sku,
                      quantity,
                      unitPrice: tierPrice,
                      appliedTierMinQty,
                      currency: wholesaleProduct.currency || 'JOD',
                      subtotal,
                      shippingCost: 0,
                      totalAmount: subtotal,
                      status: 'pending_supplier_confirmation',
                      paymentStatus: 'unpaid',
                      paymentArrangement:
                        paymentArrangement?.trim() ||
                        'Direct bank transfer / CliQ per supplier invoice',
                      notes: notes?.trim() || undefined,
                      statusHistory: [initialHistory],
                      paymentRecords: [],
                    };
                    setDemoWholesaleOffers((prev) =>
                      prev.map((w) =>
                        w.id === wholesaleProduct.id
                          ? { ...w, stockAvailable: Math.max(0, w.stockAvailable - quantity) }
                          : w
                      )
                    );
                    setDemoB2BOrders((prev) => [newOrder, ...prev]);
                    await appendAuditLog({
                      actorUserId: buyerOwnerId,
                      actorName: buyerActorName || buyerShopName || buyerOwnerId,
                      actorBusinessId: buyerShopId,
                      entityType: 'wholesale_order',
                      entityId: orderNumber,
                      action: 'wholesale_order_created',
                      notes: `${quantity} units of ${wholesaleProduct.sku} (${subtotal.toFixed(3)} JOD, 0% commission)`,
                    });
                    return orderNumber;
                  }
                : async (params) => {
                    const orderNumber = await placeB2BOrder(params);
                    await appendAuditLog({
                      actorUserId: params.buyerOwnerId,
                      actorName: params.buyerActorName || params.buyerShopName || params.buyerOwnerId,
                      actorBusinessId: params.buyerShopId,
                      entityType: 'wholesale_order',
                      entityId: orderNumber,
                      action: 'wholesale_order_created',
                    });
                    return orderNumber;
                  }
            }
            onUpdateB2BOrderStatus={handleUpdateB2BStatusUnified}
            onRecordB2BPayment={handleRecordB2BPaymentUnified}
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
            productMasters={demoCred ? demoProductMasters : productMasters}
            portalProducts={isAdmin ? activeProductsList : demoScopedProducts}
            portalOrders={demoScopedOrders}
            ledgerEntries={demoScopedLedger}
            returns={scopedReturns}
            commissionAdjustments={scopedAdjustments}
            inventoryMovements={scopedMovements}
            wholesaleOffers={activeWholesaleOffers}
            b2bOrders={demoScopedB2BOrders}
            memberships={demoCred ? demoMemberships : memberships}
            businessDocs={demoCred ? demoBusinessDocs : businessDocs}
            verificationEvents={demoCred ? demoVerificationEvents : verificationEvents}
            subscriptionPlans={demoCred ? demoSubscriptionPlans : subscriptionPlans}
            businessSubscriptions={demoCred ? demoBusinessSubs : businessSubscriptions}
            auditLogs={demoCred ? demoAuditLogs : auditLogs}
            commissionRules={demoCred ? demoCommissionRules : commissionRules}
            payouts={demoCred ? demoPayouts : payouts}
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
                      verificationStatus: 'pending',
                      isActive: true,
                      commissionRate: 10,
                      ratingAvg: 0,
                      ratingCount: 0,
                    };
                    setDemoShops((prev) => [newShop, ...prev]);
                    await appendAuditLog({
                      actorUserId: shopData.ownerId,
                      actorName: effectiveUser?.fullName || shopData.nameEn,
                      actorBusinessId: id,
                      entityType: 'business',
                      entityId: id,
                      action: 'business_onboarded',
                      notes: (shopData.capabilities || ['retail_shop']).join(' + '),
                    });
                    return id;
                  }
                : async (shopData) => {
                    const id = await registerShop(shopData);
                    await appendAuditLog({
                      actorUserId: shopData.ownerId,
                      actorName: effectiveUser?.fullName || shopData.nameEn,
                      actorBusinessId: id,
                      entityType: 'business',
                      entityId: id,
                      action: 'business_onboarded',
                    });
                    return id;
                  }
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
                    const nowIso = new Date().toISOString();
                    setDemoOrders((prev) =>
                      prev.map((o) => {
                        if (o.id !== orderId) return o;
                        const ev: RetailOrderEvent = {
                          id: `ev_demo_${Date.now()}`,
                          orderId: o.id,
                          fromStatus: o.status,
                          toStatus: updates.status,
                          actorId: effectiveUser?.uid,
                          actorName: effectiveUser?.fullName,
                          note: updates.trackingNumber
                            ? `Tracking: ${updates.trackingNumber}`
                            : undefined,
                          createdAt: nowIso,
                        };
                        return {
                          ...o,
                          ...updates,
                          paidAt:
                            updates.paymentStatus === 'paid' ||
                            updates.paymentStatus === 'cod_collected'
                              ? o.paidAt || nowIso
                              : o.paidAt,
                          statusHistory: [...(o.statusHistory || []), ev],
                        };
                      })
                    );
                  }
                : async (orderId, updates) => {
                    await updateOrderStatus(orderId, {
                      ...updates,
                      actorId: effectiveUser?.uid,
                      actorName: effectiveUser?.fullName,
                    });
                  }
            }
            onProcessReturn={handleProcessReturn}
            onUpdateShopSettings={handleUpdateShopSettingsUnified}
            onUpdateLedgerStatus={
              demoCred
                ? async (ledgerId, status) => {
                    setDemoLedger((prev) =>
                      prev.map((l) => (l.id === ledgerId ? { ...l, status } : l))
                    );
                  }
                : async (ledgerId, status) => {
                    await updateLedgerStatus(ledgerId, status);
                    await appendAuditLog({
                      actorUserId: effectiveUser?.uid || 'admin',
                      actorName: effectiveUser?.fullName || 'Admin',
                      entityType: 'commission',
                      entityId: ledgerId,
                      action: `ledger_status_${status}`,
                    });
                  }
            }
            onSaveWholesaleOffer={
              demoCred
                ? async (offer, isNew) => {
                    setDemoWholesaleOffers((prev) =>
                      isNew
                        ? [offer, ...prev]
                        : prev.map((w) => (w.id === offer.id ? offer : w))
                    );
                  }
                : saveWholesaleProduct
            }
            onDeleteWholesaleOffer={
              demoCred
                ? async (offerId) => {
                    setDemoWholesaleOffers((prev) => prev.filter((w) => w.id !== offerId));
                  }
                : removeWholesaleProduct
            }
            onUpdateB2BOrderStatus={handleUpdateB2BStatusUnified}
            onRecordB2BPayment={handleRecordB2BPaymentUnified}
            onSaveMembership={
              demoCred
                ? async (mem, isNew) => {
                    setDemoMemberships((prev) =>
                      isNew ? [mem, ...prev] : prev.map((m) => (m.id === mem.id ? mem : m))
                    );
                    await appendAuditLog({
                      actorUserId: effectiveUser?.uid || 'owner',
                      actorName: effectiveUser?.fullName || 'Owner',
                      actorBusinessId: mem.businessId,
                      entityType: 'membership',
                      entityId: mem.userEmail,
                      action: isNew ? `staff_added_${mem.role}` : `staff_updated_${mem.role}`,
                    });
                  }
                : async (mem, isNew) => {
                    await saveBusinessMembership(mem, isNew);
                    await appendAuditLog({
                      actorUserId: effectiveUser?.uid || 'owner',
                      actorName: effectiveUser?.fullName || 'Owner',
                      actorBusinessId: mem.businessId,
                      entityType: 'membership',
                      entityId: mem.userEmail,
                      action: isNew ? `staff_added_${mem.role}` : `staff_updated_${mem.role}`,
                    });
                  }
            }
            onDeleteMembership={
              demoCred
                ? async (memId) => {
                    setDemoMemberships((prev) => prev.filter((m) => m.id !== memId));
                  }
                : removeBusinessMembership
            }
            onSubmitBusinessDoc={
              demoCred
                ? async (docData) => {
                    const created: BusinessDocument = {
                      ...docData,
                      id: sanitizeId(`doc_demo_${Date.now().toString(36)}`),
                      status: 'pending',
                      createdAt: new Date().toISOString(),
                    };
                    setDemoBusinessDocs((prev) => [created, ...prev]);
                    return created;
                  }
                : submitBusinessDocument
            }
            onReviewBusinessDoc={
              demoCred
                ? async (docId, status, reviewedById, notes) => {
                    setDemoBusinessDocs((prev) =>
                      prev.map((d) =>
                        d.id === docId
                          ? {
                              ...d,
                              status,
                              reviewedById,
                              reviewedAt: new Date().toISOString(),
                              notes: notes || d.notes,
                            }
                          : d
                      )
                    );
                    await appendAuditLog({
                      actorUserId: reviewedById,
                      actorName: effectiveUser?.fullName || 'Admin',
                      entityType: 'business',
                      entityId: docId,
                      action: `kyc_document_${status}`,
                      notes,
                    });
                  }
                : async (docId, status, reviewedById, notes) => {
                    await reviewBusinessDocument(docId, status, reviewedById, notes);
                    await appendAuditLog({
                      actorUserId: reviewedById,
                      actorName: effectiveUser?.fullName || 'Admin',
                      entityType: 'business',
                      entityId: docId,
                      action: `kyc_document_${status}`,
                      notes,
                    });
                  }
            }
            onAddVerificationEvent={
              demoCred
                ? async (ev) => {
                    const created: BusinessVerificationEvent = {
                      ...ev,
                      id: sanitizeId(`ver_demo_${Date.now().toString(36)}`),
                      createdAt: new Date().toISOString(),
                    };
                    setDemoVerificationEvents((prev) => [created, ...prev]);
                    return created;
                  }
                : recordVerificationEvent
            }
            onAssignSubscription={
              demoCred
                ? async (sub) => {
                    setDemoBusinessSubs((prev) => {
                      const idx = prev.findIndex((x) => x.businessId === sub.businessId);
                      if (idx >= 0) {
                        const copy = [...prev];
                        copy[idx] = sub;
                        return copy;
                      }
                      return [sub, ...prev];
                    });
                    await appendAuditLog({
                      actorUserId: effectiveUser?.uid || 'admin',
                      actorName: effectiveUser?.fullName || 'Admin',
                      actorBusinessId: sub.businessId,
                      entityType: 'subscription',
                      entityId: sub.businessId,
                      action: `subscription_assigned_${sub.planCode}`,
                      notes: `Status: ${sub.status}`,
                    });
                  }
                : async (sub) => {
                    await assignBusinessSubscription(sub);
                    await appendAuditLog({
                      actorUserId: effectiveUser?.uid || 'admin',
                      actorName: effectiveUser?.fullName || 'Admin',
                      actorBusinessId: sub.businessId,
                      entityType: 'subscription',
                      entityId: sub.businessId,
                      action: `subscription_assigned_${sub.planCode}`,
                    });
                  }
            }
            onSaveCommissionRule={
              demoCred
                ? async (rule, isNew) => {
                    setDemoCommissionRules((prev) =>
                      isNew ? [rule, ...prev] : prev.map((r) => (r.id === rule.id ? rule : r))
                    );
                    await appendAuditLog({
                      actorUserId: effectiveUser?.uid || 'admin',
                      actorName: effectiveUser?.fullName || 'Admin',
                      entityType: 'commission',
                      entityId: rule.id,
                      action: isNew ? `commission_rule_created_${rule.scope}` : 'commission_rule_toggled',
                      notes: `${rule.rate}% on ${rule.scopeLabel || rule.scopeId}`,
                    });
                  }
                : async (rule, isNew) => {
                    await saveCommissionRule(rule, isNew);
                    await appendAuditLog({
                      actorUserId: effectiveUser?.uid || 'admin',
                      actorName: effectiveUser?.fullName || 'Admin',
                      entityType: 'commission',
                      entityId: rule.id,
                      action: isNew ? `commission_rule_created_${rule.scope}` : 'commission_rule_toggled',
                    });
                  }
            }
            onCreatePayout={
              demoCred
                ? async (payout) => {
                    setDemoPayouts((prev) => {
                      const idx = prev.findIndex((x) => x.id === payout.id);
                      if (idx >= 0) {
                        const copy = [...prev];
                        copy[idx] = payout;
                        return copy;
                      }
                      return [payout, ...prev];
                    });
                    await appendAuditLog({
                      actorUserId: effectiveUser?.uid || 'admin',
                      actorName: effectiveUser?.fullName || 'Admin',
                      actorBusinessId: payout.businessId,
                      entityType: 'commission',
                      entityId: payout.id,
                      action: `payout_statement_generated_${payout.periodMonth}`,
                      notes: `${payout.netPayable.toFixed(3)} JOD`,
                    });
                  }
                : async (payout) => {
                    await createPayoutStatement(payout);
                    await appendAuditLog({
                      actorUserId: effectiveUser?.uid || 'admin',
                      actorName: effectiveUser?.fullName || 'Admin',
                      actorBusinessId: payout.businessId,
                      entityType: 'commission',
                      entityId: payout.id,
                      action: `payout_statement_generated_${payout.periodMonth}`,
                    });
                  }
            }
            onUpdatePayoutStatus={
              demoCred
                ? async (payoutId, updates) => {
                    setDemoPayouts((prev) =>
                      prev.map((p) =>
                        p.id === payoutId
                          ? {
                              ...p,
                              status: updates.status,
                              method: updates.method ?? p.method,
                              reference: updates.reference ?? p.reference,
                              paidAt:
                                updates.status === 'paid'
                                  ? new Date().toISOString()
                                  : p.paidAt,
                            }
                          : p
                      )
                    );
                    await appendAuditLog({
                      actorUserId: effectiveUser?.uid || 'admin',
                      actorName: effectiveUser?.fullName || 'Admin',
                      entityType: 'commission',
                      entityId: payoutId,
                      action: `payout_status_${updates.status}`,
                      notes: updates.reference,
                    });
                  }
                : async (payoutId, updates) => {
                    await updatePayoutStatus(payoutId, updates);
                    await appendAuditLog({
                      actorUserId: effectiveUser?.uid || 'admin',
                      actorName: effectiveUser?.fullName || 'Admin',
                      entityType: 'commission',
                      entityId: payoutId,
                      action: `payout_status_${updates.status}`,
                      notes: updates.reference,
                    });
                  }
            }
            onResolveDispute={
              demoCred
                ? async (disputeId, status, resolutionNote) => {
                    setDemoDisputes((prev) =>
                      prev.map((d) =>
                        d.id === disputeId ? { ...d, status, resolutionNote } : d
                      )
                    );
                    await appendAuditLog({
                      actorUserId: effectiveUser?.uid || 'support',
                      actorName: effectiveUser?.fullName || 'Support',
                      entityType: 'dispute',
                      entityId: disputeId,
                      action: `dispute_${status}`,
                      notes: resolutionNote,
                    });
                  }
                : async (disputeId, status, resolutionNote) => {
                    await resolveDispute(disputeId, status, resolutionNote);
                    await appendAuditLog({
                      actorUserId: effectiveUser?.uid || 'support',
                      actorName: effectiveUser?.fullName || 'Support',
                      entityType: 'dispute',
                      entityId: disputeId,
                      action: `dispute_${status}`,
                    });
                  }
            }
            onModerateReview={
              demoCred
                ? async (reviewId, isApproved) => {
                    setDemoReviews((prev) =>
                      prev.map((r) => (r.id === reviewId ? { ...r, isApproved } : r))
                    );
                  }
                : moderateReview
            }
            onSeedCatalog={
              demoCred
                ? async () => {
                    setDemoShops(INITIAL_SHOPS);
                    setDemoProducts(INITIAL_PRODUCTS);
                    setDemoReviews(INITIAL_REVIEWS);
                    setDemoWholesaleOffers(INITIAL_WHOLESALE_PRODUCTS);
                    setDemoMemberships(INITIAL_MEMBERSHIPS);
                    setDemoBusinessDocs(INITIAL_BUSINESS_DOCS);
                    setDemoVerificationEvents(INITIAL_VERIFICATION_EVENTS);
                    setDemoBusinessSubs(INITIAL_BUSINESS_SUBSCRIPTIONS);
                    setDemoAuditLogs(INITIAL_AUDIT_LOGS);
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
            invoices={scopedInvoices}
            returns={scopedReturns}
            prescriptions={scopedPrescriptions}
            demoOrderItems={demoCred ? demoOrderItems : undefined}
            onRequestSignIn={handleSignIn}
            onOpenCredentials={() => setCredentialsOpen(true)}
            onRefresh={handleRefreshAll}
            onCancelOrder={handleCancelRetailOrder}
            onRequestReturn={handleRequestReturn}
            onSavePrescription={handleSavePrescription}
            onDeletePrescription={handleDeletePrescription}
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
            onUpdateNotificationPreferences={
              demoCred
                ? async (prefs: NotificationPreferences) => {
                    showNotice(
                      lang === 'ar'
                        ? `تم تحديث التفضيلات (${prefs.whatsapp ? 'واتساب مفعّل' : 'داخل التطبيق فقط'})`
                        : `Notification channels updated (In-App: ${prefs.inApp ? 'On' : 'Off'}, WhatsApp: ${prefs.whatsapp ? 'On' : 'Off'}).`
                    );
                  }
                : async (prefs: NotificationPreferences) => {
                    if (!user) return;
                    await updateUserNotificationPreferences(user.uid, prefs);
                    setUser((prev) =>
                      prev ? { ...prev, notificationPreferences: prefs } : prev
                    );
                  }
            }
            onAnonymizeAccount={
              demoCred
                ? async () => {
                    setDemoPrescriptions((prev) =>
                      prev.filter((rx) => rx.customerId !== demoCred.uid)
                    );
                    setDemoCred(null);
                    showNotice(
                      lang === 'ar'
                        ? 'تم إخفاء بيانات الحساب التجريبي وحذف الوصفات الطبية.'
                        : 'Account anonymized and prescriptions erased under Jordan PDPL.'
                    );
                  }
                : async () => {
                    if (!user) return;
                    await anonymizeCustomerAccount(user.uid);
                    setPrescriptions([]);
                    await signOut(auth);
                    showNotice(
                      lang === 'ar'
                        ? 'تم إخفاء بيانات حسابك وحذف وصفاتك الطبية بنجاح.'
                        : 'Account anonymized and prescriptions erased under Jordan PDPL.'
                    );
                  }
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
              onClick={() => handleNavigateTab('catalog')}
              className="hover:text-[#0B4A6F] cursor-pointer"
            >
              {dict.navCatalog}
            </button>
            <button
              type="button"
              onClick={() => handleNavigateTab('opticians')}
              className="hover:text-[#0B4A6F] cursor-pointer"
            >
              {dict.navOpticians}
            </button>
            <button
              type="button"
              onClick={() => handleNavigateTab('portal')}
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
        </>
      )}

      {/* Product Detail Modal */}
      {selectedProduct && (
        <ProductDetailModal
          lang={lang}
          product={selectedProduct}
          shop={activeShopsList.find((s) => s.id === selectedProduct.shopId) || activeShopsList[0]}
          brand={brands.find((b) => b.id === selectedProduct.brandId)}
          attributeGroups={attributeGroups}
          attributes={attributes}
          prescriptions={scopedPrescriptions}
          reviews={activeReviewsList.filter((r) => r.productId === selectedProduct.id && r.isApproved)}
          isSignedIn={Boolean(effectiveUser)}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={handleAddToCart}
          onOpenShopPage={handleOpenShopPage}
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
                reviewType: 'product',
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
              reviewType: 'product',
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
                if (!isBusinessApproved(payload.shop)) {
                  throw new Error('This optical shop is not currently verified for new retail orders.');
                }
                for (const item of payload.items) {
                  const found = demoProducts.find((p) => p.id === item.productId);
                  if (found && found.stockQuantity < item.quantity) {
                    throw new Error(
                      `Insufficient stock for ${item.nameEn} (${found.stockQuantity} left).`
                    );
                  }
                }
                const nowIso = new Date().toISOString();
                const orderId = `ord_demo_${Date.now()}`;
                const orderNumber = `OA-2026-${Math.floor(1000 + Math.random() * 8999)}`;
                const invoiceNumber = `INV-JO-2026-${Math.floor(1000 + Math.random() * 8999)}`;
                const rawSubtotal = payload.items.reduce(
                  (sum, it) => sum + it.unitPrice * it.quantity,
                  0
                );
                const financials = computeOrderFinancials({
                  subtotal: rawSubtotal,
                  shippingCost: payload.shippingCost,
                  discountAmount: payload.discountAmount,
                  commissionRate: payload.shop.commissionRate || 10,
                });
                const fullAddress =
                  payload.customerAddress.trim() ||
                  (payload.structuredAddress
                    ? formatStructuredAddress(payload.structuredAddress, payload.orderLocale)
                    : '');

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
                  customerAddress: fullAddress,
                  structuredAddress: payload.structuredAddress,
                  orderLocale: payload.orderLocale || lang,
                  shippingMethod: payload.shippingMethod || `${payload.customerCity} Delivery`,
                  status: 'pending',
                  paymentMethod: payload.paymentMethod as PaymentMethod,
                  paymentStatus: 'pending',
                  currency: 'JOD',
                  subtotal: financials.subtotal,
                  discountAmount: financials.discountAmount,
                  promoCode: payload.promoCode,
                  taxRate: financials.taxRate,
                  taxableAmount: financials.taxableAmount,
                  taxAmount: financials.taxAmount,
                  shippingCost: financials.shippingCost,
                  totalAmount: financials.totalAmount,
                  commissionRate: financials.commissionRate,
                  commissionAmount: financials.commissionAmount,
                  idempotencyKey: payload.idempotencyKey,
                  prescriptionId: payload.prescriptionId,
                  prescriptionConsent: payload.prescriptionConsent,
                  statusHistory: [
                    {
                      id: `ev_demo_init_${Date.now()}`,
                      orderId,
                      toStatus: 'pending',
                      actorId: payload.customerId,
                      actorName: payload.customerName,
                      note: `Submitted via ${payload.paymentMethod.toUpperCase()}`,
                      createdAt: nowIso,
                    },
                  ],
                  notes: payload.notes,
                  createdAt: nowIso,
                };

                const newOrderItems: OrderItem[] = payload.items.map((it, idx) => ({
                  id: `itm_demo_${Date.now()}_${idx}`,
                  orderId,
                  customerId: payload.customerId,
                  shopOwnerId: payload.shop.ownerId,
                  productId: it.productId,
                  variantId: it.variantId,
                  productName: it.nameEn,
                  productNameEnSnapshot: it.nameEn,
                  productNameArSnapshot: it.nameAr,
                  brandSnapshot: it.brandName,
                  sku: it.sku,
                  quantity: it.quantity,
                  unitPrice: it.unitPrice,
                  totalPrice: roundJOD(it.unitPrice * it.quantity),
                  attributesSnapshot: it.attributesSnapshot,
                }));

                const newLedger: CommissionLedger = {
                  id: `led_demo_${Date.now()}`,
                  shopId: payload.shop.id,
                  shopOwnerId: payload.shop.ownerId,
                  customerId: payload.customerId,
                  orderId,
                  orderNumber,
                  orderTotal: financials.totalAmount,
                  commissionRate: financials.commissionRate,
                  commissionAmount: financials.commissionAmount,
                  status: 'pending',
                  periodMonth: '2026-12',
                };

                const newInvoice: Invoice = {
                  id: `inv_demo_${Date.now()}`,
                  invoiceNumber,
                  invoiceType: 'tax_invoice',
                  orderId,
                  orderNumber,
                  shopId: payload.shop.id,
                  shopOwnerId: payload.shop.ownerId,
                  customerId: payload.customerId,
                  sellerLegalName: payload.shop.legalNameEn || payload.shop.nameEn,
                  sellerRegistrationNumber: payload.shop.registrationNumber,
                  sellerTaxNumber: payload.shop.taxNumber,
                  sellerLicenseNumber: payload.shop.licenseNumber,
                  buyerName: payload.customerName,
                  buyerPhone: payload.customerPhone,
                  buyerAddress: `${fullAddress}, ${payload.customerCity}`,
                  currency: 'JOD',
                  subtotal: financials.subtotal,
                  discountAmount: financials.discountAmount,
                  taxableAmount: financials.taxableAmount,
                  taxRate: financials.taxRate,
                  taxAmount: financials.taxAmount,
                  shippingCost: financials.shippingCost,
                  totalAmount: financials.totalAmount,
                  jofotaraStatus: 'hook_ready_local',
                  issuedAt: nowIso,
                };

                const checkoutMovs: InventoryMovement[] = payload.items.map((it, idx) => {
                  const found = demoProducts.find((p) => p.id === it.productId);
                  const prevStock = found?.stockQuantity ?? it.quantity;
                  return {
                    id: `mov_demo_chk_${Date.now()}_${idx}`,
                    productId: it.productId,
                    productName: it.nameEn,
                    sku: it.sku,
                    shopId: payload.shop.id,
                    shopOwnerId: payload.shop.ownerId,
                    movementType: 'order_reserved',
                    quantityDelta: -it.quantity,
                    previousStock: prevStock,
                    newStock: Math.max(0, prevStock - it.quantity),
                    referenceId: orderId,
                    referenceNumber: orderNumber,
                    performedById: payload.customerId,
                    performedByName: payload.customerName,
                    notes: 'Reserved at retail checkout',
                    createdAt: nowIso,
                  };
                });

                setDemoProducts((prev) =>
                  prev.map((prod) => {
                    const orderedQty = payload.items
                      .filter((it) => it.productId === prod.id)
                      .reduce((sum, it) => sum + it.quantity, 0);
                    if (orderedQty <= 0) return prod;
                    return {
                      ...prod,
                      stockQuantity: Math.max(0, prod.stockQuantity - orderedQty),
                      soldCount: (prod.soldCount ?? 0) + orderedQty,
                    };
                  })
                );
                setDemoOrders((prev) => [newOrder, ...prev]);
                setDemoOrderItems((prev) => ({ ...prev, [orderId]: newOrderItems }));
                setDemoLedger((prev) => [newLedger, ...prev]);
                setDemoInvoices((prev) => [newInvoice, ...prev]);
                setDemoInventoryMovements((prev) => [...checkoutMovs, ...prev]);
                await pushDemoOrLiveNotification({
                  recipientUid: payload.shop.ownerId,
                  recipientBusinessId: payload.shop.id,
                  category: 'order',
                  titleEn: `New Retail Order ${orderNumber}`,
                  titleAr: `طلب تجزئة جديد ${orderNumber}`,
                  bodyEn: `${payload.customerName} placed a ${financials.totalAmount.toFixed(3)} JOD order.`,
                  bodyAr: `أرسل ${payload.customerName} طلباً بقيمة ${financials.totalAmount.toFixed(3)} د.أ.`,
                  relatedId: orderId,
                });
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
