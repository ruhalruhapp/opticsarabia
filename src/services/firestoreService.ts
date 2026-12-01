import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  INITIAL_ATTRIBUTE_GROUPS,
  INITIAL_ATTRIBUTES,
  INITIAL_BRANDS,
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
  INITIAL_SHOPS,
  INITIAL_WHOLESALE_PRODUCTS,
} from '../data/seedData.ts';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import {
  AttributeGroup,
  B2BOrder,
  Brand,
  CartItem,
  Category,
  CommissionLedger,
  Dispute,
  Language,
  OpticsAttribute,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  Review,
  Shop,
  UserProfile,
  WholesaleProduct,
} from '../types/optics.ts';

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
      prodsSnap,
      revsSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'shops'), where('isActive', '==', true))),
      getDocs(collection(db, 'categories')),
      getDocs(collection(db, 'brands')),
      getDocs(collection(db, 'attribute_groups')),
      getDocs(collection(db, 'attributes')),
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
  isAdmin: boolean
): Promise<B2BOrder[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'b2b_orders'), orderBy('createdAt', 'desc'))
      : query(
          collection(db, 'b2b_orders'),
          where('buyerOwnerId', '==', buyerOwnerId || ''),
          orderBy('createdAt', 'desc')
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as B2BOrder));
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

export async function seedDatabaseToFirestore(): Promise<void> {
  try {
    // Batch 1: Reference tables, shops, wholesale products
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

    // Batch 2: Products (requires shops to exist first per Firestore rules)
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
    await batch2.commit();

    // Batch 3: Reviews (requires products to exist first per Firestore rules)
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

export async function createOrderWithCommission(params: {
  shop: Shop;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerCity: string;
  customerAddress: string;
  paymentMethod: PaymentMethod;
  shippingCost: number;
  notes?: string;
  items: CartItem[];
}): Promise<{ orderId: string; orderNumber: string }> {
  const orderId = sanitizeId(`ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const orderNumber = `OHJ-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const subtotal = Number(
    params.items.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0).toFixed(3)
  );
  const totalAmount = Number((subtotal + params.shippingCost).toFixed(3));
  const commissionRate = params.shop.commissionRate ?? 10;
  const commissionAmount = Number(((subtotal * commissionRate) / 100).toFixed(3));
  const now = new Date();
  const periodMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  try {
    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', orderId);

    batch.set(
      orderRef,
      omitUndefined({
        orderNumber,
        shopId: params.shop.id,
        shopOwnerId: params.shop.ownerId,
        customerId: params.customerId,
        customerName: params.customerName.trim(),
        customerPhone: params.customerPhone.trim(),
        customerEmail: params.customerEmail?.trim() || undefined,
        customerCity: params.customerCity,
        customerAddress: params.customerAddress.trim(),
        status: 'pending',
        paymentMethod: params.paymentMethod,
        paymentStatus: 'pending',
        subtotal,
        shippingCost: params.shippingCost,
        totalAmount,
        commissionRate,
        commissionAmount,
        notes: params.notes?.trim() || undefined,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    params.items.forEach((item, index) => {
      const itemId = sanitizeId(`itm_${index}_${item.productId}`);
      batch.set(
        doc(db, 'orders', orderId, 'items', itemId),
        omitUndefined({
          orderId,
          customerId: params.customerId,
          shopOwnerId: params.shop.ownerId,
          productId: item.productId,
          variantId: item.variantId,
          productName: item.nameEn,
          sku: item.sku,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalPrice: Number((item.unitPrice * item.quantity).toFixed(3)),
          attributesSnapshot: item.attributesSnapshot,
        })
      );
    });

    const ledgerId = sanitizeId(`led_${orderId}`);
    batch.set(
      doc(db, 'commission_ledger', ledgerId),
      omitUndefined({
        shopId: params.shop.id,
        shopOwnerId: params.shop.ownerId,
        customerId: params.customerId,
        orderId,
        orderNumber,
        orderTotal: totalAmount,
        commissionRate,
        commissionAmount,
        status: 'pending',
        periodMonth,
        createdAt: serverTimestamp(),
      })
    );

    await batch.commit();
    return { orderId, orderNumber };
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
  }
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(
      doc(db, 'orders', orderId),
      omitUndefined({
        status: updates.status,
        paymentStatus: updates.paymentStatus,
        trackingNumber: updates.trackingNumber,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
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
        isVerified: false,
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
          categoryId: rest.categoryId,
          brandId: rest.brandId,
          sku: rest.sku,
          nameAr: rest.nameAr,
          nameEn: rest.nameEn,
          descriptionAr: rest.descriptionAr,
          descriptionEn: rest.descriptionEn,
          basePrice: rest.basePrice,
          compareAtPrice: rest.compareAtPrice,
          isActive: rest.isActive,
          isFeatured: rest.isFeatured,
          stockQuantity: rest.stockQuantity,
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
}): Promise<void> {
  const reviewId = sanitizeId(`rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `reviews/${reviewId}`;
  try {
    await setDoc(
      doc(db, 'reviews', reviewId),
      omitUndefined({
        ...params,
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
  buyerOwnerId: string;
  wholesaleProduct: WholesaleProduct;
  quantity: number;
  unitPrice: number;
}): Promise<string> {
  const b2bOrderId = sanitizeId(`b2b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const orderNumber = `B2B-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const path = `b2b_orders/${b2bOrderId}`;
  try {
    await setDoc(doc(db, 'b2b_orders', b2bOrderId), {
      orderNumber,
      buyerShopId: params.buyerShopId,
      buyerOwnerId: params.buyerOwnerId,
      wholesaleProductId: params.wholesaleProduct.id,
      productName: params.wholesaleProduct.nameEn,
      quantity: params.quantity,
      unitPrice: params.unitPrice,
      totalAmount: Number((params.quantity * params.unitPrice).toFixed(3)),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    return orderNumber;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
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
