import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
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
} from '../data/seedData.ts';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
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
  InventoryMovement,
  Invoice,
  Language,
  NotificationPreferences,
  OpticsAttribute,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Payout,
  Prescription,
  Product,
  ProductMaster,
  RetailOrderEvent,
  ReturnRequest,
  Review,
  Shop,
  StructuredAddress,
  SubscriptionPlan,
  UserProfile,
  WholesaleOrderStatusHistory,
  WholesalePaymentRecord,
  WholesalePaymentStatus,
  WholesaleProduct,
} from '../types/optics.ts';
import {
  canTransitionB2BStatus,
  canTransitionRetailStatus,
  computeOrderFinancials,
  createIdempotencyKey,
  evaluatePromoCode,
  formatStructuredAddress,
  isBusinessApproved,
  roundJOD,
} from '../utils/jordanOptics.ts';

function stripUndefinedValue(val: unknown): unknown {
  if (val === undefined) return undefined;
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) {
    return val.map(stripUndefinedValue).filter((item) => item !== undefined);
  }
  const proto = Object.getPrototypeOf(val);
  if (proto !== Object.prototype && proto !== null) {
    return val;
  }
  const nested: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    const cleaned = stripUndefinedValue(v);
    if (cleaned !== undefined) {
      nested[k] = cleaned;
    }
  }
  return nested;
}

function omitUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    const cleaned = stripUndefinedValue(val);
    if (cleaned !== undefined) {
      clean[key] = cleaned;
    }
  }
  return clean;
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `id_${Date.now()}`;
}

export function computeWholesaleTierPrice(item: WholesaleProduct, qty: number): {
  unitPrice: number;
  appliedTierMinQty?: number;
} {
  if (!item.tiers || item.tiers.length === 0) {
    return { unitPrice: item.baseWholesalePrice };
  }
  const sorted = [...item.tiers].sort((a, b) => b.minQty - a.minQty);
  const matched = sorted.find(
    (tier) => qty >= tier.minQty && (tier.maxQty === undefined || qty <= tier.maxQty)
  ) || sorted.find((tier) => qty >= tier.minQty);
  return matched
    ? { unitPrice: matched.unitPrice, appliedTierMinQty: matched.minQty }
    : { unitPrice: item.baseWholesalePrice };
}

export function validateWholesaleOrderQuantity(item: WholesaleProduct, qty: number): string | null {
  const todayIso = new Date().toISOString().slice(0, 10);
  if (item.availableFrom && todayIso < item.availableFrom) {
    return `This wholesale offer opens on ${item.availableFrom}.`;
  }
  if (item.availableUntil && todayIso > item.availableUntil) {
    return `This wholesale offer expired on ${item.availableUntil}.`;
  }
  if (!Number.isFinite(qty) || qty < item.moq) {
    return `Quantity must be at least MOQ (${item.moq} units).`;
  }
  const inc = item.quantityIncrement && item.quantityIncrement > 1 ? item.quantityIncrement : 1;
  if (inc > 1 && (qty - item.moq) % inc !== 0) {
    return `Quantity must follow increments of ${inc} above MOQ ${item.moq} (e.g. ${item.moq}, ${item.moq + inc}, ${item.moq + inc * 2}).`;
  }
  if (qty > item.stockAvailable) {
    return `Requested quantity (${qty}) exceeds available supplier stock (${item.stockAvailable}).`;
  }
  return null;
}

export async function syncUserProfile(
  uid: string,
  email: string,
  fullName: string,
  preferredLanguage: Language
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      return { ...data, uid };
    }
    const profile: UserProfile = {
      uid,
      email,
      fullName: fullName || email.split('@')[0] || 'Optics Arabia User',
      role: 'customer',
      preferredLanguage,
      isActive: true,
    };
    await setDoc(ref, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...profile,
      role: email === ADMIN_EMAIL ? 'admin' : 'customer',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchMarketplaceCatalog(): Promise<{
  shops: Shop[];
  categories: Category[];
  brands: Brand[];
  attributeGroups: AttributeGroup[];
  attributes: OpticsAttribute[];
  productMasters: ProductMaster[];
  products: Product[];
  reviews: Review[];
  fromFirestore: boolean;
}> {
  try {
    const [
      shopsSnap,
      catsSnap,
      brandsSnap,
      groupsSnap,
      attrsSnap,
      mastersSnap,
      prodsSnap,
      revsSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'shops'), where('isActive', '==', true))),
      getDocs(collection(db, 'categories')),
      getDocs(collection(db, 'brands')),
      getDocs(collection(db, 'attribute_groups')),
      getDocs(collection(db, 'attributes')),
      getDocs(collection(db, 'product_masters')),
      getDocs(query(collection(db, 'products'), where('isActive', '==', true))),
      getDocs(query(collection(db, 'reviews'), where('isApproved', '==', true))),
    ]);

    if (shopsSnap.empty && prodsSnap.empty) {
      return {
        shops: INITIAL_SHOPS,
        categories: INITIAL_CATEGORIES,
        brands: INITIAL_BRANDS,
        attributeGroups: INITIAL_ATTRIBUTE_GROUPS,
        attributes: INITIAL_ATTRIBUTES,
        productMasters: INITIAL_PRODUCT_MASTERS,
        products: INITIAL_PRODUCTS,
        reviews: INITIAL_REVIEWS,
        fromFirestore: false,
      };
    }

    return {
      shops: shopsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Shop)),
      categories: catsSnap.empty
        ? INITIAL_CATEGORIES
        : catsSnap.docs
            .map((d) => ({ id: d.id, ...d.data() } as Category))
            .sort((a, b) => a.sortOrder - b.sortOrder),
      brands: brandsSnap.empty
        ? INITIAL_BRANDS
        : brandsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Brand)),
      attributeGroups: groupsSnap.empty
        ? INITIAL_ATTRIBUTE_GROUPS
        : groupsSnap.docs
            .map((d) => ({ id: d.id, ...d.data() } as AttributeGroup))
            .sort((a, b) => a.sortOrder - b.sortOrder),
      attributes: attrsSnap.empty
        ? INITIAL_ATTRIBUTES
        : attrsSnap.docs
            .map((d) => ({ id: d.id, ...d.data() } as OpticsAttribute))
            .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
      productMasters: mastersSnap.empty
        ? INITIAL_PRODUCT_MASTERS
        : mastersSnap.docs.map((d) => ({ id: d.id, ...d.data() } as ProductMaster)),
      products: prodsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)),
      reviews: revsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Review)),
      fromFirestore: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function fetchAllShopsForAdmin(): Promise<Shop[]> {
  try {
    const snap = await getDocs(collection(db, 'shops'));
    return snap.empty
      ? INITIAL_SHOPS
      : snap.docs.map((d) => ({ id: d.id, ...d.data() } as Shop));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'shops');
  }
}

export async function fetchOwnerShops(ownerId: string): Promise<Shop[]> {
  try {
    const snap = await getDocs(query(collection(db, 'shops'), where('ownerId', '==', ownerId)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Shop));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'shops');
  }
}

export async function fetchShopProducts(shopOwnerId: string): Promise<Product[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'products'), where('shopOwnerId', '==', shopOwnerId))
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function fetchWholesaleCatalog(): Promise<WholesaleProduct[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'wholesale_products'), where('isActive', '==', true))
    );
    return snap.empty
      ? INITIAL_WHOLESALE_PRODUCTS
      : snap.docs.map((d) => ({ id: d.id, ...d.data() } as WholesaleProduct));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'wholesale_products');
  }
}

export async function fetchSupplierWholesaleCatalog(
  supplierOwnerId: string
): Promise<WholesaleProduct[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'wholesale_products'),
        where('supplierOwnerId', '==', supplierOwnerId)
      )
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as WholesaleProduct));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'wholesale_products');
  }
}

export async function saveWholesaleProduct(
  offer: WholesaleProduct,
  isNew: boolean
): Promise<void> {
  const path = `wholesale_products/${offer.id}`;
  try {
    const { id, ...rest } = offer;
    if (isNew) {
      await setDoc(doc(db, 'wholesale_products', id), omitUndefined({ ...rest }));
    } else {
      await updateDoc(doc(db, 'wholesale_products', id), omitUndefined({ ...rest }));
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeWholesaleProduct(wholesaleId: string): Promise<void> {
  const path = `wholesale_products/${wholesaleId}`;
  try {
    await deleteDoc(doc(db, 'wholesale_products', wholesaleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCustomerOrders(customerId: string): Promise<Order[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'orders'),
        where('customerId', '==', customerId),
        orderBy('createdAt', 'desc')
      )
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchShopOrders(shopOwnerId: string): Promise<Order[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'orders'),
        where('shopOwnerId', '==', shopOwnerId),
        orderBy('createdAt', 'desc')
      )
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchAllOrdersForAdmin(): Promise<Order[]> {
  try {
    const snap = await getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc')));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchOrderItems(orderId: string): Promise<OrderItem[]> {
  const path = `orders/${orderId}/items`;
  try {
    const snap = await getDocs(collection(db, 'orders', orderId, 'items'));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as OrderItem));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCommissionLedger(
  shopOwnerId: string | null,
  isAdmin: boolean
): Promise<CommissionLedger[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'commission_ledger'), orderBy('createdAt', 'desc'))
      : query(
          collection(db, 'commission_ledger'),
          where('shopOwnerId', '==', shopOwnerId || ''),
          orderBy('createdAt', 'desc')
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as CommissionLedger));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'commission_ledger');
  }
}

export async function fetchB2BOrders(
  buyerOwnerId: string | null,
  isAdmin: boolean,
  supplierOwnerId?: string | null
): Promise<B2BOrder[]> {
  try {
    if (isAdmin) {
      const snap = await getDocs(query(collection(db, 'b2b_orders'), orderBy('createdAt', 'desc')));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() } as B2BOrder));
    }
    const queries = [];
    if (buyerOwnerId) {
      queries.push(
        getDocs(
          query(
            collection(db, 'b2b_orders'),
            where('buyerOwnerId', '==', buyerOwnerId),
            orderBy('createdAt', 'desc')
          )
        )
      );
    }
    if (supplierOwnerId) {
      queries.push(
        getDocs(
          query(
            collection(db, 'b2b_orders'),
            where('supplierOwnerId', '==', supplierOwnerId),
            orderBy('createdAt', 'desc')
          )
        )
      );
    }
    const snaps = await Promise.all(queries);
    const seen = new Map<string, B2BOrder>();
    for (const s of snaps) {
      for (const d of s.docs) {
        seen.set(d.id, { id: d.id, ...d.data() } as B2BOrder);
      }
    }
    return Array.from(seen.values());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'b2b_orders');
  }
}

export async function fetchDisputes(
  uid: string,
  role: 'customer' | 'shop_owner' | 'admin'
): Promise<Dispute[]> {
  try {
    const q =
      role === 'admin'
        ? query(collection(db, 'disputes'), orderBy('createdAt', 'desc'))
        : role === 'shop_owner'
          ? query(
              collection(db, 'disputes'),
              where('shopOwnerId', '==', uid),
              orderBy('createdAt', 'desc')
            )
          : query(
              collection(db, 'disputes'),
              where('customerId', '==', uid),
              orderBy('createdAt', 'desc')
            );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Dispute));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'disputes');
  }
}

export async function fetchAllReviewsForAdmin(): Promise<Review[]> {
  try {
    const snap = await getDocs(query(collection(db, 'reviews'), orderBy('createdAt', 'desc')));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Review));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function fetchBusinessDocuments(
  businessId: string | null,
  isAdmin: boolean
): Promise<BusinessDocument[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'business_documents'))
      : query(
          collection(db, 'business_documents'),
          where('businessId', '==', businessId || '')
        );
    const snap = await getDocs(q);
    return snap.empty && isAdmin
      ? INITIAL_BUSINESS_DOCS
      : snap.docs.map((d) => ({ id: d.id, ...d.data() } as BusinessDocument));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'business_documents');
  }
}

export async function submitBusinessDocument(
  docData: Omit<BusinessDocument, 'id' | 'status' | 'createdAt'>
): Promise<BusinessDocument> {
  const id = sanitizeId(`doc_${docData.businessId}_${Date.now().toString(36)}`);
  const payload: BusinessDocument = {
    ...docData,
    id,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  try {
    await setDoc(doc(db, 'business_documents', id), omitUndefined({ ...payload }));
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `business_documents/${id}`);
  }
}

export async function reviewBusinessDocument(
  docId: string,
  status: 'approved' | 'rejected',
  reviewedById: string,
  notes?: string
): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'business_documents', docId),
      omitUndefined({
        status,
        reviewedById,
        reviewedAt: new Date().toISOString(),
        notes,
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `business_documents/${docId}`);
  }
}

export async function fetchVerificationEvents(
  businessId: string | null,
  isAdmin: boolean
): Promise<BusinessVerificationEvent[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'verification_events'))
      : query(
          collection(db, 'verification_events'),
          where('businessId', '==', businessId || '')
        );
    const snap = await getDocs(q);
    return snap.empty && isAdmin
      ? INITIAL_VERIFICATION_EVENTS
      : snap.docs.map((d) => ({ id: d.id, ...d.data() } as BusinessVerificationEvent));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'verification_events');
  }
}

export async function recordVerificationEvent(
  event: Omit<BusinessVerificationEvent, 'id' | 'createdAt'>
): Promise<BusinessVerificationEvent> {
  const id = sanitizeId(`ver_${event.businessId}_${Date.now().toString(36)}`);
  const full: BusinessVerificationEvent = {
    ...event,
    id,
    createdAt: new Date().toISOString(),
  };
  try {
    await setDoc(doc(db, 'verification_events', id), omitUndefined({ ...full }));
    return full;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `verification_events/${id}`);
  }
}

export async function fetchBusinessMemberships(
  businessId: string | null,
  isAdmin: boolean
): Promise<BusinessMembership[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'memberships'))
      : query(collection(db, 'memberships'), where('businessId', '==', businessId || ''));
    const snap = await getDocs(q);
    return snap.empty && isAdmin
      ? INITIAL_MEMBERSHIPS
      : snap.docs.map((d) => ({ id: d.id, ...d.data() } as BusinessMembership));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'memberships');
  }
}

export async function saveBusinessMembership(
  membership: BusinessMembership,
  isNew: boolean
): Promise<void> {
  const deterministicId = isNew
    ? sanitizeId(`${membership.businessId}__${membership.userId}`)
    : sanitizeId(membership.id);
  const path = `memberships/${deterministicId}`;
  try {
    if (isNew) {
      await setDoc(
        doc(db, 'memberships', deterministicId),
        omitUndefined({ ...membership, id: deterministicId })
      );
    } else {
      await updateDoc(doc(db, 'memberships', deterministicId), omitUndefined({ ...membership }));
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeBusinessMembership(membershipId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'memberships', membershipId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `memberships/${membershipId}`);
  }
}

export async function fetchSubscriptionPlans(): Promise<SubscriptionPlan[]> {
  try {
    const snap = await getDocs(collection(db, 'subscription_plans'));
    return snap.empty
      ? INITIAL_SUBSCRIPTION_PLANS
      : snap.docs.map((d) => ({ id: d.id, ...d.data() } as SubscriptionPlan));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subscription_plans');
  }
}

export async function fetchBusinessSubscriptions(): Promise<BusinessSubscription[]> {
  try {
    const snap = await getDocs(collection(db, 'business_subscriptions'));
    return snap.empty
      ? INITIAL_BUSINESS_SUBSCRIPTIONS
      : snap.docs.map((d) => ({ id: d.id, ...d.data() } as BusinessSubscription));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'business_subscriptions');
  }
}

export async function assignBusinessSubscription(
  sub: BusinessSubscription
): Promise<void> {
  const path = `business_subscriptions/${sub.id}`;
  try {
    await setDoc(doc(db, 'business_subscriptions', sub.id), omitUndefined({ ...sub }));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAuditLogs(): Promise<AuditLog[]> {
  try {
    const snap = await getDocs(collection(db, 'audit_logs'));
    return snap.empty
      ? INITIAL_AUDIT_LOGS
      : snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as AuditLog))
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'audit_logs');
  }
}

export async function logAuditEvent(
  entry: Omit<AuditLog, 'id' | 'createdAt'>
): Promise<AuditLog> {
  const id = sanitizeId(`aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const full: AuditLog = {
    ...entry,
    id,
    createdAt: new Date().toISOString(),
  };
  try {
    await setDoc(doc(db, 'audit_logs', id), omitUndefined({ ...full }));
    return full;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `audit_logs/${id}`);
  }
}

export async function seedDatabaseToFirestore(): Promise<void> {
  try {
    const batch1 = writeBatch(db);
    for (const cat of INITIAL_CATEGORIES) {
      batch1.set(doc(db, 'categories', cat.id), omitUndefined({ ...cat }));
    }
    for (const br of INITIAL_BRANDS) {
      batch1.set(doc(db, 'brands', br.id), omitUndefined({ ...br }));
    }
    for (const grp of INITIAL_ATTRIBUTE_GROUPS) {
      batch1.set(doc(db, 'attribute_groups', grp.id), omitUndefined({ ...grp }));
    }
    for (const attr of INITIAL_ATTRIBUTES) {
      batch1.set(doc(db, 'attributes', attr.id), omitUndefined({ ...attr }));
    }
    for (const pm of INITIAL_PRODUCT_MASTERS) {
      batch1.set(doc(db, 'product_masters', pm.id), omitUndefined({ ...pm }));
    }
    for (const plan of INITIAL_SUBSCRIPTION_PLANS) {
      batch1.set(doc(db, 'subscription_plans', plan.id), omitUndefined({ ...plan }));
    }
    for (const shop of INITIAL_SHOPS) {
      const { id, ...rest } = shop;
      batch1.set(
        doc(db, 'shops', id),
        omitUndefined({
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
    for (const ws of INITIAL_WHOLESALE_PRODUCTS) {
      const { id, ...rest } = ws;
      batch1.set(doc(db, 'wholesale_products', id), omitUndefined({ ...rest }));
    }
    await batch1.commit();

    const batch2 = writeBatch(db);
    for (const prod of INITIAL_PRODUCTS) {
      const { id, ...rest } = prod;
      batch2.set(
        doc(db, 'products', id),
        omitUndefined({
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
    for (const mem of INITIAL_MEMBERSHIPS) {
      batch2.set(doc(db, 'memberships', mem.id), omitUndefined({ ...mem }));
    }
    for (const d of INITIAL_BUSINESS_DOCS) {
      batch2.set(doc(db, 'business_documents', d.id), omitUndefined({ ...d }));
    }
    for (const ev of INITIAL_VERIFICATION_EVENTS) {
      batch2.set(doc(db, 'verification_events', ev.id), omitUndefined({ ...ev }));
    }
    for (const sub of INITIAL_BUSINESS_SUBSCRIPTIONS) {
      batch2.set(doc(db, 'business_subscriptions', sub.id), omitUndefined({ ...sub }));
    }
    for (const log of INITIAL_AUDIT_LOGS) {
      batch2.set(doc(db, 'audit_logs', log.id), omitUndefined({ ...log }));
    }
    await batch2.commit();

    const batch3 = writeBatch(db);
    for (const rev of INITIAL_REVIEWS) {
      const { id, ...rest } = rev;
      batch3.set(
        doc(db, 'reviews', id),
        omitUndefined({
          ...rest,
          createdAt: serverTimestamp(),
        })
      );
    }
    await batch3.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed');
  }
}

export async function fetchCustomerPrescriptions(customerId: string): Promise<Prescription[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'prescriptions'), where('customerId', '==', customerId))
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as Prescription))
      .sort((a, b) => (b.issueDate || '').localeCompare(a.issueDate || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'prescriptions');
  }
}

export async function savePrescription(rx: Prescription, isNew: boolean): Promise<void> {
  const path = `prescriptions/${rx.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'prescriptions', rx.id), omitUndefined({ ...rx }));
    } else {
      await updateDoc(doc(db, 'prescriptions', rx.id), omitUndefined({ ...rx }));
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deletePrescription(rxId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'prescriptions', rxId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `prescriptions/${rxId}`);
  }
}

export async function fetchInvoices(
  uid: string | null,
  role: 'customer' | 'shop_owner' | 'admin'
): Promise<Invoice[]> {
  try {
    const q =
      role === 'admin'
        ? query(collection(db, 'invoices'))
        : role === 'shop_owner'
          ? query(collection(db, 'invoices'), where('shopOwnerId', '==', uid || ''))
          : query(collection(db, 'invoices'), where('customerId', '==', uid || ''));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as Invoice))
      .sort((a, b) => (b.issuedAt || '').localeCompare(a.issuedAt || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'invoices');
  }
}

export async function fetchReturns(
  uid: string | null,
  role: 'customer' | 'shop_owner' | 'admin'
): Promise<ReturnRequest[]> {
  try {
    const q =
      role === 'admin'
        ? query(collection(db, 'returns'))
        : role === 'shop_owner'
          ? query(collection(db, 'returns'), where('shopOwnerId', '==', uid || ''))
          : query(collection(db, 'returns'), where('customerId', '==', uid || ''));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as ReturnRequest))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'returns');
  }
}

export async function fetchCommissionAdjustments(
  shopOwnerId: string | null,
  isAdmin: boolean
): Promise<CommissionAdjustment[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'commission_adjustments'))
      : query(
          collection(db, 'commission_adjustments'),
          where('shopOwnerId', '==', shopOwnerId || '')
        );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as CommissionAdjustment))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'commission_adjustments');
  }
}

export async function fetchInventoryMovements(
  shopOwnerId: string | null,
  isAdmin: boolean
): Promise<InventoryMovement[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'inventory_movements'))
      : query(
          collection(db, 'inventory_movements'),
          where('shopOwnerId', '==', shopOwnerId || '')
        );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as InventoryMovement))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'inventory_movements');
  }
}

export async function fetchUserNotifications(recipientUid: string): Promise<AppNotification[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'notifications'), where('recipientUid', '==', recipientUid))
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as AppNotification))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function createNotification(
  payload: Omit<AppNotification, 'id' | 'isRead' | 'createdAt'>
): Promise<void> {
  const id = sanitizeId(`ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  try {
    await setDoc(
      doc(db, 'notifications', id),
      omitUndefined({
        ...payload,
        isRead: false,
        createdAt: new Date().toISOString(),
      })
    );
  } catch (err) {
    console.warn('Notification dispatch skipped:', err);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function createOrderWithCommission(params: {
  shop: Shop;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerCity: string;
  customerAddress: string;
  structuredAddress?: StructuredAddress;
  orderLocale?: Language;
  shippingMethod?: string;
  paymentMethod: PaymentMethod;
  shippingCost: number;
  discountAmount?: number;
  promoCode?: string;
  idempotencyKey?: string;
  prescriptionId?: string;
  prescriptionConsent?: boolean;
  notes?: string;
  items: CartItem[];
}): Promise<{ orderId: string; orderNumber: string }> {
  if (!isBusinessApproved(params.shop)) {
    throw new Error('This optical shop is not currently verified for new retail orders.');
  }
  const orderId = sanitizeId(`ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const orderNumber = `OA-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const invoiceNumber = `INV-JO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const idemKey = sanitizeId(
    params.idempotencyKey || createIdempotencyKey('ord', `${params.shop.id}_${params.customerId}`)
  );

  const now = new Date();
  const nowIso = now.toISOString();
  const periodMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const fullAddress =
    params.customerAddress.trim() ||
    (params.structuredAddress ? formatStructuredAddress(params.structuredAddress, params.orderLocale) : '');

  const initialEvent: RetailOrderEvent = {
    id: `ev_${Date.now()}_init`,
    orderId,
    toStatus: 'pending',
    actorId: params.customerId,
    actorName: params.customerName.trim(),
    note: `Submitted via ${params.paymentMethod.toUpperCase()}`,
    createdAt: nowIso,
  };

  let persistedResult = { orderId, orderNumber };
  let authoritativeTotal = 0;

  try {
    await runTransaction(db, async (tx) => {
      const idemRef = doc(db, 'idempotency_keys', idemKey);
      const idemSnap = await tx.get(idemRef);
      if (idemSnap.exists()) {
        const existingIdem = idemSnap.data() as { orderId: string; orderNumber: string };
        persistedResult = {
          orderId: existingIdem.orderId,
          orderNumber: existingIdem.orderNumber,
        };
        return;
      }

      const shopRef = doc(db, 'shops', params.shop.id);
      const shopSnap = await tx.get(shopRef);
      const authoritativeShop = shopSnap.exists() ? ({ id: shopSnap.id, ...shopSnap.data() } as Shop) : params.shop;
      if (!isBusinessApproved(authoritativeShop)) {
        throw new Error('This optical shop is not currently verified for new retail orders.');
      }

      const productSnaps = await Promise.all(
        params.items.map((item) => tx.get(doc(db, 'products', item.productId)))
      );

      let authoritativeSubtotal = 0;
      const resolvedItems: CartItem[] = [];

      for (let i = 0; i < params.items.length; i++) {
        const item = params.items[i];
        const snap = productSnaps[i];
        let resolvedUnitPrice = item.unitPrice;
        if (snap.exists()) {
          const data = snap.data() as Product;
          if (data.shopId !== authoritativeShop.id || data.deletedAt || !data.isActive) {
            throw new Error(`Product ${item.nameEn} is unavailable from this shop.`);
          }

          let nextVariants = data.variants ? [...data.variants] : undefined;
          if (item.variantId && nextVariants) {
            const vIdx = nextVariants.findIndex((v) => v.id === item.variantId);
            if (vIdx === -1) {
              throw new Error(`Selected variant for ${item.nameEn} is no longer available.`);
            }
            const variant = nextVariants[vIdx];
            if (variant.stockQuantity < item.quantity) {
              throw new Error(
                `Insufficient variant stock for ${item.nameEn} (${variant.name}: ${variant.stockQuantity} left).`
              );
            }
            resolvedUnitPrice = variant.price;
            nextVariants[vIdx] = {
              ...variant,
              stockQuantity: variant.stockQuantity - item.quantity,
            };
          } else {
            resolvedUnitPrice = data.basePrice;
          }

          if (data.stockQuantity < item.quantity) {
            throw new Error(
              `Insufficient stock for ${item.nameEn} (${data.stockQuantity} left).`
            );
          }

          const nextStock = data.stockQuantity - item.quantity;
          const nextReserved = (data.reservedQuantity ?? 0) + item.quantity;
          tx.update(
            snap.ref,
            omitUndefined({
              stockQuantity: nextStock,
              reservedQuantity: nextReserved,
              variants: nextVariants,
              soldCount: (data.soldCount ?? 0) + item.quantity,
              updatedAt: serverTimestamp(),
            })
          );

          const movId = sanitizeId(`mov_${orderId}_${i}`);
          tx.set(
            doc(db, 'inventory_movements', movId),
            omitUndefined({
              productId: item.productId,
              productName: item.nameEn,
              sku: item.sku,
              shopId: authoritativeShop.id,
              shopOwnerId: authoritativeShop.ownerId,
              movementType: 'order_reserved',
              quantityDelta: -item.quantity,
              previousStock: data.stockQuantity,
              newStock: nextStock,
              referenceId: orderId,
              referenceNumber: orderNumber,
              performedById: params.customerId,
              performedByName: params.customerName.trim(),
              notes: item.variantId
                ? `Reserved variant ${item.variantName || item.variantId} at retail checkout`
                : 'Reserved at retail checkout',
              createdAt: nowIso,
            })
          );
        }

        authoritativeSubtotal = roundJOD(
          authoritativeSubtotal + resolvedUnitPrice * item.quantity
        );
        resolvedItems.push({ ...item, unitPrice: resolvedUnitPrice });
      }

      const matchedZone = authoritativeShop.shippingZones?.find((z) =>
        z.cities.includes(params.customerCity)
      );
      const authoritativeShipping = matchedZone ? matchedZone.price : params.shippingCost;
      const promoResult = params.promoCode
        ? evaluatePromoCode(params.promoCode, authoritativeSubtotal)
        : null;
      const authoritativeDiscount = promoResult?.valid ? promoResult.discountAmount : 0;

      const financials = computeOrderFinancials({
        subtotal: authoritativeSubtotal,
        shippingCost: authoritativeShipping,
        discountAmount: authoritativeDiscount,
        commissionRate: authoritativeShop.commissionRate ?? 10,
      });
      authoritativeTotal = financials.totalAmount;

      tx.set(idemRef, {
        key: idemKey,
        orderId,
        orderNumber,
        userId: params.customerId,
        kind: 'retail_order',
        createdAt: nowIso,
      });

      const orderRef = doc(db, 'orders', orderId);
      tx.set(
        orderRef,
        omitUndefined({
          orderNumber,
          shopId: authoritativeShop.id,
          shopOwnerId: authoritativeShop.ownerId,
          customerId: params.customerId,
          customerName: params.customerName.trim(),
          customerPhone: params.customerPhone.trim(),
          customerEmail: params.customerEmail?.trim() || undefined,
          customerCity: params.customerCity,
          customerAddress: fullAddress,
          structuredAddress: params.structuredAddress,
          orderLocale: params.orderLocale || 'en',
          shippingMethod: matchedZone?.name || params.shippingMethod || `${params.customerCity} Delivery`,
          status: 'pending',
          paymentMethod: params.paymentMethod,
          paymentStatus: 'pending',
          currency: 'JOD',
          subtotal: financials.subtotal,
          discountAmount: financials.discountAmount,
          promoCode: promoResult?.valid ? promoResult.code : undefined,
          taxRate: financials.taxRate,
          taxableAmount: financials.taxableAmount,
          taxAmount: financials.taxAmount,
          shippingCost: financials.shippingCost,
          totalAmount: financials.totalAmount,
          commissionRate: financials.commissionRate,
          commissionAmount: financials.commissionAmount,
          idempotencyKey: idemKey,
          prescriptionId: params.prescriptionId,
          prescriptionConsent: params.prescriptionConsent,
          statusHistory: [initialEvent],
          notes: params.notes?.trim() || undefined,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      resolvedItems.forEach((item, index) => {
        const itemId = sanitizeId(`itm_${index}_${item.productId}`);
        tx.set(
          doc(db, 'orders', orderId, 'items', itemId),
          omitUndefined({
            orderId,
            customerId: params.customerId,
            shopOwnerId: authoritativeShop.ownerId,
            productId: item.productId,
            variantId: item.variantId,
            productName: item.nameEn,
            productNameEnSnapshot: item.nameEn,
            productNameArSnapshot: item.nameAr,
            brandSnapshot: item.brandName,
            sku: item.sku,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            totalPrice: roundJOD(item.unitPrice * item.quantity),
            attributesSnapshot: item.attributesSnapshot,
          })
        );
      });

      const ledgerId = sanitizeId(`led_${orderId}`);
      tx.set(
        doc(db, 'commission_ledger', ledgerId),
        omitUndefined({
          shopId: authoritativeShop.id,
          shopOwnerId: authoritativeShop.ownerId,
          customerId: params.customerId,
          orderId,
          orderNumber,
          orderTotal: financials.totalAmount,
          commissionRate: financials.commissionRate,
          commissionAmount: financials.commissionAmount,
          status: 'pending',
          periodMonth,
          createdAt: serverTimestamp(),
        })
      );

      const invoiceId = sanitizeId(`inv_${orderId}`);
      tx.set(
        doc(db, 'invoices', invoiceId),
        omitUndefined({
          invoiceNumber,
          invoiceType: 'tax_invoice',
          orderId,
          orderNumber,
          shopId: authoritativeShop.id,
          shopOwnerId: authoritativeShop.ownerId,
          customerId: params.customerId,
          sellerLegalName: authoritativeShop.legalNameEn || authoritativeShop.nameEn,
          sellerRegistrationNumber: authoritativeShop.registrationNumber,
          sellerTaxNumber: authoritativeShop.taxNumber,
          sellerLicenseNumber: authoritativeShop.licenseNumber,
          buyerName: params.customerName.trim(),
          buyerPhone: params.customerPhone.trim(),
          buyerAddress: `${fullAddress}, ${params.customerCity}`,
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
        })
      );
    });

    if (authoritativeTotal > 0) {
      await createNotification({
        recipientUid: params.shop.ownerId,
        recipientBusinessId: params.shop.id,
        category: 'order',
        titleEn: `New Retail Order ${persistedResult.orderNumber}`,
        titleAr: `طلب تجزئة جديد ${persistedResult.orderNumber}`,
        bodyEn: `${params.customerName.trim()} placed a ${authoritativeTotal.toFixed(3)} JOD order.`,
        bodyAr: `أرسل ${params.customerName.trim()} طلباً بقيمة ${authoritativeTotal.toFixed(3)} د.أ.`,
        relatedId: persistedResult.orderId,
      });
    }

    return persistedResult;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
  }
}

export async function updateOrderStatus(
  orderId: string,
  updates: {
    status: OrderStatus;
    paymentStatus?: PaymentStatus;
    trackingNumber?: string;
    paymentReference?: string;
    paymentNote?: string;
    cancelReason?: string;
    actorId?: string;
    actorName?: string;
    note?: string;
  }
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    const orderRef = doc(db, 'orders', orderId);
    const snap = await getDoc(orderRef);
    const current = snap.exists() ? (snap.data() as Order) : null;
    if (current && !canTransitionRetailStatus(current.status, updates.status)) {
      throw new Error(
        `Invalid retail order status transition from ${current.status} to ${updates.status}.`
      );
    }
    const nowIso = new Date().toISOString();
    const nextEvent: RetailOrderEvent = {
      id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      orderId,
      fromStatus: current?.status,
      toStatus: updates.status,
      actorId: updates.actorId,
      actorName: updates.actorName,
      note: updates.note || updates.cancelReason,
      createdAt: nowIso,
    };
    const nextHistory = [...(current?.statusHistory || []), nextEvent];
    const paidAt =
      updates.paymentStatus === 'paid' || updates.paymentStatus === 'cod_collected'
        ? current?.paidAt || nowIso
        : current?.paidAt;

    await updateDoc(
      orderRef,
      omitUndefined({
        status: updates.status,
        paymentStatus: updates.paymentStatus,
        trackingNumber: updates.trackingNumber,
        paymentReference: updates.paymentReference,
        paymentNote: updates.paymentNote,
        paidAt,
        cancelledAt: updates.status === 'cancelled' ? nowIso : current?.cancelledAt,
        cancelReason: updates.cancelReason,
        statusHistory: nextHistory,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelRetailOrderWithRestock(params: {
  order: Order;
  actorId: string;
  actorName: string;
  cancelReason: string;
}): Promise<void> {
  if (!['pending', 'confirmed', 'preparing', 'processing'].includes(params.order.status)) {
    throw new Error('Only orders before shipment can be cancelled with automatic restock.');
  }
  const isShopOrAdmin = params.actorId === params.order.shopOwnerId;
  if (!isShopOrAdmin && params.actorId === params.order.customerId) {
    await updateOrderStatus(params.order.id, {
      status: 'cancelled',
      cancelReason: params.cancelReason,
      actorId: params.actorId,
      actorName: params.actorName,
      note: params.cancelReason,
    });
    return;
  }
  const nowIso = new Date().toISOString();
  const items = await fetchOrderItems(params.order.id);
  try {
    await runTransaction(db, async (tx) => {
      const orderRef = doc(db, 'orders', params.order.id);
      const orderSnap = await tx.get(orderRef);
      const current = (orderSnap.data() as Order) || params.order;
      const prodSnaps = await Promise.all(
        items.map((it) => tx.get(doc(db, 'products', it.productId)))
      );

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const snap = prodSnaps[i];
        if (snap.exists()) {
          const pData = snap.data() as Product;
          const nextStock = pData.stockQuantity + it.quantity;
          const nextReserved = Math.max(0, (pData.reservedQuantity ?? 0) - it.quantity);
          let nextVariants = pData.variants;
          if (it.variantId && Array.isArray(pData.variants)) {
            const vIdx = pData.variants.findIndex((v) => v.id === it.variantId);
            if (vIdx >= 0) {
              nextVariants = [...pData.variants];
              nextVariants[vIdx] = {
                ...pData.variants[vIdx],
                stockQuantity: pData.variants[vIdx].stockQuantity + it.quantity,
              };
            }
          }
          tx.update(
            snap.ref,
            omitUndefined({
              stockQuantity: nextStock,
              reservedQuantity: nextReserved,
              variants: nextVariants,
              updatedAt: serverTimestamp(),
            })
          );
          tx.set(
            doc(db, 'inventory_movements', sanitizeId(`mov_cancel_${params.order.id}_${i}`)),
            omitUndefined({
              productId: it.productId,
              productName: it.productName,
              sku: it.sku || '',
              shopId: params.order.shopId,
              shopOwnerId: params.order.shopOwnerId,
              movementType: 'order_cancelled_restock',
              quantityDelta: it.quantity,
              previousStock: pData.stockQuantity,
              newStock: nextStock,
              referenceId: params.order.id,
              referenceNumber: params.order.orderNumber,
              performedById: params.actorId,
              performedByName: params.actorName,
              notes: params.cancelReason,
              createdAt: nowIso,
            })
          );
        }
      }

      const nextHistory: RetailOrderEvent[] = [
        ...(current.statusHistory || []),
        {
          id: `ev_${Date.now()}_cancel`,
          orderId: params.order.id,
          fromStatus: current.status,
          toStatus: 'cancelled',
          actorId: params.actorId,
          actorName: params.actorName,
          note: params.cancelReason,
          createdAt: nowIso,
        },
      ];
      tx.update(
        orderRef,
        omitUndefined({
          status: 'cancelled',
          cancelledAt: nowIso,
          cancelReason: params.cancelReason,
          statusHistory: nextHistory,
          updatedAt: serverTimestamp(),
        })
      );

      if (params.order.commissionAmount > 0) {
        const adjId = sanitizeId(`cadj_cancel_${params.order.id}`);
        tx.set(
          doc(db, 'commission_adjustments', adjId),
          omitUndefined({
            ledgerId: sanitizeId(`led_${params.order.id}`),
            shopId: params.order.shopId,
            shopOwnerId: params.order.shopOwnerId,
            orderId: params.order.id,
            orderNumber: params.order.orderNumber,
            reason: 'customer_cancellation',
            adjustmentAmount: -roundJOD(params.order.commissionAmount),
            notes: params.cancelReason,
            createdById: params.actorId,
            createdAt: nowIso,
          })
        );
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${params.order.id}`);
  }
}

export async function requestRetailReturn(params: {
  order: Order;
  reason: string;
  itemCondition: ReturnRequest['itemCondition'];
  restockItems: boolean;
}): Promise<ReturnRequest> {
  if (!['delivered', 'completed'].includes(params.order.status)) {
    throw new Error('Returns can only be requested after delivery.');
  }
  const returnId = sanitizeId(`ret_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const nowIso = new Date().toISOString();
  const request: ReturnRequest = {
    id: returnId,
    orderId: params.order.id,
    orderNumber: params.order.orderNumber,
    shopId: params.order.shopId,
    shopOwnerId: params.order.shopOwnerId,
    customerId: params.order.customerId,
    customerName: params.order.customerName,
    reason: params.reason.trim(),
    itemCondition: params.itemCondition,
    requestedRefundAmount: roundJOD(params.order.subtotal - (params.order.discountAmount || 0)),
    restockItems: params.restockItems,
    status: 'requested',
    createdAt: nowIso,
  };
  try {
    await setDoc(doc(db, 'returns', returnId), omitUndefined({ ...request }));
    await updateOrderStatus(params.order.id, {
      status: 'return_requested',
      actorId: params.order.customerId,
      actorName: params.order.customerName,
      note: `Return requested (${params.itemCondition}): ${params.reason.trim()}`,
    });
    await createNotification({
      recipientUid: params.order.shopOwnerId,
      recipientBusinessId: params.order.shopId,
      category: 'return',
      titleEn: `Return Request on ${params.order.orderNumber}`,
      titleAr: `طلب إرجاع للطلب ${params.order.orderNumber}`,
      bodyEn: `${params.order.customerName} requested a return (${params.itemCondition}).`,
      bodyAr: `طلب ${params.order.customerName} إرجاع الطلب (${params.reason.trim()}).`,
      relatedId: returnId,
    });
    return request;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `returns/${returnId}`);
  }
}

export async function processRetailReturnRefund(params: {
  returnReq: ReturnRequest;
  order: Order;
  shop: Shop;
  decision: 'approved' | 'rejected' | 'refunded';
  actorId: string;
  actorName: string;
  shopNotes?: string;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  const items = params.decision === 'rejected' ? [] : await fetchOrderItems(params.order.id);
  try {
    await runTransaction(db, async (tx) => {
      const retRef = doc(db, 'returns', params.returnReq.id);
      const orderRef = doc(db, 'orders', params.order.id);
      const orderSnap = await tx.get(orderRef);
      const current = (orderSnap.data() as Order) || params.order;

      const nextOrderStatus: OrderStatus =
        params.decision === 'rejected'
          ? 'completed'
          : params.decision === 'approved'
            ? 'returned'
            : 'refunded';

      if (params.decision !== 'rejected' && params.returnReq.restockItems) {
        const prodSnaps = await Promise.all(
          items.map((it) => tx.get(doc(db, 'products', it.productId)))
        );
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          const snap = prodSnaps[i];
          if (snap.exists()) {
            const pData = snap.data() as Product;
            const nextStock = pData.stockQuantity + it.quantity;
            const nextReserved = Math.max(0, (pData.reservedQuantity ?? 0) - it.quantity);
            let nextVariants = pData.variants;
            if (it.variantId && Array.isArray(pData.variants)) {
              const vIdx = pData.variants.findIndex((v) => v.id === it.variantId);
              if (vIdx >= 0) {
                nextVariants = [...pData.variants];
                nextVariants[vIdx] = {
                  ...pData.variants[vIdx],
                  stockQuantity: pData.variants[vIdx].stockQuantity + it.quantity,
                };
              }
            }
            tx.update(
              snap.ref,
              omitUndefined({
                stockQuantity: nextStock,
                reservedQuantity: nextReserved,
                variants: nextVariants,
                updatedAt: serverTimestamp(),
              })
            );
            tx.set(
              doc(db, 'inventory_movements', sanitizeId(`mov_ret_${params.returnReq.id}_${i}`)),
              omitUndefined({
                productId: it.productId,
                productName: it.productName,
                sku: it.sku || '',
                shopId: params.order.shopId,
                shopOwnerId: params.order.shopOwnerId,
                movementType: 'return_restocked',
                quantityDelta: it.quantity,
                previousStock: pData.stockQuantity,
                newStock: nextStock,
                referenceId: params.order.id,
                referenceNumber: params.order.orderNumber,
                performedById: params.actorId,
                performedByName: params.actorName,
                notes: params.shopNotes || 'Return approved and restocked',
                createdAt: nowIso,
              })
            );
          }
        }
      }

      tx.update(
        retRef,
        omitUndefined({
          status: params.decision,
          approvedRefundAmount:
            params.decision === 'rejected' ? 0 : params.returnReq.requestedRefundAmount,
          shopNotes: params.shopNotes,
          resolvedAt: nowIso,
        })
      );

      const nextHistory: RetailOrderEvent[] = [
        ...(current.statusHistory || []),
        {
          id: `ev_${Date.now()}_ret`,
          orderId: params.order.id,
          fromStatus: current.status,
          toStatus: nextOrderStatus,
          actorId: params.actorId,
          actorName: params.actorName,
          note: params.shopNotes || `Return ${params.decision}`,
          createdAt: nowIso,
        },
      ];
      tx.update(
        orderRef,
        omitUndefined({
          status: nextOrderStatus,
          paymentStatus: params.decision === 'refunded' ? 'refunded' : current.paymentStatus,
          statusHistory: nextHistory,
          updatedAt: serverTimestamp(),
        })
      );

      if (params.decision !== 'rejected' && params.order.commissionAmount > 0) {
        tx.set(
          doc(db, 'commission_adjustments', sanitizeId(`cadj_ret_${params.returnReq.id}`)),
          omitUndefined({
            ledgerId: sanitizeId(`led_${params.order.id}`),
            shopId: params.order.shopId,
            shopOwnerId: params.order.shopOwnerId,
            orderId: params.order.id,
            orderNumber: params.order.orderNumber,
            reason: 'return_refund',
            adjustmentAmount: -roundJOD(params.order.commissionAmount),
            notes: params.shopNotes || 'Commission reversed on approved retail return',
            createdById: params.actorId,
            createdAt: nowIso,
          })
        );

        const cnFin = computeOrderFinancials({
          subtotal: params.returnReq.requestedRefundAmount,
          shippingCost: 0,
          discountAmount: 0,
          commissionRate: params.order.commissionRate,
        });
        tx.set(
          doc(db, 'invoices', sanitizeId(`cn_${params.returnReq.id}`)),
          omitUndefined({
            invoiceNumber: `CN-JO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
            invoiceType: 'credit_note',
            orderId: params.order.id,
            orderNumber: params.order.orderNumber,
            shopId: params.order.shopId,
            shopOwnerId: params.order.shopOwnerId,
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
          })
        );
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `returns/${params.returnReq.id}`);
  }
}

export async function registerShop(
  shopData: Omit<Shop, 'id' | 'createdAt' | 'updatedAt' | 'isVerified' | 'isActive' | 'commissionRate'>
): Promise<string> {
  const shopId = sanitizeId(`shop_${shopData.slug}_${Date.now().toString(36)}`);
  const path = `shops/${shopId}`;
  try {
    await setDoc(
      doc(db, 'shops', shopId),
      omitUndefined({
        ...shopData,
        capabilities: shopData.capabilities?.length ? shopData.capabilities : ['retail_shop'],
        isVerified: false,
        verificationStatus: 'pending',
        isActive: true,
        commissionRate: 10.0,
        ratingAvg: 0,
        ratingCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return shopId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateShopSettings(
  shopId: string,
  updates: Partial<Shop>
): Promise<void> {
  const path = `shops/${shopId}`;
  try {
    const cleanUpdates = omitUndefined({
      ...updates,
      updatedAt: serverTimestamp(),
    });
    delete cleanUpdates.id;
    delete cleanUpdates.createdAt;
    await updateDoc(doc(db, 'shops', shopId), cleanUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveProduct(
  product: Omit<Product, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `products/${product.id}`;
  try {
    const { id, ...rest } = product;
    if (isNew) {
      await setDoc(
        doc(db, 'products', id),
        omitUndefined({
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      await updateDoc(
        doc(db, 'products', id),
        omitUndefined({
          productMasterId: rest.productMasterId,
          categoryId: rest.categoryId,
          brandId: rest.brandId,
          productType: rest.productType,
          requiresPrescription: rest.requiresPrescription,
          sku: rest.sku,
          barcode: rest.barcode,
          unitOfMeasure: rest.unitOfMeasure,
          nameAr: rest.nameAr,
          nameEn: rest.nameEn,
          descriptionAr: rest.descriptionAr,
          descriptionEn: rest.descriptionEn,
          basePrice: rest.basePrice,
          compareAtPrice: rest.compareAtPrice,
          isActive: rest.isActive,
          isFeatured: rest.isFeatured,
          stockQuantity: rest.stockQuantity,
          reservedQuantity: rest.reservedQuantity,
          deletedAt: rest.deletedAt,
          gender: rest.gender,
          imageUrl: rest.imageUrl,
          coatingTags: rest.coatingTags,
          variants: rest.variants,
          attributes: rest.attributes,
          updatedAt: serverTimestamp(),
        })
      );
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitProductReview(params: {
  productId: string;
  shopId: string;
  customerId: string;
  customerName: string;
  rating: number;
  title?: string;
  comment: string;
  reviewType?: 'product' | 'shop';
}): Promise<void> {
  const reviewId = sanitizeId(`rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `reviews/${reviewId}`;
  try {
    await setDoc(
      doc(db, 'reviews', reviewId),
      omitUndefined({
        ...params,
        reviewType: params.reviewType ?? 'product',
        isVerifiedPurchase: true,
        isApproved: true,
        createdAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function placeB2BOrder(params: {
  buyerShopId: string;
  buyerShopName?: string;
  buyerOwnerId: string;
  buyerActorName?: string;
  wholesaleProduct: WholesaleProduct;
  quantity: number;
  unitPrice: number;
  idempotencyKey?: string;
  paymentArrangement?: string;
  notes?: string;
}): Promise<string> {
  const validationErr = validateWholesaleOrderQuantity(params.wholesaleProduct, params.quantity);
  if (validationErr) {
    throw new Error(validationErr);
  }

  const b2bOrderId = sanitizeId(`b2b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const orderNumber = `B2B-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const idemKey = sanitizeId(
    params.idempotencyKey || createIdempotencyKey('b2b', `${params.buyerShopId}_${params.wholesaleProduct.id}`)
  );
  const path = `b2b_orders/${b2bOrderId}`;
  const nowIso = new Date().toISOString();
  const initialHistory: WholesaleOrderStatusHistory = {
    id: `hist_${Date.now()}`,
    wholesaleOrderId: b2bOrderId,
    toStatus: 'pending_supplier_confirmation',
    changedById: params.buyerOwnerId,
    changedByName: params.buyerActorName || params.buyerShopName || params.buyerShopId,
    notes: params.notes?.trim() || 'Wholesale order submitted by verified optical shop.',
    createdAt: nowIso,
  };
  let returnedOrderNumber = orderNumber;
  let notifySupplier = false;

  try {
    await runTransaction(db, async (tx) => {
      const idemRef = doc(db, 'idempotency_keys', idemKey);
      const idemSnap = await tx.get(idemRef);
      if (idemSnap.exists()) {
        const existingIdem = idemSnap.data() as { orderNumber: string };
        returnedOrderNumber = existingIdem.orderNumber;
        return;
      }

      const wsRef = doc(db, 'wholesale_products', params.wholesaleProduct.id);
      const wsSnap = await tx.get(wsRef);
      const authoritativeOffer = wsSnap.exists()
        ? ({ id: wsSnap.id, ...wsSnap.data() } as WholesaleProduct)
        : params.wholesaleProduct;
      const wsErr = validateWholesaleOrderQuantity(authoritativeOffer, params.quantity);
      if (wsErr) {
        throw new Error(wsErr);
      }

      const { unitPrice: authoritativeUnitPrice, appliedTierMinQty } = computeWholesaleTierPrice(
        authoritativeOffer,
        params.quantity
      );

      if (wsSnap.exists()) {
        if (authoritativeOffer.stockAvailable < params.quantity) {
          throw new Error(`Insufficient supplier stock (${authoritativeOffer.stockAvailable} available).`);
        }
        tx.update(wsRef, {
          stockAvailable: authoritativeOffer.stockAvailable - params.quantity,
        });
      }

      const subtotal = roundJOD(params.quantity * authoritativeUnitPrice);
      tx.set(idemRef, {
        key: idemKey,
        orderId: b2bOrderId,
        orderNumber,
        userId: params.buyerOwnerId,
        kind: 'b2b_order',
        createdAt: nowIso,
      });
      tx.set(
        doc(db, 'b2b_orders', b2bOrderId),
        omitUndefined({
          orderNumber,
          buyerShopId: params.buyerShopId,
          buyerShopName: params.buyerShopName,
          buyerOwnerId: params.buyerOwnerId,
          supplierBusinessId: authoritativeOffer.supplierBusinessId,
          supplierOwnerId: authoritativeOffer.supplierOwnerId,
          supplierName: authoritativeOffer.supplierName,
          wholesaleProductId: authoritativeOffer.id,
          productName: authoritativeOffer.nameEn,
          skuSnapshot: authoritativeOffer.sku,
          minOrderQuantitySnapshot: authoritativeOffer.moq,
          quantityIncrementSnapshot: authoritativeOffer.quantityIncrement ?? 1,
          quantity: params.quantity,
          unitPrice: authoritativeUnitPrice,
          appliedTierMinQty,
          currency: authoritativeOffer.currency || 'JOD',
          subtotal,
          shippingCost: 0,
          totalAmount: subtotal,
          status: 'pending_supplier_confirmation',
          paymentStatus: 'unpaid',
          paymentArrangement:
            params.paymentArrangement?.trim() || 'Direct bank transfer / CliQ per supplier invoice',
          idempotencyKey: idemKey,
          notes: params.notes?.trim() || undefined,
          statusHistory: [initialHistory],
          paymentRecords: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      notifySupplier = Boolean(authoritativeOffer.supplierOwnerId);
    });
    if (notifySupplier && params.wholesaleProduct.supplierOwnerId) {
      await createNotification({
        recipientUid: params.wholesaleProduct.supplierOwnerId,
        recipientBusinessId: params.wholesaleProduct.supplierBusinessId,
        category: 'wholesale',
        titleEn: `New Wholesale Order ${returnedOrderNumber}`,
        titleAr: `طلب جملة جديد ${returnedOrderNumber}`,
        bodyEn: `${params.buyerShopName || params.buyerShopId} ordered ${params.quantity}x ${params.wholesaleProduct.sku}.`,
        bodyAr: `طلب ${params.buyerShopName || params.buyerShopId} كمية ${params.quantity} من ${params.wholesaleProduct.sku}.`,
        relatedId: b2bOrderId,
      });
    }
    return returnedOrderNumber;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateB2BOrderStatus(params: {
  order: B2BOrder;
  toStatus: B2BOrderStatus;
  changedById: string;
  changedByName: string;
  notes?: string;
  rejectionReason?: string;
  trackingNumber?: string;
  shippingMethod?: string;
  expectedDeliveryAt?: string;
}): Promise<void> {
  if (!canTransitionB2BStatus(params.order.status, params.toStatus)) {
    throw new Error(
      `Invalid B2B wholesale status transition from ${params.order.status} to ${params.toStatus}.`
    );
  }
  const path = `b2b_orders/${params.order.id}`;
  const nowIso = new Date().toISOString();
  const entry: WholesaleOrderStatusHistory = {
    id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    wholesaleOrderId: params.order.id,
    fromStatus: params.order.status,
    toStatus: params.toStatus,
    changedById: params.changedById,
    changedByName: params.changedByName,
    notes: params.notes || params.rejectionReason,
    createdAt: nowIso,
  };
  const nextHistory = [...(params.order.statusHistory || []), entry];
  const isCancelOrReject = ['rejected', 'cancelled', 'cancelled_by_buyer', 'cancelled_by_supplier'].includes(
    params.toStatus
  );

  try {
    await runTransaction(db, async (tx) => {
      if (
        isCancelOrReject &&
        ['pending', 'pending_supplier_confirmation', 'confirmed', 'preparing'].includes(
          params.order.status
        )
      ) {
        const wsRef = doc(db, 'wholesale_products', params.order.wholesaleProductId);
        const wsSnap = await tx.get(wsRef);
        if (wsSnap.exists()) {
          const wsData = wsSnap.data() as WholesaleProduct;
          tx.update(wsRef, {
            stockAvailable: wsData.stockAvailable + params.order.quantity,
          });
        }
      }

      tx.update(
        doc(db, 'b2b_orders', params.order.id),
        omitUndefined({
          status: params.toStatus,
          rejectionReason: params.rejectionReason,
          cancelReason: isCancelOrReject ? params.rejectionReason || params.notes : undefined,
          cancelledAt: isCancelOrReject ? nowIso : params.order.cancelledAt,
          trackingNumber: params.trackingNumber ?? params.order.trackingNumber,
          shippingMethod: params.shippingMethod ?? params.order.shippingMethod,
          expectedDeliveryAt: params.expectedDeliveryAt ?? params.order.expectedDeliveryAt,
          confirmedAt: params.toStatus === 'confirmed' ? nowIso : params.order.confirmedAt,
          dispatchedAt: params.toStatus === 'dispatched' ? nowIso : params.order.dispatchedAt,
          deliveredAt:
            params.toStatus === 'delivered' || params.toStatus === 'received'
              ? nowIso
              : params.order.deliveredAt,
          completedAt: params.toStatus === 'completed' ? nowIso : params.order.completedAt,
          statusHistory: nextHistory,
          updatedAt: serverTimestamp(),
        })
      );
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function receiveWholesaleIntoRetailStock(params: {
  order: B2BOrder;
  targetProduct: Product;
  performedById: string;
  performedByName: string;
}): Promise<{ newStock: number }> {
  const nowIso = new Date().toISOString();
  const nextStatus: B2BOrderStatus =
    params.order.status === 'completed' ? 'completed' : 'received';
  const entry: WholesaleOrderStatusHistory = {
    id: `hist_${Date.now()}_recv`,
    wholesaleOrderId: params.order.id,
    fromStatus: params.order.status,
    toStatus: nextStatus,
    changedById: params.performedById,
    changedByName: params.performedByName,
    notes: `Received ${params.order.quantity} units into retail SKU ${params.targetProduct.sku}`,
    createdAt: nowIso,
  };
  let computedStock = params.targetProduct.stockQuantity + params.order.quantity;
  try {
    await runTransaction(db, async (tx) => {
      const prodRef = doc(db, 'products', params.targetProduct.id);
      const prodSnap = await tx.get(prodRef);
      const currentStock = prodSnap.exists()
        ? (prodSnap.data() as Product).stockQuantity
        : params.targetProduct.stockQuantity;
      computedStock = currentStock + params.order.quantity;
      if (prodSnap.exists()) {
        tx.update(prodRef, {
          stockQuantity: computedStock,
          updatedAt: serverTimestamp(),
        });
      }
      tx.set(
        doc(db, 'inventory_movements', sanitizeId(`mov_b2b_${params.order.id}`)),
        omitUndefined({
          productId: params.targetProduct.id,
          productName: params.targetProduct.nameEn,
          sku: params.targetProduct.sku,
          shopId: params.order.buyerShopId,
          shopOwnerId: params.order.buyerOwnerId,
          movementType: 'wholesale_received',
          quantityDelta: params.order.quantity,
          previousStock: currentStock,
          newStock: computedStock,
          referenceId: params.order.id,
          referenceNumber: params.order.orderNumber,
          performedById: params.performedById,
          performedByName: params.performedByName,
          notes: `Received from ${params.order.supplierName || 'Wholesale Supplier'}`,
          createdAt: nowIso,
        })
      );
      tx.update(
        doc(db, 'b2b_orders', params.order.id),
        omitUndefined({
          status: nextStatus,
          receivedIntoRetailAt: nowIso,
          receivedTargetProductId: params.targetProduct.id,
          statusHistory: [...(params.order.statusHistory || []), entry],
          updatedAt: serverTimestamp(),
        })
      );
    });
    return { newStock: computedStock };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `b2b_orders/${params.order.id}`);
  }
}

export async function recordWholesalePayment(params: {
  order: B2BOrder;
  record: Omit<WholesalePaymentRecord, 'id' | 'wholesaleOrderId' | 'recordedAt'>;
  nextPaymentStatus: WholesalePaymentStatus;
}): Promise<void> {
  const path = `b2b_orders/${params.order.id}`;
  const fullRecord: WholesalePaymentRecord = {
    ...params.record,
    id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    wholesaleOrderId: params.order.id,
    recordedAt: new Date().toISOString(),
  };
  const nextRecords = [...(params.order.paymentRecords || []), fullRecord];
  try {
    await updateDoc(
      doc(db, 'b2b_orders', params.order.id),
      omitUndefined({
        paymentStatus: params.nextPaymentStatus,
        paymentRecords: nextRecords,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createOrderDispute(params: {
  order: Order;
  reason: string;
  details: string;
}): Promise<void> {
  const disputeId = sanitizeId(`dsp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `disputes/${disputeId}`;
  try {
    await setDoc(doc(db, 'disputes', disputeId), {
      orderId: params.order.id,
      orderNumber: params.order.orderNumber,
      shopId: params.order.shopId,
      shopOwnerId: params.order.shopOwnerId,
      customerId: params.order.customerId,
      reason: params.reason.trim(),
      details: params.details.trim(),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function resolveDispute(
  disputeId: string,
  status: 'reviewing' | 'resolved',
  resolutionNote: string
): Promise<void> {
  const path = `disputes/${disputeId}`;
  try {
    await updateDoc(doc(db, 'disputes', disputeId), {
      status,
      resolutionNote,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateLedgerStatus(
  ledgerId: string,
  status: 'pending' | 'invoiced' | 'settled'
): Promise<void> {
  const path = `commission_ledger/${ledgerId}`;
  try {
    await updateDoc(doc(db, 'commission_ledger', ledgerId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function moderateReview(reviewId: string, isApproved: boolean): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await updateDoc(doc(db, 'reviews', reviewId), { isApproved });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchCommissionRules(): Promise<CommissionRule[]> {
  try {
    const snap = await getDocs(query(collection(db, 'commission_rules'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as CommissionRule));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'commission_rules');
  }
}

export async function saveCommissionRule(rule: CommissionRule, isNew: boolean): Promise<void> {
  const id = sanitizeId(rule.id || `crule_${Date.now()}`);
  const path = `commission_rules/${id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'commission_rules', id), omitUndefined({ ...rule, id }));
    } else {
      await updateDoc(doc(db, 'commission_rules', id), omitUndefined({ ...rule }));
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function fetchPayouts(
  shopOwnerId: string | null,
  isAdmin: boolean
): Promise<Payout[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'payouts'), limit(150))
      : query(
          collection(db, 'payouts'),
          where('shopOwnerId', '==', shopOwnerId || ''),
          limit(100)
        );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as Payout))
      .sort((a, b) => (b.periodMonth || '').localeCompare(a.periodMonth || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'payouts');
  }
}

export async function createPayoutStatement(payout: Payout): Promise<void> {
  const id = sanitizeId(payout.id || `pay_${payout.businessId}_${payout.periodMonth}`);
  const path = `payouts/${id}`;
  try {
    await setDoc(doc(db, 'payouts', id), omitUndefined({ ...payout, id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePayoutStatus(
  payoutId: string,
  updates: { status: Payout['status']; method?: Payout['method']; reference?: string }
): Promise<void> {
  const path = `payouts/${payoutId}`;
  try {
    await updateDoc(
      doc(db, 'payouts', payoutId),
      omitUndefined({
        status: updates.status,
        method: updates.method,
        reference: updates.reference,
        paidAt: updates.status === 'paid' ? new Date().toISOString() : undefined,
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserNotificationPreferences(
  uid: string,
  prefs: NotificationPreferences
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      notificationPreferences: prefs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function anonymizeCustomerAccount(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    const rxSnap = await getDocs(
      query(collection(db, 'prescriptions'), where('customerId', '==', uid), limit(100))
    );
    const batch = writeBatch(db);
    rxSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.update(doc(db, 'users', uid), {
      fullName: 'Anonymized User (PDPL)',
      phone: '',
      isActive: false,
      anonymizedAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToUserNotifications(
  uid: string,
  onData: (items: AppNotification[]) => void
): () => void {
  const q = query(
    collection(db, 'notifications'),
    where('recipientUid', '==', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as AppNotification))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onData(list);
    },
    (error) => {
      console.warn('Notification live sync paused:', error);
    }
  );
}

export function subscribeToCustomerOrders(
  uid: string,
  onData: (items: Order[]) => void
): () => void {
  const q = query(
    collection(db, 'orders'),
    where('customerId', '==', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as Order))
        .sort((a, b) => String(b.orderNumber || '').localeCompare(String(a.orderNumber || '')));
      onData(list);
    },
    (error) => {
      console.warn('Order live sync paused:', error);
    }
  );
}

