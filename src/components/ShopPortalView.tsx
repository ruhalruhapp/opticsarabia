import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Database,
  Download,
  MessageCircle,
  Plus,
  Store,
  Trash2,
} from 'lucide-react';
import { t } from '../data/i18n.ts';
import { JORDAN_CITIES } from '../data/seedData.ts';
import {
  moderateReview,
  processRetailReturnRefund,
  recordVerificationEvent,
  registerShop,
  removeProduct,
  resolveDispute,
  sanitizeId,
  saveProduct,
  seedDatabaseToFirestore,
  submitBusinessDocument,
  updateLedgerStatus,
  updateOrderStatus,
  updatePayoutStatus,
  updateShopSettings,
} from '../services/firestoreService.ts';
import {
  AttributeGroup,
  AuditLog,
  B2BOrder,
  B2BOrderStatus,
  Brand,
  BusinessCapabilityType,
  BusinessDocument,
  BusinessMembership,
  BusinessPermissions,
  BusinessSubscription,
  BusinessVerificationEvent,
  Category,
  CommissionAdjustment,
  CommissionLedger,
  CommissionRule,
  Dispute,
  EyePowerMode,
  InventoryMovement,
  Language,
  OpticsAttribute,
  Order,
  OrderStatus,
  PaymentStatus,
  Payout,
  Product,
  ProductAttributesMap,
  ProductMaster,
  ProductType,
  ReturnRequest,
  Review,
  ShippingZone,
  Shop,
  SubscriptionPlan,
  UserProfile,
  VerificationStatus,
  WholesalePaymentRecord,
  WholesalePaymentStatus,
  WholesaleProduct,
} from '../types/optics.ts';
import {
  ADD_OPTIONS,
  AXIS_OPTIONS,
  CYLINDER_OPTIONS,
  formatProductEyePowerLabel,
  formatSideSummary,
  PD_OPTIONS,
  SPHERE_OPTIONS,
} from '../utils/eyePower.ts';
import {
  formatAmmanDateTime,
  formatJOD,
  getRetailStatusLabel,
  isBusinessApproved,
  roundJOD,
} from '../utils/jordanOptics.ts';
import { AdminEnterpriseSections } from './portal/AdminEnterpriseSections.tsx';
import { ShippingZonesEditor } from './portal/ShippingZonesEditor.tsx';
import { StaffPermissionsSection } from './portal/StaffPermissionsSection.tsx';
import { VerificationDocsSection } from './portal/VerificationDocsSection.tsx';
import { WholesaleSupplierSection } from './portal/WholesaleSupplierSection.tsx';

interface ShopPortalViewProps {
  lang: Language;
  user: UserProfile | null;
  userRole?: UserProfile['role'];
  isAdmin: boolean;
  ownerShops: Shop[];
  allShops: Shop[];
  categories: Category[];
  brands: Brand[];
  attributeGroups: AttributeGroup[];
  attributes: OpticsAttribute[];
  productMasters: ProductMaster[];
  portalProducts: Product[];
  portalOrders: Order[];
  ledgerEntries: CommissionLedger[];
  returns?: ReturnRequest[];
  commissionAdjustments?: CommissionAdjustment[];
  inventoryMovements?: InventoryMovement[];
  wholesaleOffers: WholesaleProduct[];
  b2bOrders: B2BOrder[];
  memberships: BusinessMembership[];
  businessDocs: BusinessDocument[];
  verificationEvents: BusinessVerificationEvent[];
  subscriptionPlans: SubscriptionPlan[];
  businessSubscriptions: BusinessSubscription[];
  auditLogs: AuditLog[];
  commissionRules?: CommissionRule[];
  payouts?: Payout[];
  disputes: Dispute[];
  adminReviews: Review[];
  onRequestSignIn: () => void;
  onOpenCredentials?: () => void;
  onRefreshAll: () => Promise<void>;
  onRegisterShop?: (
    shop: Omit<Shop, 'id' | 'isVerified' | 'isActive' | 'commissionRate' | 'ratingAvg' | 'ratingCount'>
  ) => Promise<string>;
  onSaveProduct?: (product: Product, isNew: boolean) => Promise<void>;
  onDeleteProduct?: (productId: string) => Promise<void>;
  onUpdateOrderStatus?: (
    orderId: string,
    updates: {
      status: OrderStatus;
      paymentStatus?: Order['paymentStatus'];
      trackingNumber?: string;
    }
  ) => Promise<void>;
  onProcessReturn?: (params: {
    returnReq: ReturnRequest;
    order: Order;
    shop: Shop;
    decision: 'approved' | 'rejected' | 'refunded';
    actorId: string;
    actorName: string;
    shopNotes?: string;
  }) => Promise<void>;
  onUpdateShopSettings?: (shopId: string, updates: Partial<Shop>) => Promise<void>;
  onUpdateLedgerStatus?: (
    ledgerId: string,
    status: 'pending' | 'invoiced' | 'settled'
  ) => Promise<void>;
  onSaveWholesaleOffer?: (offer: WholesaleProduct, isNew: boolean) => Promise<void>;
  onDeleteWholesaleOffer?: (offerId: string) => Promise<void>;
  onUpdateB2BOrderStatus?: (params: {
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
  onRecordB2BPayment?: (params: {
    order: B2BOrder;
    record: Omit<WholesalePaymentRecord, 'id' | 'wholesaleOrderId' | 'recordedAt'>;
    nextPaymentStatus: WholesalePaymentStatus;
  }) => Promise<void>;
  onSaveMembership?: (membership: BusinessMembership, isNew: boolean) => Promise<void>;
  onDeleteMembership?: (membershipId: string) => Promise<void>;
  onSubmitBusinessDoc?: (
    docData: Omit<BusinessDocument, 'id' | 'status' | 'createdAt'>
  ) => Promise<BusinessDocument>;
  onReviewBusinessDoc?: (
    docId: string,
    status: 'approved' | 'rejected',
    reviewedById: string,
    notes?: string
  ) => Promise<void>;
  onAddVerificationEvent?: (
    event: Omit<BusinessVerificationEvent, 'id' | 'createdAt'>
  ) => Promise<BusinessVerificationEvent>;
  onAssignSubscription?: (sub: BusinessSubscription) => Promise<void>;
  onSaveCommissionRule?: (rule: CommissionRule, isNew: boolean) => Promise<void>;
  onCreatePayout?: (payout: Payout) => Promise<void>;
  onUpdatePayoutStatus?: (
    payoutId: string,
    updates: { status: Payout['status']; method?: Payout['method']; reference?: string }
  ) => Promise<void>;
  onResolveDispute?: (
    disputeId: string,
    status: 'reviewing' | 'resolved',
    resolutionNote: string
  ) => Promise<void>;
  onModerateReview?: (reviewId: string, isApproved: boolean) => Promise<void>;
  onSeedCatalog?: () => Promise<void>;
}

type PortalTab =
  | 'overview'
  | 'products'
  | 'orders'
  | 'ledger'
  | 'wholesale_offers'
  | 'wholesale_orders'
  | 'staff'
  | 'verification'
  | 'settings'
  | 'admin';

export function ShopPortalView({
  lang,
  user,
  userRole,
  isAdmin,
  ownerShops,
  allShops,
  categories,
  brands,
  attributeGroups,
  attributes,
  productMasters,
  portalProducts,
  portalOrders,
  ledgerEntries,
  returns = [],
  commissionAdjustments = [],
  inventoryMovements = [],
  wholesaleOffers,
  b2bOrders,
  memberships,
  businessDocs,
  verificationEvents,
  subscriptionPlans,
  businessSubscriptions,
  auditLogs,
  commissionRules = [],
  payouts = [],
  disputes,
  adminReviews,
  onRequestSignIn,
  onOpenCredentials,
  onRefreshAll,
  onRegisterShop,
  onSaveProduct,
  onDeleteProduct,
  onUpdateOrderStatus,
  onProcessReturn,
  onUpdateShopSettings,
  onUpdateLedgerStatus,
  onSaveWholesaleOffer,
  onDeleteWholesaleOffer,
  onUpdateB2BOrderStatus,
  onRecordB2BPayment,
  onSaveMembership,
  onDeleteMembership,
  onSubmitBusinessDoc,
  onReviewBusinessDoc,
  onAddVerificationEvent,
  onAssignSubscription,
  onSaveCommissionRule,
  onCreatePayout,
  onUpdatePayoutStatus,
  onResolveDispute,
  onModerateReview,
  onSeedCatalog,
}: ShopPortalViewProps) {
  const dict = t(lang);
  const isSupport = userRole === 'support' && !isAdmin;
  const isStaff = (userRole === 'shop_staff' || userRole === 'supplier_staff') && !isAdmin;
  const availableShops = isAdmin || isSupport ? allShops : ownerShops;
  const [selectedShopId, setSelectedShopId] = useState<string>(availableShops[0]?.id || '');
  const activeShop = availableShops.find((s) => s.id === selectedShopId) || availableShops[0];

  const activeCapabilities: BusinessCapabilityType[] = activeShop?.capabilities?.length
    ? activeShop.capabilities
    : ['retail_shop'];
  const hasRetailCap = activeCapabilities.includes('retail_shop');
  const hasWholesaleCap = activeCapabilities.includes('wholesale_supplier');

  // Derive granular RBAC permissions from BusinessMembership or role
  const matchedMembership = activeShop
    ? memberships.find(
        (m) =>
          m.businessId === activeShop.id &&
          m.isActive &&
          (m.userId === user?.uid || m.userEmail.toLowerCase() === (user?.email || '').toLowerCase())
      )
    : undefined;

  const permissions: BusinessPermissions = isAdmin
    ? {
        manageCatalog: true,
        manageOrders: true,
        manageWholesale: true,
        manageStaff: true,
        viewFinance: true,
        manageSettings: true,
      }
    : isSupport
      ? {
          manageCatalog: false,
          manageOrders: false,
          manageWholesale: false,
          manageStaff: false,
          viewFinance: false,
          manageSettings: false,
        }
      : matchedMembership
        ? matchedMembership.permissions
        : userRole === 'shop_manager' || userRole === 'supplier_manager'
          ? {
              manageCatalog: true,
              manageOrders: true,
              manageWholesale: true,
              manageStaff: false,
              viewFinance: true,
              manageSettings: false,
            }
          : isStaff
            ? {
                manageCatalog: true,
                manageOrders: true,
                manageWholesale: false,
                manageStaff: false,
                viewFinance: false,
                manageSettings: false,
              }
            : {
                manageCatalog: true,
                manageOrders: true,
                manageWholesale: true,
                manageStaff: true,
                viewFinance: true,
                manageSettings: true,
              };

  const defaultTab: PortalTab =
    isAdmin || isSupport
      ? 'admin'
      : hasWholesaleCap && !hasRetailCap
        ? 'wholesale_orders'
        : 'overview';

  const [tab, setTab] = useState<PortalTab>(defaultTab);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Shop / Supplier Onboarding Form State (dual capability)
  const [showRegisterShop, setShowRegisterShop] = useState(false);
  const [newShopNameEn, setNewShopNameEn] = useState('');
  const [newShopNameAr, setNewShopNameAr] = useState('');
  const [newShopLegalEn, setNewShopLegalEn] = useState('');
  const [newShopCapabilities, setNewShopCapabilities] = useState<BusinessCapabilityType[]>([
    'retail_shop',
  ]);
  const [newShopCity, setNewShopCity] = useState('Amman');
  const [newShopWhatsapp, setNewShopWhatsapp] = useState('96279');
  const [newShopEmail, setNewShopEmail] = useState('');
  const [newShopCliq, setNewShopCliq] = useState('');
  const [newShopCrRef, setNewShopCrRef] = useState('');

  // Product Form State
  const [showProductForm, setShowProductForm] = useState(false);
  const [prodId, setProdId] = useState<string | null>(null);
  const [prodMasterId, setProdMasterId] = useState<string>('');
  const [prodSku, setProdSku] = useState('');
  const [prodBarcode, setProdBarcode] = useState('');
  const [prodUnit, setProdUnit] = useState('piece');
  const [prodType, setProdType] = useState<ProductType>('frame');
  const [prodRequiresRx, setProdRequiresRx] = useState(false);
  const [prodNameEn, setProdNameEn] = useState('');
  const [prodNameAr, setProdNameAr] = useState('');
  const [prodDescEn, setProdDescEn] = useState('');
  const [prodCategoryId, setProdCategoryId] = useState(categories[0]?.id || 'cat_eyeglasses');
  const [prodBrandId, setProdBrandId] = useState(brands[0]?.id || 'brand_amman_atelier');
  const [prodPrice, setProdPrice] = useState(120);
  const [prodStock, setProdStock] = useState(10);
  const [prodGender, setProdGender] = useState<'unisex' | 'women' | 'men' | 'kids'>('unisex');
  const [prodAttrs, setProdAttrs] = useState<ProductAttributesMap>({
    frame_material: 'acetate',
    frame_shape: 'cat_eye',
    rim_type: 'full_rim',
    lens_type: 'progressive',
    lens_coatings: ['anti_reflective'],
    lens_width_mm: 52,
    bridge_width_mm: 18,
    temple_length_mm: 145,
    polarized: false,
    eye_power_mode: 'plano_or_power',
    is_colored_lens: false,
    sphere_min: '-8.00',
    sphere_max: '+4.00',
    supports_astigmatism: true,
    supports_add: false,
  });

  // Order Tracking & Return Review State
  const [orderTrackingDrafts, setOrderTrackingDrafts] = useState<Record<string, string>>({});
  const [returnNotesDraft, setReturnNotesDraft] = useState<Record<string, string>>({});

  // Settings Draft State
  const [cliqAliasDraft, setCliqAliasDraft] = useState(activeShop?.cliqAlias || '');
  const [cliqIbanDraft, setCliqIbanDraft] = useState(activeShop?.cliqIban || '');
  const [bankDraft, setBankDraft] = useState(activeShop?.bankName || '');
  const [whatsappDraft, setWhatsappDraft] = useState(activeShop?.whatsapp || '');
  const [returnEnDraft, setReturnEnDraft] = useState(activeShop?.returnPolicyEn || '');
  const [thresholdDraft, setThresholdDraft] = useState(activeShop?.lowStockThreshold ?? 5);
  const [regNumberDraft, setRegNumberDraft] = useState(activeShop?.registrationNumber || '');
  const [taxNumberDraft, setTaxNumberDraft] = useState(activeShop?.taxNumber || '');
  const [licenseNumberDraft, setLicenseNumberDraft] = useState(activeShop?.licenseNumber || '');

  useEffect(() => {
    setTab(
      isAdmin || isSupport
        ? 'admin'
        : hasWholesaleCap && !hasRetailCap
          ? 'wholesale_orders'
          : 'overview'
    );
    setShowRegisterShop(false);
    setShowProductForm(false);
  }, [user?.uid, isAdmin, isSupport, isStaff]);

  useEffect(() => {
    if (activeShop) {
      setSelectedShopId(activeShop.id);
      setCliqAliasDraft(activeShop.cliqAlias || '');
      setCliqIbanDraft(activeShop.cliqIban || '');
      setBankDraft(activeShop.bankName || '');
      setWhatsappDraft(activeShop.whatsapp || '');
      setReturnEnDraft(activeShop.returnPolicyEn || '');
      setThresholdDraft(activeShop.lowStockThreshold ?? 5);
      setRegNumberDraft(activeShop.registrationNumber || '');
      setTaxNumberDraft(activeShop.taxNumber || '');
      setLicenseNumberDraft(activeShop.licenseNumber || '');
    }
  }, [activeShop?.id]);

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-8 py-16">
        <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-10 text-center space-y-4">
          <Store className="w-8 h-8 text-[#0B4A6F] mx-auto" />
          <h1 className="font-display text-3xl font-semibold text-[#0B4A6F]">{dict.portalTitle}</h1>
          <p className="text-sm text-zinc-700">
            {lang === 'ar'
              ? 'سجّل الدخول لإدارة مخزون المحل، الخصائص البصرية، الطلبات، سجل العمولات، أو تسجيل محل جديد.'
              : 'Sign in with Google or choose a sample role in Test Credentials to inspect the Admin Console, Shop Owner Portal, or Shop Staff workflow.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onRequestSignIn}
              className="px-6 py-2.5 rounded-lg bg-[#FF6845] text-[#111315] text-sm font-semibold hover:bg-[#F25430] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {dict.signIn}
            </button>
            {onOpenCredentials && (
              <button
                type="button"
                onClick={onOpenCredentials}
                className="px-5 py-2.5 rounded-lg border border-zinc-200 bg-white text-[#0B4A6F] text-sm font-semibold hover:bg-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {dict.sampleAccess}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const runAction = async (label: string, fn: () => Promise<void>) => {
    setErrorMsg(null);
    setBusyMsg(label);
    try {
      await fn();
      await onRefreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setBusyMsg(null);
    }
  };

  const handleCreateShop = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug =
      newShopNameEn
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || `shop-${Date.now()}`;
    const caps: BusinessCapabilityType[] =
      newShopCapabilities.length > 0 ? newShopCapabilities : ['retail_shop'];

    await runAction('Registering business...', async () => {
      const doRegister = onRegisterShop ?? registerShop;
      const id = await doRegister({
        slug,
        ownerId: user.uid,
        capabilities: caps,
        legalNameEn: newShopLegalEn.trim() || newShopNameEn.trim(),
        tradeNameEn: newShopNameEn.trim(),
        nameEn: newShopNameEn.trim(),
        nameAr: newShopNameAr.trim() || newShopNameEn.trim(),
        city: newShopCity,
        whatsapp: newShopWhatsapp.trim(),
        email: newShopEmail.trim() || user.email,
        cliqAlias: newShopCliq.trim() || undefined,
        verificationStatus: 'pending',
        subscriptionPlan: 'basic',
        lowStockThreshold: 5,
        shippingZones: [
          {
            id: 'z_local',
            name: `${newShopCity} Local`,
            cities: [newShopCity],
            price: 2.0,
            estimatedDaysMin: 1,
            estimatedDaysMax: 1,
          },
          {
            id: 'z_jordan',
            name: 'All Jordan',
            cities: JORDAN_CITIES.filter((c) => c !== newShopCity),
            price: 4.0,
            estimatedDaysMin: 2,
            estimatedDaysMax: 3,
          },
        ],
      });

      if (newShopCrRef.trim()) {
        await (onSubmitBusinessDoc ?? submitBusinessDocument)({
          businessId: id,
          documentType: 'commercial_registration',
          fileName: `CR_${slug}.pdf`,
          fileUrl: `https://docs.opticsarabia.jo/kyc/${slug}-cr.pdf`,
          referenceNumber: newShopCrRef.trim(),
          uploadedById: user.uid,
          uploadedByName: user.fullName,
          notes: 'Submitted during business onboarding.',
        });
      }
      await (onAddVerificationEvent ?? recordVerificationEvent)({
        businessId: id,
        eventType: 'application_submitted',
        toStatus: 'pending',
        performedBy: user.uid,
        performedByName: user.fullName,
        notes: `New ${caps.join(' + ')} onboarding submitted.`,
      });

      setSelectedShopId(id);
      setShowRegisterShop(false);
    });
  };

  const isAccessoryCategory = prodCategoryId === 'cat_accessories';
  const isContactLensCategory = prodCategoryId === 'cat_contact_lenses';
  const isColoredLens = isContactLensCategory && Boolean(prodAttrs.is_colored_lens);
  const eyePowerApplicableInForm = !isAccessoryCategory && !isColoredLens;
  const formEyePowerMode: EyePowerMode = eyePowerApplicableInForm
    ? (prodAttrs.eye_power_mode as EyePowerMode) ||
      (prodCategoryId === 'cat_prescription_lenses' ? 'power' : 'plano_or_power')
    : 'none';
  const showOdOsEntry =
    eyePowerApplicableInForm &&
    (formEyePowerMode === 'power' || formEyePowerMode === 'plano_or_power');

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShop || !permissions.manageCatalog) {
      setErrorMsg('You do not have catalog management permissions for this business.');
      return;
    }
    const isNew = !prodId;
    if (isNew && activePlan && activeSkuCount >= activePlan.maxProducts) {
      setErrorMsg(
        lang === 'ar'
          ? `تم بلوغ الحد الأقصى للمنتجات (${activePlan.maxProducts} SKU) في خطة ${activeShop.subscriptionPlan}. يرجى الترقية.`
          : `Catalog SKU limit reached (${activeSkuCount}/${activePlan.maxProducts}) on your ${activeShop.subscriptionPlan} plan. Upgrade subscription to add more SKUs.`
      );
      return;
    }
    const id = prodId || sanitizeId(`prod_${activeShop.id}_${Date.now().toString(36)}`);

    const sanitizedAttrs: ProductAttributesMap = { ...prodAttrs };
    if (isAccessoryCategory || isColoredLens) {
      sanitizedAttrs.eye_power_mode = 'none';
      if (!isContactLensCategory) {
        delete sanitizedAttrs.is_colored_lens;
      }
      delete sanitizedAttrs.sphere_min;
      delete sanitizedAttrs.sphere_max;
      delete sanitizedAttrs.supports_astigmatism;
      delete sanitizedAttrs.supports_add;
      delete sanitizedAttrs.od_sphere;
      delete sanitizedAttrs.od_cylinder;
      delete sanitizedAttrs.od_axis;
      delete sanitizedAttrs.od_add;
      delete sanitizedAttrs.os_sphere;
      delete sanitizedAttrs.os_cylinder;
      delete sanitizedAttrs.os_axis;
      delete sanitizedAttrs.os_add;
      delete sanitizedAttrs.pd_mm;
    } else {
      sanitizedAttrs.eye_power_mode = formEyePowerMode;
      if (formEyePowerMode === 'plano') {
        delete sanitizedAttrs.sphere_min;
        delete sanitizedAttrs.sphere_max;
        delete sanitizedAttrs.supports_astigmatism;
        delete sanitizedAttrs.supports_add;
        delete sanitizedAttrs.od_sphere;
        delete sanitizedAttrs.od_cylinder;
        delete sanitizedAttrs.od_axis;
        delete sanitizedAttrs.od_add;
        delete sanitizedAttrs.os_sphere;
        delete sanitizedAttrs.os_cylinder;
        delete sanitizedAttrs.os_axis;
        delete sanitizedAttrs.os_add;
        delete sanitizedAttrs.pd_mm;
      }
    }

    await runAction('Saving product...', async () => {
      const doSave = onSaveProduct ?? saveProduct;
      await doSave(
        {
          id,
          shopId: activeShop.id,
          shopOwnerId: activeShop.ownerId,
          productMasterId: prodMasterId || undefined,
          categoryId: prodCategoryId,
          brandId: prodBrandId,
          productType: prodType,
          requiresPrescription: prodRequiresRx || formEyePowerMode === 'power',
          sku: prodSku.trim() || `SKU-${Date.now().toString().slice(-4)}`,
          barcode: prodBarcode.trim() || undefined,
          unitOfMeasure: prodUnit.trim() || 'piece',
          nameEn: prodNameEn.trim(),
          nameAr: prodNameAr.trim() || prodNameEn.trim(),
          descriptionEn: prodDescEn.trim() || undefined,
          basePrice: Number(prodPrice),
          isActive: true,
          isFeatured: false,
          stockQuantity: Number(prodStock),
          gender: prodGender,
          imageUrl: '/src/assets/images/product_cateye_acetate_1796152062650.jpg',
          coatingTags: sanitizedAttrs.lens_coatings || [],
          attributes: sanitizedAttrs,
        },
        isNew
      );
      setShowProductForm(false);
      setProdId(null);
      setProdMasterId('');
    });
  };

  const openEditProduct = (p: Product) => {
    setProdId(p.id);
    setProdMasterId(p.productMasterId || '');
    setProdSku(p.sku);
    setProdBarcode(p.barcode || '');
    setProdUnit(p.unitOfMeasure || 'piece');
    setProdType(p.productType || 'frame');
    setProdRequiresRx(Boolean(p.requiresPrescription));
    setProdNameEn(p.nameEn);
    setProdNameAr(p.nameAr);
    setProdDescEn(p.descriptionEn || '');
    setProdCategoryId(p.categoryId);
    setProdBrandId(p.brandId);
    setProdPrice(p.basePrice);
    setProdStock(p.stockQuantity);
    setProdGender(p.gender || 'unisex');
    setProdAttrs(p.attributes || {});
    setShowProductForm(true);
  };

  const shopProducts = activeShop
    ? portalProducts.filter((p) => p.shopId === activeShop.id)
    : [];
  const activeSkuCount = shopProducts.filter((p) => !p.deletedAt).length;
  const activePlan = activeShop
    ? subscriptionPlans.find((pl) => pl.code === activeShop.subscriptionPlan)
    : undefined;
  const shopOrders = activeShop
    ? portalOrders.filter((o) => o.shopId === activeShop.id)
    : [];
  const shopLedger = activeShop
    ? ledgerEntries.filter((l) => l.shopId === activeShop.id)
    : [];
  const shopPayouts = activeShop
    ? payouts.filter((p) => p.businessId === activeShop.id)
    : [];
  const shopAdjustments = activeShop
    ? commissionAdjustments.filter((a) => a.shopId === activeShop.id)
    : [];
  const shopReturns = activeShop
    ? returns.filter((r) => r.shopId === activeShop.id)
    : [];
  const shopMovements = activeShop
    ? inventoryMovements.filter((m) => m.shopId === activeShop.id)
    : [];
  const supplierOffers = activeShop
    ? wholesaleOffers.filter(
        (w) =>
          w.supplierBusinessId === activeShop.id ||
          w.supplierOwnerId === activeShop.ownerId
      )
    : [];
  const supplierIncomingOrders = activeShop
    ? b2bOrders.filter(
        (o) =>
          o.supplierBusinessId === activeShop.id ||
          o.supplierOwnerId === activeShop.ownerId
      )
    : [];
  const shopMemberships = activeShop
    ? memberships.filter((m) => m.businessId === activeShop.id)
    : [];
  const shopDocs = activeShop
    ? businessDocs.filter((d) => d.businessId === activeShop.id)
    : [];
  const shopVerEvents = activeShop
    ? verificationEvents.filter((ev) => ev.businessId === activeShop.id)
    : [];

  const shopGmv = shopOrders
    .filter((o) => o.status !== 'cancelled' && o.status !== 'refunded')
    .reduce((acc, o) => acc + o.totalAmount, 0);
  const shopGrossCommission = shopLedger.reduce((acc, l) => acc + l.commissionAmount, 0);
  const shopAdjustmentTotal = shopAdjustments.reduce((acc, a) => acc + a.adjustmentAmount, 0);
  const shopCommissionTotal = roundJOD(shopGrossCommission + shopAdjustmentTotal);
  const lowStockCount = shopProducts.filter(
    (p) => !p.deletedAt && p.stockQuantity <= (activeShop?.lowStockThreshold ?? 5)
  ).length;

  const platformGmv = ledgerEntries.reduce((acc, l) => acc + l.orderTotal, 0);
  const platformCommission = roundJOD(
    ledgerEntries.reduce((acc, l) => acc + l.commissionAmount, 0) +
      commissionAdjustments.reduce((acc, a) => acc + a.adjustmentAmount, 0)
  );

  const portalTabs: { id: PortalTab; label: string }[] = [
    ...(activeShop && !isSupport
      ? [
          { id: 'overview' as PortalTab, label: lang === 'ar' ? 'نظرة عامة' : 'Overview' },
          ...(hasRetailCap && permissions.manageCatalog
            ? [
                {
                  id: 'products' as PortalTab,
                  label: lang === 'ar' ? 'المنتجات والخصائص' : 'Products & Attributes',
                },
              ]
            : []),
          ...(hasRetailCap && permissions.manageOrders
            ? [{ id: 'orders' as PortalTab, label: lang === 'ar' ? 'الطلبات' : 'Retail Orders' }]
            : []),
          ...(hasRetailCap && permissions.viewFinance
            ? [
                {
                  id: 'ledger' as PortalTab,
                  label: lang === 'ar' ? 'سجل العمولات' : 'Commission Ledger',
                },
              ]
            : []),
          ...(hasWholesaleCap && permissions.manageWholesale
            ? [
                { id: 'wholesale_offers' as PortalTab, label: dict.wholesaleCatalogTab },
                { id: 'wholesale_orders' as PortalTab, label: dict.wholesaleOrdersTab },
              ]
            : []),
          ...(permissions.manageStaff || isAdmin
            ? [{ id: 'staff' as PortalTab, label: dict.staffTab }]
            : []),
          ...(permissions.manageSettings || isAdmin
            ? [
                { id: 'verification' as PortalTab, label: dict.verificationTab },
                {
                  id: 'settings' as PortalTab,
                  label: lang === 'ar' ? 'الإعدادات والشحن' : 'Settings & Zones',
                },
              ]
            : []),
        ]
      : []),
    ...(isAdmin || isSupport
      ? [
          {
            id: 'admin' as PortalTab,
            label: isSupport
              ? lang === 'ar'
                ? 'مركز الدعم والتدقيق'
                : 'Support & Audit Console'
              : lang === 'ar'
                ? 'إدارة المنصة'
                : 'Admin Console',
          },
        ]
      : []),
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-10 space-y-8">
      {/* Workspace Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-zinc-200">
        <div>
          <p className="text-xs font-semibold text-[#0B4A6F] mb-1">
            {isAdmin
              ? dict.adminBadge
              : isSupport
                ? dict.supportBadge
                : isStaff
                  ? lang === 'ar'
                    ? 'حساب موظف (صلاحيات تشغيلية)'
                    : 'Business Staff Console (RBAC Controlled)'
                  : hasWholesaleCap && !hasRetailCap
                    ? dict.verifiedSupplier
                    : lang === 'ar'
                      ? 'بوابة التاجر والمورد'
                      : 'Multi-Tenant Vendor & Supplier Console'}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#0B4A6F]">
            {activeShop
              ? lang === 'ar'
                ? activeShop.nameAr
                : activeShop.nameEn
              : dict.portalTitle}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {availableShops.length > 0 && !isSupport && (
            <select
              value={activeShop?.id || ''}
              onChange={(e) => {
                const s = availableShops.find((x) => x.id === e.target.value);
                setSelectedShopId(e.target.value);
                if (s) {
                  setCliqAliasDraft(s.cliqAlias || '');
                  setCliqIbanDraft(s.cliqIban || '');
                  setBankDraft(s.bankName || '');
                  setWhatsappDraft(s.whatsapp || '');
                  setReturnEnDraft(s.returnPolicyEn || '');
                  setThresholdDraft(s.lowStockThreshold ?? 5);
                }
              }}
              className="px-3.5 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-medium text-zinc-900"
            >
              {availableShops.map((s) => (
                <option key={s.id} value={s.id}>
                  {lang === 'ar' ? s.nameAr : s.nameEn} ({s.city})
                </option>
              ))}
            </select>
          )}
          {!isStaff && !isSupport && (
            <button
              type="button"
              onClick={() => setShowRegisterShop((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-[#0B4A6F] hover:bg-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#FF6845]" />
              <span>
                {lang === 'ar' ? 'تسجيل نشاط تجاري جديد' : 'Onboard Shop / Supplier'}
              </span>
            </button>
          )}
        </div>
      </div>

      {busyMsg && (
        <div className="border border-zinc-200 bg-zinc-50 rounded-lg p-3 text-xs text-[#0B4A6F] font-medium">
          {busyMsg}
        </div>
      )}
      {errorMsg && (
        <div className="border border-red-200 bg-red-50 rounded-lg p-3 text-xs text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Dual-Capability Business Registration Form */}
      {!isStaff && !isSupport && (showRegisterShop || availableShops.length === 0) && (
        <form
          onSubmit={handleCreateShop}
          className="bg-zinc-50 border border-zinc-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#0B4A6F]">
              {lang === 'ar'
                ? 'طلب تسجيل محل بصريات أو مورد جملة في الأردن'
                : 'Onboard Optical Business (Retail Shop / Wholesale Supplier · KYC)'}
            </h2>
            <div className="flex items-center gap-4 text-xs">
              {(['retail_shop', 'wholesale_supplier'] as BusinessCapabilityType[]).map((cap) => (
                <label key={cap} className="flex items-center gap-1.5 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newShopCapabilities.includes(cap)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setNewShopCapabilities((prev) =>
                          prev.includes(cap) ? prev : [...prev, cap]
                        );
                      } else {
                        setNewShopCapabilities((prev) => prev.filter((c) => c !== cap));
                      }
                    }}
                  />
                  <span>
                    {cap === 'retail_shop'
                      ? lang === 'ar'
                        ? 'محل تجزئة (Retail Shop)'
                        : 'Retail Shop'
                      : lang === 'ar'
                        ? 'مورد جملة (Wholesale Supplier)'
                        : 'Wholesale Supplier'}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              type="text"
              required
              value={newShopNameEn}
              onChange={(e) => setNewShopNameEn(e.target.value)}
              placeholder="Trade Name (English)"
              className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
            />
            <input
              type="text"
              required
              value={newShopNameAr}
              onChange={(e) => setNewShopNameAr(e.target.value)}
              placeholder="الاسم التجاري (بالعربية)"
              className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
            />
            <input
              type="text"
              value={newShopLegalEn}
              onChange={(e) => setNewShopLegalEn(e.target.value)}
              placeholder="Legal Entity Name (e.g. ... Co. LLC)"
              className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
            />
            <select
              value={newShopCity}
              onChange={(e) => setNewShopCity(e.target.value)}
              className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
            >
              {JORDAN_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={newShopWhatsapp}
              onChange={(e) => setNewShopWhatsapp(e.target.value)}
              placeholder="WhatsApp (e.g. 962791234567)"
              className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
            />
            <input
              type="email"
              required
              value={newShopEmail}
              onChange={(e) => setNewShopEmail(e.target.value)}
              placeholder="Business Email"
              className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
            />
            <input
              type="text"
              value={newShopCliq}
              onChange={(e) => setNewShopCliq(e.target.value)}
              placeholder="CliQ Alias (optional)"
              className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
            />
            <input
              type="text"
              value={newShopCrRef}
              onChange={(e) => setNewShopCrRef(e.target.value)}
              placeholder="Commercial Reg / Syndicate # (optional)"
              className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono md:col-span-2"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] cursor-pointer"
          >
            {lang === 'ar' ? 'إرسال طلب التوثيق' : 'Submit Business for KYC Verification'}
          </button>
        </form>
      )}

      {/* Navigation Tabs */}
      {(activeShop || isAdmin || isSupport) && (
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-zinc-100 border border-zinc-200 rounded-lg w-fit">
          {portalTabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'bg-[#0B4A6F] text-white shadow-xs'
                  : 'text-zinc-700 hover:text-[#0B4A6F]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* TAB: OVERVIEW */}
      {tab === 'overview' && activeShop && (
        <div className="space-y-6">
          <div
            className={`grid grid-cols-2 ${!permissions.viewFinance ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-4`}
          >
            <div className="bg-white border border-zinc-200 rounded-xl p-5">
              <p className="text-xs text-zinc-600">
                {hasWholesaleCap && !hasRetailCap ? 'Wholesale B2B Volume' : 'Retail Shop GMV'}
              </p>
              <p className="font-mono text-2xl font-semibold text-[#0B4A6F] mt-1 tabular-nums">
                {(hasWholesaleCap && !hasRetailCap
                  ? supplierIncomingOrders.reduce((sum, o) => sum + o.totalAmount, 0)
                  : shopGmv
                ).toFixed(3)}{' '}
                {dict.jod}
              </p>
            </div>
            {permissions.viewFinance && hasRetailCap && (
              <div className="bg-white border border-zinc-200 rounded-xl p-5">
                <p className="text-xs text-zinc-600">
                  Commission ({activeShop.commissionRate}%)
                </p>
                <p className="font-mono text-2xl font-semibold text-zinc-900 mt-1 tabular-nums">
                  {shopCommissionTotal.toFixed(3)} {dict.jod}
                </p>
              </div>
            )}
            <div className="bg-white border border-zinc-200 rounded-xl p-5">
              <p className="text-xs text-zinc-600">
                {hasWholesaleCap && !hasRetailCap ? 'Incoming B2B Orders' : 'Orders Routed'}
              </p>
              <p className="font-mono text-2xl font-semibold text-zinc-900 mt-1 tabular-nums">
                {hasWholesaleCap && !hasRetailCap
                  ? supplierIncomingOrders.length
                  : shopOrders.length}
              </p>
            </div>
            <div className="bg-white border border-zinc-200 rounded-xl p-5">
              <p className="text-xs text-zinc-600">
                {hasWholesaleCap && !hasRetailCap ? 'Published Wholesale Offers' : 'Low Stock Alerts'}
              </p>
              <p className="font-mono text-2xl font-semibold text-[#FF6845] mt-1 tabular-nums">
                {hasWholesaleCap && !hasRetailCap ? supplierOffers.length : lowStockCount}
              </p>
            </div>
          </div>

          <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs space-y-1">
              <p className="font-semibold text-zinc-900">
                Verification Status:{' '}
                <span className={isBusinessApproved(activeShop) ? 'text-[#0B4A6F]' : 'text-[#FF6845]'}>
                  {isBusinessApproved(activeShop)
                    ? 'Verified Trade Partner'
                    : `Status: ${activeShop.verificationStatus || 'pending'}`}
                </span>
                {' · '}
                Capabilities: <span className="font-mono">{activeCapabilities.join(' + ')}</span>
              </p>
              {!isBusinessApproved(activeShop) && (
                <p className="text-amber-800 font-medium">
                  {lang === 'ar'
                    ? 'النشاط التجاري غير معتمد حالياً أو موقوف مؤقتاً — تم إيقاف استقبال طلبات التجزئة أو الجملة حتى اعتماد الإدارة.'
                    : 'Business pending verification or suspended — new retail checkouts and wholesale offers are paused.'}
                </p>
              )}
              <p className="text-zinc-600">
                {isStaff ? (
                  <span>Role: Business Staff (Catalog &amp; Order Execution)</span>
                ) : (
                  <>
                    Plan: <span className="uppercase font-mono">{activeShop.subscriptionPlan}</span>{' '}
                    · CliQ: <span className="font-mono">{activeShop.cliqAlias || 'Not configured'}</span>
                    {activeShop.registrationNumber ? ` · CR: ${activeShop.registrationNumber}` : ''}
                    {activeShop.taxNumber ? ` · Tax: ${activeShop.taxNumber}` : ''}
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB: PRODUCTS & NORMALIZED ATTRIBUTES */}
      {tab === 'products' && activeShop && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#0B4A6F]">
              {lang === 'ar' ? 'منتجات المحل' : 'Shop Products'} ({shopProducts.length})
            </h2>
            <button
              type="button"
              onClick={() => {
                setProdId(null);
                setProdSku('');
                setProdBarcode('');
                setProdUnit('piece');
                setProdType('frame');
                setProdRequiresRx(false);
                setProdNameEn('');
                setProdNameAr('');
                setProdDescEn('');
                setProdCategoryId(categories[0]?.id || 'cat_eyeglasses');
                setProdAttrs({
                  frame_material: 'acetate',
                  frame_shape: 'cat_eye',
                  rim_type: 'full_rim',
                  lens_type: 'progressive',
                  lens_coatings: ['anti_reflective'],
                  lens_width_mm: 52,
                  bridge_width_mm: 18,
                  temple_length_mm: 145,
                  polarized: false,
                  eye_power_mode: 'plano_or_power',
                  is_colored_lens: false,
                  sphere_min: '-8.00',
                  sphere_max: '+4.00',
                  supports_astigmatism: true,
                  supports_add: false,
                });
                setShowProductForm((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'إضافة منتج بصري' : 'Add Optical Product'}</span>
            </button>
          </div>

          {showProductForm && (
            <form
              onSubmit={handleSaveProduct}
              className="bg-zinc-50 border border-zinc-200 rounded-xl p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-[#0B4A6F]">
                  {prodId ? 'Edit Optical Product' : 'Create Optical Product with Normalized Attributes'}
                </h3>
                {productMasters.length > 0 && (
                  <select
                    value={prodMasterId}
                    onChange={(e) => {
                      const mid = e.target.value;
                      setProdMasterId(mid);
                      const pm = productMasters.find((m) => m.id === mid);
                      if (pm) {
                        setProdCategoryId(pm.categoryId);
                        setProdBrandId(pm.brandId);
                        if (!prodNameEn) setProdNameEn(pm.nameEn);
                        if (!prodNameAr) setProdNameAr(pm.nameAr);
                        if (!prodSku) setProdSku(pm.modelCode);
                        if (pm.attributes) {
                          setProdAttrs((prev) => ({ ...prev, ...pm.attributes }));
                        }
                      }
                    }}
                    className="px-3 py-1.5 bg-white border border-zinc-200 rounded-lg text-xs"
                  >
                    <option value="">
                      {lang === 'ar'
                        ? 'اختيار نموذج منتج قياسي (ProductMaster)...'
                        : 'Apply ProductMaster Template (Optional)...'}
                    </option>
                    {productMasters.map((pm) => (
                      <option key={pm.id} value={pm.id}>
                        {pm.modelCode} — {lang === 'ar' ? pm.nameAr : pm.nameEn}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <input
                  type="text"
                  required
                  value={prodNameEn}
                  onChange={(e) => setProdNameEn(e.target.value)}
                  placeholder="Product Name (English)"
                  className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
                />
                <input
                  type="text"
                  required
                  value={prodNameAr}
                  onChange={(e) => setProdNameAr(e.target.value)}
                  placeholder="اسم المنتج (بالعربية)"
                  className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
                />
                <input
                  type="text"
                  required
                  value={prodSku}
                  onChange={(e) => setProdSku(e.target.value)}
                  placeholder="SKU (e.g. OA-CE-5218)"
                  className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                />
                <select
                  value={prodCategoryId}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    setProdCategoryId(nextCat);
                    setProdAttrs((prev) => {
                      if (nextCat === 'cat_accessories') {
                        return { ...prev, eye_power_mode: 'none', is_colored_lens: false };
                      }
                      if (nextCat === 'cat_contact_lenses') {
                        const colored = Boolean(prev.is_colored_lens);
                        return {
                          ...prev,
                          eye_power_mode: colored ? 'none' : 'plano_or_power',
                        };
                      }
                      if (nextCat === 'cat_prescription_lenses') {
                        return {
                          ...prev,
                          is_colored_lens: false,
                          eye_power_mode: 'power',
                        };
                      }
                      return {
                        ...prev,
                        is_colored_lens: false,
                        eye_power_mode:
                          prev.eye_power_mode && prev.eye_power_mode !== 'none'
                            ? prev.eye_power_mode
                            : 'plano_or_power',
                      };
                    });
                  }}
                  className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameEn}
                    </option>
                  ))}
                </select>
                <select
                  value={prodBrandId}
                  onChange={(e) => setProdBrandId(e.target.value)}
                  className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
                >
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <select
                  value={prodGender}
                  onChange={(e) =>
                    setProdGender(e.target.value as 'unisex' | 'women' | 'men' | 'kids')
                  }
                  className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
                >
                  <option value="unisex">Unisex</option>
                  <option value="women">Women</option>
                  <option value="men">Men</option>
                  <option value="kids">Kids</option>
                </select>
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">Price (JOD)</label>
                  <input
                    type="number"
                    step="0.001"
                    min={0}
                    required
                    value={prodPrice}
                    onChange={(e) => setProdPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">Stock Quantity</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={prodStock}
                    onChange={(e) => setProdStock(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                  />
                </div>
                <input
                  type="text"
                  value={prodDescEn}
                  onChange={(e) => setProdDescEn(e.target.value)}
                  placeholder="Description (English)"
                  className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
                />
                <input
                  type="text"
                  value={prodBarcode}
                  onChange={(e) => setProdBarcode(e.target.value)}
                  placeholder="GTIN / Barcode (e.g. 625100100101)"
                  className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                />
                <select
                  value={prodType}
                  onChange={(e) => setProdType(e.target.value as ProductType)}
                  className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
                >
                  <option value="frame">Type: Frame / Eyeglasses</option>
                  <option value="sunglasses">Type: Sunglasses</option>
                  <option value="contact_lens">Type: Contact Lens</option>
                  <option value="lens">Type: Prescription Lens</option>
                  <option value="reader">Type: Reading Glasses</option>
                  <option value="accessory">Type: Accessory</option>
                  <option value="case">Type: Case</option>
                  <option value="solution">Type: Lens Solution</option>
                  <option value="service">Type: Optical Service</option>
                </select>
                <div className="flex items-center gap-3">
                  <input
                    type="text"
                    value={prodUnit}
                    onChange={(e) => setProdUnit(e.target.value)}
                    placeholder="Unit (piece / box / pair)"
                    className="w-28 px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
                  />
                  <label className="flex items-center gap-1.5 text-xs text-zinc-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prodRequiresRx}
                      onChange={(e) => setProdRequiresRx(e.target.checked)}
                    />
                    <span>Requires Rx</span>
                  </label>
                </div>
              </div>

              {/* Eye Power & Prescription Data Entry (Hidden for Accessories & Colored Contact Lenses) */}
              {(isContactLensCategory || eyePowerApplicableInForm) && (
                <div className="pt-4 border-t border-zinc-200 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs font-semibold text-[#0B4A6F]">
                      {lang === 'ar'
                        ? 'إعدادات درجة النظر (بلانو / وصفة طبية للعينين)'
                        : 'Eye Power Configuration (Plano vs. Power · Right OD / Left OS)'}
                    </p>
                    {isContactLensCategory && (
                      <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(prodAttrs.is_colored_lens)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setProdAttrs((prev) => ({
                              ...prev,
                              is_colored_lens: checked,
                              eye_power_mode: checked ? 'none' : 'plano_or_power',
                            }));
                          }}
                          className="rounded border-zinc-300 text-[#0B4A6F]"
                        />
                        <span>
                          {lang === 'ar'
                            ? 'عدسات لاصقة ملونة (تجميلية بدون درجة نظر)'
                            : 'Cosmetic Colored Contact Lenses (No Eye Power Needed)'}
                        </span>
                      </label>
                    )}
                  </div>

                  {eyePowerApplicableInForm && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {(
                          [
                            ['plano', dict.planoLabel],
                            ['power', dict.powerLabel],
                            [
                              'plano_or_power',
                              lang === 'ar' ? 'بلانو أو بدرجة نظر' : 'Plano or Power',
                            ],
                          ] as [EyePowerMode, string][]
                        ).map(([modeVal, label]) => (
                          <button
                            key={modeVal}
                            type="button"
                            onClick={() =>
                              setProdAttrs((prev) => ({ ...prev, eye_power_mode: modeVal }))
                            }
                            className={`px-3 py-2.5 rounded-lg border text-xs font-semibold text-start transition-colors cursor-pointer ${
                              formEyePowerMode === modeVal
                                ? 'border-[#0B4A6F] bg-[#0B4A6F] text-white'
                                : 'border-zinc-200 bg-white text-zinc-700 hover:border-[#0B4A6F]/50'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      {showOdOsEntry && (
                        <div className="bg-white border border-zinc-200 rounded-xl p-4 space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                            <div>
                              <label className="block text-[11px] text-zinc-600 mb-1">
                                {lang === 'ar' ? 'أدنى درجة Sphere' : 'Min Sphere Range'}
                              </label>
                              <select
                                value={(prodAttrs.sphere_min as string) || '-8.00'}
                                onChange={(e) =>
                                  setProdAttrs({ ...prodAttrs, sphere_min: e.target.value })
                                }
                                className="w-full px-2.5 py-1.5 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                              >
                                {SPHERE_OPTIONS.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] text-zinc-600 mb-1">
                                {lang === 'ar' ? 'أعلى درجة Sphere' : 'Max Sphere Range'}
                              </label>
                              <select
                                value={(prodAttrs.sphere_max as string) || '+4.00'}
                                onChange={(e) =>
                                  setProdAttrs({ ...prodAttrs, sphere_max: e.target.value })
                                }
                                className="w-full px-2.5 py-1.5 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                              >
                                {SPHERE_OPTIONS.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <label className="flex items-center gap-2 text-xs text-zinc-700 py-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={prodAttrs.supports_astigmatism !== false}
                                onChange={(e) =>
                                  setProdAttrs({
                                    ...prodAttrs,
                                    supports_astigmatism: e.target.checked,
                                  })
                                }
                              />
                              <span>
                                {lang === 'ar' ? 'يدعم الانحراف (CYL / Axis)' : 'Supports CYL & Axis'}
                              </span>
                            </label>
                            <label className="flex items-center gap-2 text-xs text-zinc-700 py-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(prodAttrs.supports_add)}
                                onChange={(e) =>
                                  setProdAttrs({ ...prodAttrs, supports_add: e.target.checked })
                                }
                              />
                              <span>{lang === 'ar' ? 'يدعم القراءة (ADD)' : 'Supports ADD'}</span>
                            </label>
                          </div>

                          {/* Right Eye (OD) & Left Eye (OS) Stock / Order Power Entry */}
                          <div className="pt-3 border-t border-zinc-200 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-zinc-800">
                                {lang === 'ar'
                                  ? 'إدخال درجة العين اليمنى (OD) واليسرى (OS) — اختياري للمخزون الجاهز'
                                  : 'Right Eye (OD) & Left Eye (OS) Power Entry (Optional Stock / Rx Preset)'}
                              </p>
                              <button
                                type="button"
                                onClick={() =>
                                  setProdAttrs((prev) => ({
                                    ...prev,
                                    os_sphere: prev.od_sphere,
                                    os_cylinder: prev.od_cylinder,
                                    os_axis: prev.od_axis,
                                    os_add: prev.od_add,
                                  }))
                                }
                                className="text-[11px] font-semibold text-[#0B4A6F] hover:underline cursor-pointer"
                              >
                                {lang === 'ar' ? 'نسخ OD إلى OS' : 'Copy OD → OS'}
                              </button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {/* Right Eye (OD) Entry */}
                              <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-3 space-y-2.5">
                                <p className="text-xs font-semibold text-[#0B4A6F]">
                                  {dict.rightEye}
                                </p>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                  <div>
                                    <label className="block text-[10px] text-zinc-600 mb-1">
                                      SPH
                                    </label>
                                    <select
                                      value={(prodAttrs.od_sphere as string) || ''}
                                      onChange={(e) =>
                                        setProdAttrs({
                                          ...prodAttrs,
                                          od_sphere: e.target.value || undefined,
                                        })
                                      }
                                      className="w-full px-2 py-1.5 bg-white border border-zinc-200 rounded text-xs font-mono"
                                    >
                                      <option value="">Customer picks</option>
                                      {SPHERE_OPTIONS.map((s) => (
                                        <option key={s} value={s}>
                                          {s}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  {prodAttrs.supports_astigmatism !== false && (
                                    <>
                                      <div>
                                        <label className="block text-[10px] text-zinc-600 mb-1">
                                          CYL
                                        </label>
                                        <select
                                          value={(prodAttrs.od_cylinder as string) || '0.00'}
                                          onChange={(e) =>
                                            setProdAttrs({
                                              ...prodAttrs,
                                              od_cylinder: e.target.value,
                                            })
                                          }
                                          className="w-full px-2 py-1.5 bg-white border border-zinc-200 rounded text-xs font-mono"
                                        >
                                          {CYLINDER_OPTIONS.map((c) => (
                                            <option key={c} value={c}>
                                              {c}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                      <div>
                                        <label className="block text-[10px] text-zinc-600 mb-1">
                                          Axis
                                        </label>
                                        <select
                                          value={prodAttrs.od_axis ?? 90}
                                          disabled={!prodAttrs.od_cylinder || prodAttrs.od_cylinder === '0.00'}
                                          onChange={(e) =>
                                            setProdAttrs({
                                              ...prodAttrs,
                                              od_axis: Number(e.target.value),
                                            })
                                          }
                                          className="w-full px-2 py-1.5 bg-white border border-zinc-200 rounded text-xs font-mono disabled:bg-zinc-100"
                                        >
                                          {AXIS_OPTIONS.map((ax) => (
                                            <option key={ax} value={ax}>
                                              {ax}°
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    </>
                                  )}
                                  {Boolean(prodAttrs.supports_add) && (
                                    <div>
                                      <label className="block text-[10px] text-zinc-600 mb-1">
                                        ADD
                                      </label>
                                      <select
                                        value={(prodAttrs.od_add as string) || ''}
                                        onChange={(e) =>
                                          setProdAttrs({
                                            ...prodAttrs,
                                            od_add: e.target.value || undefined,
                                          })
                                        }
                                        className="w-full px-2 py-1.5 bg-white border border-zinc-200 rounded text-xs font-mono"
                                      >
                                        <option value="">None</option>
                                        {ADD_OPTIONS.map((a) => (
                                          <option key={a} value={a}>
                                            {a}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Left Eye (OS) Entry */}
                              <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-3 space-y-2.5">
                                <p className="text-xs font-semibold text-[#0B4A6F]">
                                  {dict.leftEye}
                                </p>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                  <div>
                                    <label className="block text-[10px] text-zinc-600 mb-1">
                                      SPH
                                    </label>
                                    <select
                                      value={(prodAttrs.os_sphere as string) || ''}
                                      onChange={(e) =>
                                        setProdAttrs({
                                          ...prodAttrs,
                                          os_sphere: e.target.value || undefined,
                                        })
                                      }
                                      className="w-full px-2 py-1.5 bg-white border border-zinc-200 rounded text-xs font-mono"
                                    >
                                      <option value="">Customer picks</option>
                                      {SPHERE_OPTIONS.map((s) => (
                                        <option key={s} value={s}>
                                          {s}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  {prodAttrs.supports_astigmatism !== false && (
                                    <>
                                      <div>
                                        <label className="block text-[10px] text-zinc-600 mb-1">
                                          CYL
                                        </label>
                                        <select
                                          value={(prodAttrs.os_cylinder as string) || '0.00'}
                                          onChange={(e) =>
                                            setProdAttrs({
                                              ...prodAttrs,
                                              os_cylinder: e.target.value,
                                            })
                                          }
                                          className="w-full px-2 py-1.5 bg-white border border-zinc-200 rounded text-xs font-mono"
                                        >
                                          {CYLINDER_OPTIONS.map((c) => (
                                            <option key={c} value={c}>
                                              {c}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                      <div>
                                        <label className="block text-[10px] text-zinc-600 mb-1">
                                          Axis
                                        </label>
                                        <select
                                          value={prodAttrs.os_axis ?? 90}
                                          disabled={!prodAttrs.os_cylinder || prodAttrs.os_cylinder === '0.00'}
                                          onChange={(e) =>
                                            setProdAttrs({
                                              ...prodAttrs,
                                              os_axis: Number(e.target.value),
                                            })
                                          }
                                          className="w-full px-2 py-1.5 bg-white border border-zinc-200 rounded text-xs font-mono disabled:bg-zinc-100"
                                        >
                                          {AXIS_OPTIONS.map((ax) => (
                                            <option key={ax} value={ax}>
                                              {ax}°
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    </>
                                  )}
                                  {Boolean(prodAttrs.supports_add) && (
                                    <div>
                                      <label className="block text-[10px] text-zinc-600 mb-1">
                                        ADD
                                      </label>
                                      <select
                                        value={(prodAttrs.os_add as string) || ''}
                                        onChange={(e) =>
                                          setProdAttrs({
                                            ...prodAttrs,
                                            os_add: e.target.value || undefined,
                                          })
                                        }
                                        className="w-full px-2 py-1.5 bg-white border border-zinc-200 rounded text-xs font-mono"
                                      >
                                        <option value="">None</option>
                                        {ADD_OPTIONS.map((a) => (
                                          <option key={a} value={a}>
                                            {a}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>

                            {!isContactLensCategory && (
                              <div className="flex items-center gap-3">
                                <label className="text-xs text-zinc-700">{dict.pdLabel}:</label>
                                <select
                                  value={prodAttrs.pd_mm ?? ''}
                                  onChange={(e) =>
                                    setProdAttrs({
                                      ...prodAttrs,
                                      pd_mm: e.target.value ? Number(e.target.value) : undefined,
                                    })
                                  }
                                  className="px-2.5 py-1.5 bg-white border border-zinc-200 rounded text-xs font-mono"
                                >
                                  <option value="">Customer picks</option>
                                  {PD_OPTIONS.map((pd) => (
                                    <option key={pd} value={pd}>
                                      {pd} mm
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Dynamic Normalized Optics Attribute Inputs */}
              <div className="pt-4 border-t border-zinc-200 space-y-4">
                <p className="text-xs font-semibold text-[#0B4A6F]">
                  Normalized Optics Attributes (v1.1 Schema)
                </p>
                {attributeGroups.map((grp) => {
                  const grpAttrs = attributes.filter((a) => a.groupId === grp.id);
                  return (
                    <div key={grp.id} className="space-y-2">
                      <p className="text-[11px] font-medium text-zinc-600">{grp.nameEn}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {grpAttrs.map((attr) => {
                          if (attr.dataType === 'select') {
                            return (
                              <div key={attr.id}>
                                <label className="block text-[11px] text-zinc-700 mb-1">
                                  {attr.nameEn}
                                </label>
                                <select
                                  value={(prodAttrs[attr.code] as string) || ''}
                                  onChange={(e) =>
                                    setProdAttrs({ ...prodAttrs, [attr.code]: e.target.value })
                                  }
                                  className="w-full px-2.5 py-1.5 bg-white border border-zinc-200 rounded-lg text-xs"
                                >
                                  <option value="">Select...</option>
                                  {attr.options?.map((o) => (
                                    <option key={o.value} value={o.value}>
                                      {o.labelEn}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            );
                          }
                          if (attr.dataType === 'number') {
                            return (
                              <div key={attr.id}>
                                <label className="block text-[11px] text-zinc-700 mb-1">
                                  {attr.nameEn} ({attr.unit})
                                </label>
                                <input
                                  type="number"
                                  step="0.1"
                                  value={(prodAttrs[attr.code] as number) ?? ''}
                                  onChange={(e) =>
                                    setProdAttrs({
                                      ...prodAttrs,
                                      [attr.code]: Number(e.target.value),
                                    })
                                  }
                                  className="w-full px-2.5 py-1.5 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                                />
                              </div>
                            );
                          }
                          if (attr.dataType === 'boolean') {
                            return (
                              <label
                                key={attr.id}
                                className="flex items-center gap-2 text-xs text-zinc-700 pt-5"
                              >
                                <input
                                  type="checkbox"
                                  checked={Boolean(prodAttrs[attr.code])}
                                  onChange={(e) =>
                                    setProdAttrs({ ...prodAttrs, [attr.code]: e.target.checked })
                                  }
                                />
                                <span>{attr.nameEn}</span>
                              </label>
                            );
                          }
                          return null;
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowProductForm(false)}
                  className="px-4 py-2 rounded-lg border border-zinc-200 text-xs font-medium hover:bg-zinc-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] cursor-pointer"
                >
                  Save Product
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-zinc-200 rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-800">
                <tr>
                  <th className="text-start px-4 py-3 font-medium">SKU / GTIN</th>
                  <th className="text-start px-4 py-3 font-medium">Product</th>
                  <th className="text-start px-4 py-3 font-medium">Optical Specs &amp; Power</th>
                  <th className="text-end px-4 py-3 font-medium">Price JOD</th>
                  <th className="text-end px-4 py-3 font-medium">Stock</th>
                  <th className="text-end px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {shopProducts.map((p) => {
                  const eyePowerLabel = formatProductEyePowerLabel(p, lang);
                  const presetRx =
                    p.attributes?.od_sphere || p.attributes?.os_sphere
                      ? [
                          p.attributes.od_sphere
                            ? formatSideSummary('OD', {
                                sphere: p.attributes.od_sphere,
                                cylinder: p.attributes.od_cylinder,
                                axis: p.attributes.od_axis,
                                add: p.attributes.od_add,
                              })
                            : '',
                          p.attributes.os_sphere
                            ? formatSideSummary('OS', {
                                sphere: p.attributes.os_sphere,
                                cylinder: p.attributes.os_cylinder,
                                axis: p.attributes.os_axis,
                                add: p.attributes.os_add,
                              })
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' | ')
                      : null;

                  return (
                    <tr key={p.id} className={`hover:bg-zinc-50 ${p.deletedAt ? 'opacity-60' : ''}`}>
                      <td className="px-4 py-3 font-mono text-zinc-700">
                        <div>{p.sku}</div>
                        {p.barcode && (
                          <div className="text-[10px] text-zinc-500">GTIN {p.barcode}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium text-zinc-900">
                        <div>{lang === 'ar' ? p.nameAr : p.nameEn}</div>
                        {p.deletedAt && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-700">
                            Archived
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-zinc-600 font-mono">
                        <div>
                          {[p.attributes?.frame_material, p.attributes?.frame_shape, p.attributes?.lens_type]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                        {eyePowerLabel && (
                          <div className="text-[11px] text-[#0B4A6F] mt-0.5">{eyePowerLabel}</div>
                        )}
                        {presetRx && (
                          <div className="text-[11px] text-zinc-500 mt-0.5">{presetRx}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-end font-mono tabular-nums">
                        {p.basePrice.toFixed(3)}
                      </td>
                      <td className="px-4 py-3 text-end font-mono tabular-nums">
                        <span
                          className={
                            p.stockQuantity <= (activeShop.lowStockThreshold ?? 5)
                              ? 'text-[#FF6845] font-semibold'
                              : ''
                          }
                        >
                          {p.stockQuantity} {p.unitOfMeasure || ''}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-end space-x-2">
                        <button
                          type="button"
                          onClick={() => openEditProduct(p)}
                          className="text-[#0B4A6F] font-semibold hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                        {!isStaff && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                runAction(p.deletedAt ? 'Restoring product...' : 'Archiving product...', () =>
                                  (onSaveProduct ?? saveProduct)(
                                    {
                                      ...p,
                                      isActive: Boolean(p.deletedAt),
                                      deletedAt: p.deletedAt ? undefined : new Date().toISOString(),
                                    },
                                    false
                                  )
                                )
                              }
                              className="text-zinc-700 hover:underline cursor-pointer"
                            >
                              {p.deletedAt ? 'Restore' : 'Archive'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                runAction('Deleting product...', () =>
                                  (onDeleteProduct ?? removeProduct)(p.id)
                                )
                              }
                              className="text-red-600 hover:underline inline-flex items-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Inventory Movements Ledger */}
          <div className="bg-white border border-zinc-200 rounded-xl overflow-x-auto">
            <div className="px-5 py-3.5 border-b border-zinc-200">
              <h3 className="text-sm font-semibold text-[#0B4A6F]">
                {lang === 'ar' ? 'سجل حركات المخزون' : 'Inventory Movements Audit'} ({shopMovements.length})
              </h3>
            </div>
            <table className="w-full text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-800">
                <tr>
                  <th className="text-start px-4 py-2.5 font-medium">When (Amman)</th>
                  <th className="text-start px-4 py-2.5 font-medium">SKU / Product</th>
                  <th className="text-start px-4 py-2.5 font-medium">Type</th>
                  <th className="text-end px-4 py-2.5 font-medium">Delta</th>
                  <th className="text-end px-4 py-2.5 font-medium">Stock After</th>
                  <th className="text-start px-4 py-2.5 font-medium">Reference / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {shopMovements.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-zinc-500">
                      No inventory movements logged yet.
                    </td>
                  </tr>
                ) : (
                  shopMovements.map((mov) => (
                    <tr key={mov.id}>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-zinc-500">
                        {formatAmmanDateTime(mov.createdAt, lang)}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="font-mono text-zinc-700">{mov.sku}</span> · {mov.productName}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[#0B4A6F]">{mov.movementType}</td>
                      <td
                        className={`px-4 py-2.5 text-end font-mono font-semibold ${
                          mov.quantityDelta >= 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {mov.quantityDelta >= 0 ? `+${mov.quantityDelta}` : mov.quantityDelta}
                      </td>
                      <td className="px-4 py-2.5 text-end font-mono">{mov.newStock}</td>
                      <td className="px-4 py-2.5 text-zinc-600">
                        {mov.referenceNumber ? `${mov.referenceNumber} · ` : ''}
                        {mov.notes || ''}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: ORDERS & RETURNS */}
      {tab === 'orders' && activeShop && (
        <div className="space-y-6">
          <div className="bg-white border border-zinc-200 rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-800">
                <tr>
                  <th className="text-start px-4 py-3 font-medium">Order #</th>
                  <th className="text-start px-4 py-3 font-medium">Customer</th>
                  <th className="text-start px-4 py-3 font-medium">City, Payment &amp; Eye Power</th>
                  <th className="text-end px-4 py-3 font-medium">Total JOD</th>
                  <th className="text-start px-4 py-3 font-medium">Workflow &amp; Tracking</th>
                  <th className="text-end px-4 py-3 font-medium">WhatsApp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {shopOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-zinc-600">
                      No customer orders routed to this shop yet.
                    </td>
                  </tr>
                ) : (
                  shopOrders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="px-4 py-3 font-mono font-semibold text-zinc-900">
                        <div>{ord.orderNumber}</div>
                        <div className="text-[11px] font-normal text-[#0B4A6F]">
                          {getRetailStatusLabel(ord.status, lang)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-zinc-900">{ord.customerName}</p>
                        <p className="text-zinc-600 font-mono">{ord.customerPhone}</p>
                      </td>
                      <td className="px-4 py-3 text-zinc-700">
                        <div>
                          {ord.customerCity} · <span className="uppercase font-mono">{ord.paymentMethod}</span>{' '}
                          ({ord.paymentStatus})
                        </div>
                        {ord.promoCode && (
                          <div className="text-[11px] font-mono text-emerald-700">
                            Promo {ord.promoCode} (−{formatJOD(ord.discountAmount || 0, lang)})
                          </div>
                        )}
                        {ord.notes && (
                          <p className="font-mono text-[11px] text-[#0B4A6F] mt-0.5 max-w-md break-words">
                            {ord.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-end font-mono tabular-nums font-semibold">
                        <div>{ord.totalAmount.toFixed(3)}</div>
                        {ord.taxAmount !== undefined && (
                          <div className="text-[10px] font-normal text-zinc-500">
                            VAT {ord.taxAmount.toFixed(3)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            value={ord.status}
                            disabled={
                              !permissions.manageOrders ||
                              ord.status === 'refunded' ||
                              ord.status === 'cancelled'
                            }
                            onChange={(e) => {
                              const nextSt = e.target.value as OrderStatus;
                              const nextPayment: PaymentStatus =
                                nextSt === 'delivered' || nextSt === 'completed'
                                  ? ord.paymentMethod === 'cod'
                                    ? 'cod_collected'
                                    : 'paid'
                                  : ord.paymentStatus;
                              runAction('Updating order status...', () =>
                                (onUpdateOrderStatus ?? updateOrderStatus)(ord.id, {
                                  status: nextSt,
                                  paymentStatus: nextPayment,
                                  trackingNumber:
                                    orderTrackingDrafts[ord.id]?.trim() || ord.trackingNumber,
                                })
                              );
                            }}
                            className="px-2.5 py-1.5 bg-white border border-zinc-200 rounded-lg text-xs"
                          >
                            <option value="pending">pending (New)</option>
                            <option value="confirmed">confirmed</option>
                            <option value="preparing">preparing</option>
                            <option value="processing">processing (Lab)</option>
                            <option value="shipped">shipped</option>
                            <option value="out_for_delivery">out_for_delivery (Jordan Courier)</option>
                            <option value="delivered">delivered</option>
                            <option value="completed">completed</option>
                            <option value="return_requested">return_requested</option>
                            <option value="returned">returned</option>
                            <option value="refunded">refunded</option>
                            <option value="cancelled">cancelled</option>
                          </select>
                          <input
                            type="text"
                            value={orderTrackingDrafts[ord.id] ?? ord.trackingNumber ?? ''}
                            onChange={(e) =>
                              setOrderTrackingDrafts((prev) => ({
                                ...prev,
                                [ord.id]: e.target.value,
                              }))
                            }
                            placeholder="Tracking #"
                            className="w-28 px-2 py-1.5 bg-zinc-50 border border-zinc-200 rounded-lg text-[11px] font-mono"
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-end">
                        <a
                          href={`https://wa.me/${ord.customerPhone.replace(/\D/g, '')}?text=${encodeURIComponent(
                            `Hello ${ord.customerName}, update from ${activeShop.nameEn}: Order ${ord.orderNumber} is now ${ord.status}.`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-700 font-medium hover:underline whitespace-nowrap shrink-0"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Notify</span>
                        </a>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Shop Returns & Refunds Approval Queue */}
          <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[#0B4A6F]">
              {lang === 'ar' ? 'طلبات الإرجاع والاسترداد' : 'Returns & Refunds Queue'} ({shopReturns.length})
            </h3>
            {shopReturns.length === 0 ? (
              <p className="text-xs text-zinc-600">No retail return requests for this shop.</p>
            ) : (
              <div className="space-y-3">
                {shopReturns.map((ret) => {
                  const matchedOrder = shopOrders.find((o) => o.id === ret.orderId);
                  return (
                    <div
                      key={ret.id}
                      className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 flex flex-wrap items-center justify-between gap-4 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-[#0B4A6F]">
                            {ret.orderNumber}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white border border-zinc-200 font-semibold capitalize">
                            {ret.status}
                          </span>
                          <span className="font-mono text-zinc-600">
                            Refund: {formatJOD(ret.requestedRefundAmount, lang)}
                          </span>
                        </div>
                        <p className="text-zinc-800">
                          {ret.customerName} · Condition: <span className="font-mono">{ret.itemCondition}</span> ·{' '}
                          {ret.restockItems ? 'Restock ON' : 'Damaged/No Restock'}
                        </p>
                        <p className="text-zinc-600">{ret.reason}</p>
                      </div>

                      {ret.status === 'requested' && matchedOrder && permissions.manageOrders && (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={returnNotesDraft[ret.id] || ''}
                            onChange={(e) =>
                              setReturnNotesDraft((prev) => ({ ...prev, [ret.id]: e.target.value }))
                            }
                            placeholder="Shop inspection note..."
                            className="px-2.5 py-1.5 bg-white border border-zinc-200 rounded text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              runAction('Approving return & issuing credit note...', () =>
                                (onProcessReturn ?? processRetailReturnRefund)({
                                  returnReq: ret,
                                  order: matchedOrder,
                                  shop: activeShop,
                                  decision: 'refunded',
                                  actorId: user.uid,
                                  actorName: user.fullName,
                                  shopNotes:
                                    returnNotesDraft[ret.id]?.trim() ||
                                    'Return inspected and refunded with commission reversal.',
                                })
                              )
                            }
                            className="px-3 py-1.5 rounded-lg bg-[#0B4A6F] text-white font-semibold hover:bg-[#083854] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Approve &amp; Refund
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              runAction('Rejecting return request...', () =>
                                (onProcessReturn ?? processRetailReturnRefund)({
                                  returnReq: ret,
                                  order: matchedOrder,
                                  shop: activeShop,
                                  decision: 'rejected',
                                  actorId: user.uid,
                                  actorName: user.fullName,
                                  shopNotes:
                                    returnNotesDraft[ret.id]?.trim() ||
                                    'Return declined after inspection.',
                                })
                              )
                            }
                            className="px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 font-semibold hover:bg-red-100 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: COMMISSION LEDGER */}
      {tab === 'ledger' && activeShop && !isStaff && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-zinc-200 rounded-xl p-4">
              <p className="text-xs text-zinc-600">Gross Commissions</p>
              <p className="font-mono text-xl font-semibold text-zinc-900 mt-1">
                {formatJOD(shopGrossCommission, lang)}
              </p>
            </div>
            <div className="bg-white border border-zinc-200 rounded-xl p-4">
              <p className="text-xs text-zinc-600">Cancellations &amp; Return Reversals</p>
              <p className="font-mono text-xl font-semibold text-red-700 mt-1">
                {formatJOD(shopAdjustmentTotal, lang)}
              </p>
            </div>
            <div className="bg-white border border-zinc-200 rounded-xl p-4">
              <p className="text-xs text-zinc-600">Net Payable Commission</p>
              <p className="font-mono text-xl font-semibold text-[#0B4A6F] mt-1">
                {formatJOD(shopCommissionTotal, lang)}
              </p>
            </div>
          </div>

          <div className="bg-white border border-zinc-200 rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-800">
                <tr>
                  <th className="text-start px-4 py-3 font-medium">Order #</th>
                  <th className="text-start px-4 py-3 font-medium">Period</th>
                  <th className="text-end px-4 py-3 font-medium">Order Total</th>
                  <th className="text-end px-4 py-3 font-medium">Rate %</th>
                  <th className="text-end px-4 py-3 font-medium">Commission JOD</th>
                  <th className="text-end px-4 py-3 font-medium">Settlement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {shopLedger.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-zinc-600">
                      No commission ledger entries recorded yet.
                    </td>
                  </tr>
                ) : (
                  shopLedger.map((led) => (
                    <tr key={led.id}>
                      <td className="px-4 py-3 font-mono text-zinc-900">
                        {led.orderNumber || led.orderId}
                      </td>
                      <td className="px-4 py-3 font-mono text-zinc-600">{led.periodMonth}</td>
                      <td className="px-4 py-3 text-end font-mono tabular-nums">
                        {led.orderTotal.toFixed(3)}
                      </td>
                      <td className="px-4 py-3 text-end font-mono tabular-nums">
                        {led.commissionRate.toFixed(2)}%
                      </td>
                      <td className="px-4 py-3 text-end font-mono font-semibold tabular-nums">
                        {led.commissionAmount.toFixed(3)}
                      </td>
                      <td className="px-4 py-3 text-end capitalize font-semibold text-[#0B4A6F]">
                        {led.status}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {shopAdjustments.length > 0 && (
            <div className="bg-white border border-zinc-200 rounded-xl overflow-x-auto">
              <div className="px-5 py-3 border-b border-zinc-200">
                <h3 className="text-sm font-semibold text-[#0B4A6F]">
                  Commission Adjustments ({shopAdjustments.length})
                </h3>
              </div>
              <table className="w-full text-xs">
                <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-800">
                  <tr>
                    <th className="text-start px-4 py-2.5 font-medium">Order #</th>
                    <th className="text-start px-4 py-2.5 font-medium">Reason</th>
                    <th className="text-start px-4 py-2.5 font-medium">Notes</th>
                    <th className="text-end px-4 py-2.5 font-medium">Adjustment JOD</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {shopAdjustments.map((adj) => (
                    <tr key={adj.id}>
                      <td className="px-4 py-2.5 font-mono">{adj.orderNumber}</td>
                      <td className="px-4 py-2.5 font-mono">{adj.reason}</td>
                      <td className="px-4 py-2.5 text-zinc-600">{adj.notes}</td>
                      <td className="px-4 py-2.5 text-end font-mono font-semibold text-red-700">
                        {adj.adjustmentAmount.toFixed(3)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Monthly Commission Payout Statements */}
          <div className="bg-white border border-zinc-200 rounded-xl overflow-x-auto">
            <div className="px-5 py-3.5 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#0B4A6F]">
                {dict.payoutsTitle} ({shopPayouts.length})
              </h3>
              {shopPayouts.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const header = 'Period,GrossSales,GrossCommission,Adjustments,NetPayable,Status,Method,Reference\n';
                    const rows = shopPayouts
                      .map((p) =>
                        [
                          p.periodMonth,
                          p.grossSales.toFixed(3),
                          p.grossCommission.toFixed(3),
                          p.adjustmentsTotal.toFixed(3),
                          p.netPayable.toFixed(3),
                          p.status,
                          p.method || '',
                          p.reference || '',
                        ].join(',')
                      )
                      .join('\n');
                    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${activeShop.slug}-commission-statements.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 text-xs font-medium text-[#0B4A6F] hover:bg-zinc-100 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              )}
            </div>
            <table className="w-full text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-800">
                <tr>
                  <th className="text-start px-4 py-2.5 font-medium">Period</th>
                  <th className="text-end px-4 py-2.5 font-medium">Gross Sales</th>
                  <th className="text-end px-4 py-2.5 font-medium">Commission</th>
                  <th className="text-end px-4 py-2.5 font-medium">Adjustments</th>
                  <th className="text-end px-4 py-2.5 font-medium">Net Payable</th>
                  <th className="text-start px-4 py-2.5 font-medium">Status</th>
                  <th className="text-end px-4 py-2.5 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {shopPayouts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-zinc-500">
                      No monthly settlement statements issued yet.
                    </td>
                  </tr>
                ) : (
                  shopPayouts.map((pay) => (
                    <tr key={pay.id}>
                      <td className="px-4 py-2.5 font-mono font-semibold text-zinc-900">
                        {pay.periodMonth}
                      </td>
                      <td className="px-4 py-2.5 text-end font-mono tabular-nums">
                        {pay.grossSales.toFixed(3)}
                      </td>
                      <td className="px-4 py-2.5 text-end font-mono tabular-nums">
                        {pay.grossCommission.toFixed(3)}
                      </td>
                      <td className="px-4 py-2.5 text-end font-mono tabular-nums text-red-700">
                        {pay.adjustmentsTotal.toFixed(3)}
                      </td>
                      <td className="px-4 py-2.5 text-end font-mono tabular-nums font-semibold text-[#0B4A6F]">
                        {pay.netPayable.toFixed(3)} {dict.jod}
                      </td>
                      <td className="px-4 py-2.5 font-mono capitalize">
                        <span>{pay.status}</span>
                        {pay.reference ? ` (${pay.reference})` : ''}
                      </td>
                      <td className="px-4 py-2.5 text-end">
                        {(pay.status === 'pending' || pay.status === 'invoiced') && (
                          <button
                            type="button"
                            onClick={() =>
                              runAction('Disputing statement...', () =>
                                (onUpdatePayoutStatus ?? updatePayoutStatus)(pay.id, {
                                  status: 'disputed',
                                })
                              )
                            }
                            className="text-xs font-medium text-red-700 hover:underline cursor-pointer"
                          >
                            Dispute Statement
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: WHOLESALE OFFERS (SUPPLIER) */}
      {tab === 'wholesale_offers' && activeShop && hasWholesaleCap && (
        <WholesaleSupplierSection
          mode="offers"
          lang={lang}
          activeShop={activeShop}
          user={user}
          productMasters={productMasters}
          supplierOffers={supplierOffers}
          incomingOrders={supplierIncomingOrders}
          runAction={runAction}
          onSaveOffer={onSaveWholesaleOffer}
          onDeleteOffer={onDeleteWholesaleOffer}
        />
      )}

      {/* TAB: WHOLESALE ORDERS (SUPPLIER) */}
      {tab === 'wholesale_orders' && activeShop && hasWholesaleCap && (
        <WholesaleSupplierSection
          mode="orders"
          lang={lang}
          activeShop={activeShop}
          user={user}
          productMasters={productMasters}
          supplierOffers={supplierOffers}
          incomingOrders={supplierIncomingOrders}
          runAction={runAction}
          onUpdateOrderStatus={onUpdateB2BOrderStatus}
          onRecordPayment={onRecordB2BPayment}
        />
      )}

      {/* TAB: STAFF & PERMISSIONS (RBAC) */}
      {tab === 'staff' && activeShop && (
        <StaffPermissionsSection
          lang={lang}
          activeShop={activeShop}
          user={user}
          memberships={shopMemberships}
          maxStaff={activePlan?.maxStaff}
          canManageStaff={permissions.manageStaff || isAdmin}
          runAction={runAction}
          onSaveMembership={onSaveMembership}
          onDeleteMembership={onDeleteMembership}
        />
      )}

      {/* TAB: VERIFICATION & KYC DOCUMENTS */}
      {tab === 'verification' && activeShop && (
        <VerificationDocsSection
          lang={lang}
          activeShop={activeShop}
          user={user}
          isAdmin={isAdmin}
          documents={shopDocs}
          events={shopVerEvents}
          runAction={runAction}
          onSubmitDocument={onSubmitBusinessDoc}
          onReviewDocument={onReviewBusinessDoc}
          onAddVerificationEvent={onAddVerificationEvent}
          onUpdateBusinessVerification={onUpdateShopSettings}
        />
      )}

      {/* TAB: SETTINGS & SHIPPING ZONES */}
      {tab === 'settings' && activeShop && permissions.manageSettings && (
        <div className="space-y-8">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction('Saving shop settings...', () =>
                (onUpdateShopSettings ?? updateShopSettings)(activeShop.id, {
                  cliqAlias: cliqAliasDraft,
                  cliqIban: cliqIbanDraft,
                  bankName: bankDraft,
                  whatsapp: whatsappDraft,
                  returnPolicyEn: returnEnDraft,
                  lowStockThreshold: Number(thresholdDraft),
                  registrationNumber: regNumberDraft.trim() || undefined,
                  taxNumber: taxNumberDraft.trim() || undefined,
                  licenseNumber: licenseNumberDraft.trim() || undefined,
                })
              );
            }}
            className="bg-white border border-zinc-200 rounded-xl p-6 max-w-2xl space-y-4"
          >
            <h2 className="text-base font-semibold text-[#0B4A6F]">
              CliQ Payment, Jordan Business Registry &amp; Inventory Settings
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-zinc-700 mb-1">CliQ Alias</label>
                <input
                  type="text"
                  value={cliqAliasDraft}
                  onChange={(e) => setCliqAliasDraft(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-700 mb-1">Bank Name</label>
                <input
                  type="text"
                  value={bankDraft}
                  onChange={(e) => setBankDraft(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-zinc-700 mb-1">CliQ IBAN</label>
                <input
                  type="text"
                  value={cliqIbanDraft}
                  onChange={(e) => setCliqIbanDraft(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-700 mb-1">Commercial Registration #</label>
                <input
                  type="text"
                  value={regNumberDraft}
                  onChange={(e) => setRegNumberDraft(e.target.value)}
                  placeholder="CR-AMM-94182"
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-700 mb-1">ISTD Tax / VAT Number</label>
                <input
                  type="text"
                  value={taxNumberDraft}
                  onChange={(e) => setTaxNumberDraft(e.target.value)}
                  placeholder="ISTD-10294810"
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-700 mb-1">Optical Syndicate License #</label>
                <input
                  type="text"
                  value={licenseNumberDraft}
                  onChange={(e) => setLicenseNumberDraft(e.target.value)}
                  placeholder="JOS-2026-1140"
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-700 mb-1">WhatsApp Business</label>
                <input
                  type="text"
                  value={whatsappDraft}
                  onChange={(e) => setWhatsappDraft(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-700 mb-1">Low Stock Threshold</label>
                <input
                  type="number"
                  min={1}
                  value={thresholdDraft}
                  onChange={(e) => setThresholdDraft(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-zinc-700 mb-1">Return Policy (EN)</label>
                <textarea
                  rows={2}
                  value={returnEnDraft}
                  onChange={(e) => setReturnEnDraft(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
                />
              </div>
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Save Shop Settings
            </button>
          </form>

          <ShippingZonesEditor
            lang={lang}
            zones={activeShop.shippingZones || []}
            onSaveZones={(nextZones: ShippingZone[]) =>
              runAction('Saving shipping zones...', () =>
                (onUpdateShopSettings ?? updateShopSettings)(activeShop.id, {
                  shippingZones: nextZones,
                })
              )
            }
          />
        </div>
      )}

      {/* TAB: ADMIN & SUPPORT CONSOLE */}
      {tab === 'admin' && (isAdmin || isSupport) && (
        <div className="space-y-8">
          {/* Platform Analytics + Seed Action */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-zinc-50 border border-zinc-200 rounded-xl p-6">
            <div className="grid grid-cols-3 gap-6">
              <div>
                <p className="text-xs text-zinc-600">Retail Platform GMV</p>
                <p className="font-mono text-xl font-semibold text-zinc-900 tabular-nums">
                  {platformGmv.toFixed(3)} {dict.jod}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-600">Retail Commission Revenue</p>
                <p className="font-mono text-xl font-semibold text-[#0B4A6F] tabular-nums">
                  {platformCommission.toFixed(3)} {dict.jod}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-600">Active Businesses</p>
                <p className="font-mono text-xl font-semibold text-zinc-900 tabular-nums">
                  {allShops.length}
                </p>
              </div>
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() =>
                  runAction(
                    'Syncing starter optical catalog to Firestore...',
                    onSeedCatalog ?? seedDatabaseToFirestore
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B4A6F] text-white text-xs font-medium hover:bg-[#083854] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Database className="w-4 h-4" />
                <span>{dict.seedButton}</span>
              </button>
            )}
          </div>

          {/* Vendor KYC & Commission Rate Management (Admin only) */}
          {isAdmin && (
            <section className="bg-white border border-zinc-200 rounded-xl overflow-x-auto">
              <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#0B4A6F]">
                  Business Onboarding, Capabilities, KYC Verification &amp; Commission Rates
                </h2>
                <span className="text-[11px] text-zinc-500">
                  Use Verification tab above to inspect uploaded KYC docs
                </span>
              </div>
              <table className="w-full text-xs">
                <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-800">
                  <tr>
                    <th className="text-start px-4 py-3 font-medium">Business</th>
                    <th className="text-start px-4 py-3 font-medium">Capabilities</th>
                    <th className="text-start px-4 py-3 font-medium">City</th>
                    <th className="text-start px-4 py-3 font-medium">Plan</th>
                    <th className="text-end px-4 py-3 font-medium">Commission %</th>
                    <th className="text-end px-4 py-3 font-medium">KYC Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {allShops.map((shop) => (
                    <tr key={shop.id}>
                      <td className="px-4 py-3 font-medium text-zinc-900">
                        {shop.nameEn} <span className="text-zinc-500">({shop.slug})</span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-zinc-600">
                        {(shop.capabilities || ['retail_shop']).join(', ')}
                      </td>
                      <td className="px-4 py-3 text-zinc-700">{shop.city}</td>
                      <td className="px-4 py-3">
                        <select
                          value={shop.subscriptionPlan}
                          onChange={(e) =>
                            runAction('Updating plan...', () =>
                              (onUpdateShopSettings ?? updateShopSettings)(shop.id, {
                                subscriptionPlan: e.target.value as 'basic' | 'pro' | 'enterprise',
                              })
                            )
                          }
                          className="px-2 py-1 bg-white border border-zinc-200 rounded text-xs"
                        >
                          <option value="basic">basic</option>
                          <option value="pro">pro</option>
                          <option value="enterprise">enterprise</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-end">
                        <input
                          type="number"
                          step="0.5"
                          min={0}
                          max={30}
                          defaultValue={shop.commissionRate}
                          onBlur={(e) => {
                            const val = Number(e.target.value);
                            if (val !== shop.commissionRate) {
                              runAction('Updating commission rate...', () =>
                                (onUpdateShopSettings ?? updateShopSettings)(shop.id, {
                                  commissionRate: val,
                                })
                              );
                            }
                          }}
                          className="w-20 px-2 py-1 bg-white border border-zinc-200 rounded text-end font-mono tabular-nums"
                        />
                      </td>
                      <td className="px-4 py-3 text-end">
                        <select
                          aria-label={`KYC Status for ${shop.nameEn}`}
                          value={shop.verificationStatus || (shop.isVerified ? 'verified' : 'pending')}
                          onChange={(e) => {
                            const nextVer = e.target.value as VerificationStatus;
                            runAction('Updating verification status...', () =>
                              (onUpdateShopSettings ?? updateShopSettings)(shop.id, {
                                isVerified: nextVer === 'verified' || nextVer === 'approved',
                                verificationStatus: nextVer,
                                suspendedAt:
                                  nextVer === 'suspended' || nextVer === 'revoked'
                                    ? new Date().toISOString()
                                    : undefined,
                              })
                            );
                          }}
                          className="px-2.5 py-1 bg-white border border-zinc-200 rounded-md text-xs font-semibold text-[#0B4A6F]"
                        >
                          <option value="pending">pending</option>
                          <option value="under_review">under_review</option>
                          <option value="verified">verified</option>
                          <option value="suspended">suspended</option>
                          <option value="revoked">revoked</option>
                          <option value="rejected">rejected</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* Platform Commission Settlement (Admin only) */}
          {isAdmin && ledgerEntries.length > 0 && (
            <section className="bg-white border border-zinc-200 rounded-xl overflow-x-auto">
              <div className="px-5 py-4 border-b border-zinc-200">
                <h2 className="text-sm font-semibold text-[#0B4A6F]">
                  Platform Retail Commission Ledger Settlement
                </h2>
              </div>
              <table className="w-full text-xs">
                <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-800">
                  <tr>
                    <th className="text-start px-4 py-3 font-medium">Order</th>
                    <th className="text-start px-4 py-3 font-medium">Shop</th>
                    <th className="text-end px-4 py-3 font-medium">Commission JOD</th>
                    <th className="text-end px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {ledgerEntries.map((led) => (
                    <tr key={led.id}>
                      <td className="px-4 py-3 font-mono">{led.orderNumber || led.orderId}</td>
                      <td className="px-4 py-3">{led.shopId}</td>
                      <td className="px-4 py-3 text-end font-mono tabular-nums font-semibold">
                        {led.commissionAmount.toFixed(3)}
                      </td>
                      <td className="px-4 py-3 text-end">
                        <select
                          value={led.status}
                          onChange={(e) =>
                            runAction('Updating settlement...', () =>
                              (onUpdateLedgerStatus ?? updateLedgerStatus)(
                                led.id,
                                e.target.value as 'pending' | 'invoiced' | 'settled'
                              )
                            )
                          }
                          className="px-2 py-1 bg-white border border-zinc-200 rounded text-xs"
                        >
                          <option value="pending">pending</option>
                          <option value="invoiced">invoiced</option>
                          <option value="settled">settled</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* Enterprise Subscriptions, Commission Rules, Payouts, B2B Wholesale & Audit Logs */}
          <AdminEnterpriseSections
            lang={lang}
            isSupportOnly={isSupport}
            allShops={allShops}
            b2bOrders={b2bOrders}
            plans={subscriptionPlans}
            subscriptions={businessSubscriptions}
            auditLogs={auditLogs}
            ledgerEntries={ledgerEntries}
            commissionAdjustments={commissionAdjustments}
            commissionRules={commissionRules}
            payouts={payouts}
            runAction={runAction}
            onAssignSubscription={onAssignSubscription}
            onUpdateShopSettings={onUpdateShopSettings}
            onSaveCommissionRule={onSaveCommissionRule}
            onCreatePayout={onCreatePayout}
            onUpdatePayoutStatus={onUpdatePayoutStatus}
          />

          {/* Disputes & Review Moderation */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-zinc-200 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#0B4A6F] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-[#FF6845]" />
                <span>Customer Disputes ({disputes.length})</span>
              </h2>
              {disputes.length === 0 ? (
                <p className="text-xs text-zinc-600">No active disputes.</p>
              ) : (
                disputes.map((d) => (
                  <div
                    key={d.id}
                    className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 text-xs space-y-2"
                  >
                    <div className="flex justify-between font-semibold">
                      <span className="font-mono">{d.orderNumber}</span>
                      <span className="text-[#0B4A6F] capitalize">{d.status}</span>
                    </div>
                    <p className="text-zinc-700">
                      {d.reason}: {d.details}
                    </p>
                    {d.status !== 'resolved' && (
                      <button
                        type="button"
                        onClick={() =>
                          runAction('Resolving dispute...', () =>
                            (onResolveDispute ?? resolveDispute)(
                              d.id,
                              'resolved',
                              'Resolved by Optics Arabia Support.'
                            )
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>Mark Resolved</span>
                      </button>
                    )}
                  </div>
                ))
              )}
            </section>

            <section className="bg-white border border-zinc-200 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#0B4A6F]">
                Review Moderation ({adminReviews.length})
              </h2>
              {adminReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 text-xs flex items-start justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-zinc-900">
                      {rev.customerName} · ★ {rev.rating}
                      {rev.reviewType === 'shop' ? ' (Shop)' : ''}
                    </p>
                    <p className="text-zinc-700 mt-0.5">{rev.comment}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      runAction('Moderating review...', () =>
                        (onModerateReview ?? moderateReview)(rev.id, !rev.isApproved)
                      )
                    }
                    className={`px-2.5 py-1 rounded border text-[11px] font-medium shrink-0 cursor-pointer ${
                      rev.isApproved
                        ? 'border-[#0B4A6F]/30 bg-[#0B4A6F]/10 text-[#0B4A6F]'
                        : 'border-zinc-200 bg-zinc-100 text-zinc-700'
                    }`}
                  >
                    {rev.isApproved ? 'Approved' : 'Hidden'}
                  </button>
                </div>
              ))}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
