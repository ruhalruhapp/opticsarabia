export type Language = 'en' | 'ar';

export type UserRole = 'customer' | 'shop_owner' | 'shop_staff' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  phone?: string;
  fullName: string;
  role: UserRole;
  preferredLanguage: Language;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ShippingZone {
  id: string;
  name: string;
  cities: string[];
  price: number;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
}

export interface Shop {
  id: string;
  slug: string;
  ownerId: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  logoUrl?: string;
  bannerUrl?: string;
  city: string;
  address?: string;
  phone?: string;
  whatsapp: string;
  email: string;
  cliqAlias?: string;
  cliqIban?: string;
  bankName?: string;
  isVerified: boolean;
  isActive: boolean;
  commissionRate: number;
  subscriptionPlan: 'basic' | 'pro' | 'enterprise';
  ratingAvg?: number;
  ratingCount?: number;
  returnPolicyAr?: string;
  returnPolicyEn?: string;
  workingHours?: string;
  autoConfirmOrders?: boolean;
  lowStockThreshold?: number;
  shippingZones?: ShippingZone[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
}

export interface AttributeGroup {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  sortOrder: number;
  isActive: boolean;
}

export interface AttributeOption {
  value: string;
  labelAr: string;
  labelEn: string;
  sortOrder: number;
}

export interface OpticsAttribute {
  id: string;
  groupId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  dataType: 'text' | 'number' | 'boolean' | 'select' | 'multiselect' | 'range';
  unit?: string;
  isFilterable: boolean;
  isRequired?: boolean;
  isVariantLevel?: boolean;
  appliesTo?: string[];
  options?: AttributeOption[];
  sortOrder?: number;
  isActive: boolean;
}

export interface ProductVariant {
  id: string;
  sku: string;
  name: string;
  price: number;
  stockQuantity: number;
  frameSize?: string;
  colorway?: string;
  lensPower?: string;
}

export type EyePowerMode = 'none' | 'plano' | 'power' | 'plano_or_power';

export interface EyePrescriptionSide {
  sphere: string;
  cylinder?: string;
  axis?: number;
  add?: string;
}

export interface EyePowerSelection {
  mode: 'plano' | 'power';
  rightEye?: EyePrescriptionSide;
  leftEye?: EyePrescriptionSide;
  pdMm?: number;
}

export interface ProductAttributesMap {
  frame_material?: string;
  frame_shape?: string;
  rim_type?: string;
  lens_type?: string;
  lens_coatings?: string[];
  lens_width_mm?: number;
  bridge_width_mm?: number;
  temple_length_mm?: number;
  polarized?: boolean;
  base_curve?: number;
  eye_power_mode?: EyePowerMode;
  is_colored_lens?: boolean;
  sphere_min?: string;
  sphere_max?: string;
  supports_astigmatism?: boolean;
  supports_add?: boolean;
  od_sphere?: string;
  od_cylinder?: string;
  od_axis?: number;
  od_add?: string;
  os_sphere?: string;
  os_cylinder?: string;
  os_axis?: number;
  os_add?: string;
  pd_mm?: number;
  [key: string]: string | number | boolean | string[] | undefined;
}

export interface Product {
  id: string;
  shopId: string;
  shopOwnerId: string;
  categoryId: string;
  brandId: string;
  sku: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  basePrice: number;
  compareAtPrice?: number;
  isActive: boolean;
  isFeatured?: boolean;
  stockQuantity: number;
  gender?: 'unisex' | 'women' | 'men' | 'kids';
  imageUrl?: string;
  coatingTags?: string[];
  variants?: ProductVariant[];
  attributes?: ProductAttributesMap;
  viewCount?: number;
  soldCount?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
export type PaymentMethod = 'cliq' | 'cod' | 'card';
export type PaymentStatus = 'pending' | 'paid' | 'refunded';

export interface Order {
  id: string;
  orderNumber: string;
  shopId: string;
  shopOwnerId: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerCity: string;
  customerAddress: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  subtotal: number;
  shippingCost: number;
  discountAmount?: number;
  totalAmount: number;
  commissionRate: number;
  commissionAmount: number;
  trackingNumber?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderItem {
  id: string;
  orderId: string;
  customerId: string;
  shopOwnerId: string;
  productId: string;
  variantId?: string;
  productName: string;
  sku?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  attributesSnapshot?: Record<string, unknown>;
}

export interface CommissionLedger {
  id: string;
  shopId: string;
  shopOwnerId: string;
  customerId: string;
  orderId: string;
  orderNumber?: string;
  orderTotal: number;
  commissionRate: number;
  commissionAmount: number;
  status: 'pending' | 'invoiced' | 'settled';
  periodMonth: string;
  createdAt?: unknown;
}

export interface Review {
  id: string;
  productId: string;
  shopId: string;
  customerId: string;
  customerName: string;
  rating: number;
  title?: string;
  comment: string;
  isVerifiedPurchase?: boolean;
  isApproved: boolean;
  createdAt?: unknown;
}

export interface WholesaleTier {
  minQty: number;
  unitPrice: number;
}

export interface WholesaleProduct {
  id: string;
  supplierName: string;
  sku: string;
  nameAr: string;
  nameEn: string;
  category?: string;
  moq: number;
  baseWholesalePrice: number;
  tiers?: WholesaleTier[];
  stockAvailable: number;
  isActive: boolean;
}

export interface B2BOrder {
  id: string;
  orderNumber: string;
  buyerShopId: string;
  buyerOwnerId: string;
  wholesaleProductId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  status: 'pending' | 'confirmed' | 'dispatched' | 'delivered';
  createdAt?: unknown;
}

export interface Dispute {
  id: string;
  orderId: string;
  orderNumber: string;
  shopId: string;
  shopOwnerId: string;
  customerId: string;
  reason: string;
  details: string;
  status: 'open' | 'reviewing' | 'resolved';
  resolutionNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  variantId?: string;
  variantName?: string;
  shopId: string;
  shopOwnerId: string;
  nameEn: string;
  nameAr: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  imageUrl?: string;
  eyePowerSelection?: EyePowerSelection;
  attributesSnapshot?: Record<string, unknown>;
}

export interface FacetFilters {
  search: string;
  city: string;
  shopId: string;
  categoryId: string;
  brandId: string;
  gender: string;
  frameMaterial: string;
  frameShape: string;
  rimType: string;
  lensType: string;
  lensCoatings: string[];
  polarizedOnly: boolean;
  eyePowerFilter: '' | 'power_supported' | 'plano_only';
  maxPrice: number;
  minRating: number;
}
