export type Language = 'en' | 'ar';

export type UserRole =
  | 'customer'
  | 'shop_owner'
  | 'shop_manager'
  | 'shop_staff'
  | 'supplier_owner'
  | 'supplier_manager'
  | 'supplier_staff'
  | 'admin'
  | 'support';

export type BusinessCapabilityType = 'retail_shop' | 'wholesale_supplier';

export type VerificationStatus =
  | 'pending'
  | 'under_review'
  | 'verified'
  | 'approved'
  | 'rejected'
  | 'suspended'
  | 'revoked';

export interface BusinessPermissions {
  manageCatalog: boolean;
  manageOrders: boolean;
  manageWholesale: boolean;
  manageStaff: boolean;
  viewFinance: boolean;
  manageSettings: boolean;
}

export interface BusinessMembership {
  id: string;
  businessId: string;
  userId: string;
  userEmail: string;
  userName: string;
  role: 'owner' | 'manager' | 'staff';
  permissions: BusinessPermissions;
  isActive: boolean;
  invitedById?: string;
  joinedAt?: string;
}

export type BusinessDocumentType =
  | 'commercial_registration'
  | 'optical_syndicate_license'
  | 'tax_vat_certificate'
  | 'national_id';

export interface BusinessDocument {
  id: string;
  businessId: string;
  documentType: BusinessDocumentType;
  fileName: string;
  fileUrl: string;
  mimeType?: string;
  fileSize?: number;
  referenceNumber?: string;
  expiryDate?: string;
  uploadedById?: string;
  uploadedByName?: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedById?: string;
  reviewedAt?: string;
  notes?: string;
  createdAt?: string;
}

export interface BusinessVerificationEvent {
  id: string;
  businessId: string;
  eventType:
    | 'application_submitted'
    | 'document_uploaded'
    | 'document_approved'
    | 'document_rejected'
    | 'under_review'
    | 'business_verified'
    | 'business_rejected'
    | 'business_suspended'
    | 'business_revoked';
  fromStatus?: VerificationStatus;
  toStatus: VerificationStatus;
  performedBy?: string;
  performedByName?: string;
  notes?: string;
  createdAt?: string;
}

export interface StructuredAddress {
  city: string;
  area: string;
  street: string;
  building: string;
  floor?: string;
  landmark?: string;
  label?: string;
}

export interface NotificationPreferences {
  inApp: boolean;
  whatsapp: boolean;
  email: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  phone?: string;
  fullName: string;
  role: UserRole;
  preferredLanguage: Language;
  defaultAddress?: StructuredAddress;
  notificationPreferences?: NotificationPreferences;
  isActive: boolean;
  anonymizedAt?: string;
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
  capabilities?: BusinessCapabilityType[];
  legalNameAr?: string;
  legalNameEn?: string;
  tradeNameAr?: string;
  tradeNameEn?: string;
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
  website?: string;
  registrationNumber?: string;
  taxNumber?: string;
  licenseNumber?: string;
  defaultCurrency?: 'JOD';
  cliqAlias?: string;
  cliqIban?: string;
  bankName?: string;
  bankAccountName?: string;
  isVerified: boolean;
  verificationStatus?: VerificationStatus;
  suspendedAt?: string;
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

export type ProductType =
  | 'frame'
  | 'lens'
  | 'contact_lens'
  | 'sunglasses'
  | 'reader'
  | 'accessory'
  | 'case'
  | 'solution'
  | 'service';

export interface ProductMaster {
  id: string;
  brandId: string;
  categoryId: string;
  productType?: ProductType;
  modelCode: string;
  barcode?: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  imageUrl?: string;
  attributes?: ProductAttributesMap;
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
  prescriptionId?: string;
  consentGiven?: boolean;
}

export interface Prescription {
  id: string;
  customerId: string;
  label: string;
  patientName?: string;
  odSphere: string;
  odCylinder?: string;
  odAxis?: number;
  odAdd?: string;
  osSphere: string;
  osCylinder?: string;
  osAxis?: number;
  osAdd?: string;
  pdMm?: number;
  source: 'optometrist' | 'uploaded' | 'self';
  optometristName?: string;
  issueDate: string;
  expiresAt?: string;
  verified?: boolean;
  documentUrl?: string;
  consentGiven: boolean;
  notes?: string;
  createdAt?: string;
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
  productMasterId?: string;
  categoryId: string;
  brandId: string;
  productType?: ProductType;
  requiresPrescription?: boolean;
  sku: string;
  barcode?: string;
  unitOfMeasure?: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  basePrice: number;
  compareAtPrice?: number;
  isActive: boolean;
  isFeatured?: boolean;
  stockQuantity: number;
  reservedQuantity?: number;
  deletedAt?: string;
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

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'processing'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'completed'
  | 'return_requested'
  | 'returned'
  | 'refunded'
  | 'cancelled'
  | 'failed';

export type PaymentMethod = 'cliq' | 'cod' | 'card';

export type PaymentStatus =
  | 'pending'
  | 'paid'
  | 'cod_collected'
  | 'partially_refunded'
  | 'refunded'
  | 'failed';

export interface RetailOrderEvent {
  id: string;
  orderId: string;
  fromStatus?: OrderStatus;
  toStatus: OrderStatus;
  actorId?: string;
  actorName?: string;
  note?: string;
  createdAt: string;
}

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
  structuredAddress?: StructuredAddress;
  orderLocale?: Language;
  shippingMethod?: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paidAt?: string;
  paymentReference?: string;
  paymentNote?: string;
  currency?: 'JOD';
  subtotal: number;
  discountAmount?: number;
  promoCode?: string;
  taxRate?: number;
  taxableAmount?: number;
  taxAmount?: number;
  shippingCost: number;
  totalAmount: number;
  commissionRate: number;
  commissionAmount: number;
  trackingNumber?: string;
  cancelledAt?: string;
  cancelReason?: string;
  idempotencyKey?: string;
  prescriptionId?: string;
  prescriptionConsent?: boolean;
  statusHistory?: RetailOrderEvent[];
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
  productNameArSnapshot?: string;
  productNameEnSnapshot?: string;
  brandSnapshot?: string;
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

export interface CommissionAdjustment {
  id: string;
  ledgerId?: string;
  shopId: string;
  shopOwnerId: string;
  orderId: string;
  orderNumber?: string;
  reason: 'customer_cancellation' | 'return_refund' | 'manual_adjustment';
  adjustmentAmount: number;
  notes?: string;
  createdById?: string;
  createdAt: string;
}

export interface CommissionRule {
  id: string;
  scope: 'platform' | 'shop' | 'category';
  scopeId?: string;
  scopeLabel?: string;
  rate: number;
  effectiveFrom: string;
  effectiveUntil?: string;
  isActive: boolean;
  createdAt?: string;
}

export interface Payout {
  id: string;
  businessId: string;
  businessName?: string;
  shopOwnerId: string;
  periodMonth: string;
  grossSales: number;
  grossCommission: number;
  adjustmentsTotal: number;
  netPayable: number;
  currency: 'JOD';
  status: 'pending' | 'invoiced' | 'paid' | 'disputed';
  method?: 'cliq' | 'bank_transfer' | 'cash';
  reference?: string;
  paidAt?: string;
  createdAt: string;
}

export interface ReturnRequest {
  id: string;
  orderId: string;
  orderNumber: string;
  shopId: string;
  shopOwnerId: string;
  customerId: string;
  customerName: string;
  reason: string;
  itemCondition: 'unopened' | 'unworn_frame' | 'defective' | 'prescription_issue';
  requestedRefundAmount: number;
  approvedRefundAmount?: number;
  restockItems: boolean;
  status: 'requested' | 'approved' | 'rejected' | 'refunded';
  shopNotes?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  invoiceType: 'tax_invoice' | 'credit_note';
  orderId: string;
  orderNumber: string;
  shopId: string;
  shopOwnerId: string;
  customerId: string;
  sellerLegalName: string;
  sellerRegistrationNumber?: string;
  sellerTaxNumber?: string;
  sellerLicenseNumber?: string;
  buyerName: string;
  buyerPhone: string;
  buyerAddress: string;
  currency: 'JOD';
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxRate: number;
  taxAmount: number;
  shippingCost: number;
  totalAmount: number;
  jofotaraStatus: 'hook_ready_local' | 'pending_submission' | 'submitted';
  issuedAt: string;
}

export interface InventoryMovement {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  shopId: string;
  shopOwnerId: string;
  movementType:
    | 'order_reserved'
    | 'order_cancelled_restock'
    | 'return_restocked'
    | 'wholesale_received'
    | 'manual_adjustment';
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  referenceId?: string;
  referenceNumber?: string;
  performedById?: string;
  performedByName?: string;
  notes?: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  recipientUid: string;
  recipientBusinessId?: string;
  category: 'order' | 'wholesale' | 'return' | 'dispute' | 'kyc' | 'inventory';
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  relatedId?: string;
  isRead: boolean;
  createdAt: string;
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
  reviewType?: 'product' | 'shop';
  isVerifiedPurchase?: boolean;
  isApproved: boolean;
  createdAt?: unknown;
}

export interface WholesaleTier {
  minQty: number;
  maxQty?: number;
  unitPrice: number;
}

export interface WholesaleProduct {
  id: string;
  supplierBusinessId?: string;
  supplierOwnerId?: string;
  supplierName: string;
  productMasterId?: string;
  sku: string;
  nameAr: string;
  nameEn: string;
  category?: string;
  moq: number;
  quantityIncrement?: number;
  baseWholesalePrice: number;
  currency?: string;
  tiers?: WholesaleTier[];
  stockAvailable: number;
  availableFrom?: string;
  availableUntil?: string;
  isActive: boolean;
}

export type B2BOrderStatus =
  | 'pending_supplier_confirmation'
  | 'confirmed'
  | 'rejected'
  | 'preparing'
  | 'dispatched'
  | 'delivered'
  | 'received'
  | 'completed'
  | 'cancelled'
  | 'cancelled_by_buyer'
  | 'cancelled_by_supplier'
  | 'return_requested'
  | 'returned'
  | 'pending';

export type WholesalePaymentStatus =
  | 'unpaid'
  | 'partially_paid'
  | 'paid'
  | 'disputed'
  | 'refunded';

export interface WholesaleOrderStatusHistory {
  id: string;
  wholesaleOrderId: string;
  fromStatus?: string;
  toStatus: string;
  changedById?: string;
  changedByName?: string;
  notes?: string;
  createdAt: string;
}

export interface WholesalePaymentRecord {
  id: string;
  wholesaleOrderId: string;
  amount: number;
  paymentMethod: 'bank_transfer' | 'cliq' | 'cheque' | 'cash';
  paymentReference?: string;
  status: 'recorded' | 'verified' | 'disputed';
  recordedByBusinessId: string;
  recordedByBusinessName?: string;
  recordedByUserId?: string;
  recordedByUserName?: string;
  notes?: string;
  recordedAt: string;
}

export interface B2BOrder {
  id: string;
  orderNumber: string;
  buyerShopId: string;
  buyerShopName?: string;
  buyerOwnerId: string;
  supplierBusinessId?: string;
  supplierOwnerId?: string;
  supplierName?: string;
  wholesaleProductId: string;
  productName: string;
  skuSnapshot?: string;
  minOrderQuantitySnapshot?: number;
  quantityIncrementSnapshot?: number;
  quantity: number;
  unitPrice: number;
  appliedTierMinQty?: number;
  currency?: string;
  subtotal?: number;
  shippingCost?: number;
  discountAmount?: number;
  totalAmount: number;
  status: B2BOrderStatus;
  paymentStatus?: WholesalePaymentStatus;
  paymentArrangement?: string;
  trackingNumber?: string;
  shippingMethod?: string;
  expectedDeliveryAt?: string;
  paymentDueAt?: string;
  cancelledAt?: string;
  cancelReason?: string;
  receivedIntoRetailAt?: string;
  receivedTargetProductId?: string;
  idempotencyKey?: string;
  notes?: string;
  rejectionReason?: string;
  confirmedAt?: string;
  dispatchedAt?: string;
  deliveredAt?: string;
  completedAt?: string;
  statusHistory?: WholesaleOrderStatusHistory[];
  paymentRecords?: WholesalePaymentRecord[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubscriptionPlan {
  id: string;
  code: 'basic' | 'pro' | 'enterprise';
  nameAr: string;
  nameEn: string;
  priceMonthly: number;
  priceYearly: number;
  maxProducts: number;
  maxStaff: number;
  features: string[];
  isActive: boolean;
}

export interface BusinessSubscription {
  id: string;
  businessId: string;
  planId: string;
  planCode: 'basic' | 'pro' | 'enterprise';
  status: 'active' | 'trial' | 'past_due' | 'cancelled';
  startsAt: string;
  endsAt?: string;
}

export interface AuditLog {
  id: string;
  actorUserId?: string;
  actorName?: string;
  actorBusinessId?: string;
  action: string;
  entityType: string;
  entityId: string;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  notes?: string;
  createdAt: string;
}

export interface Dispute {
  id: string;
  orderKind?: 'retail' | 'wholesale';
  orderId: string;
  orderNumber: string;
  shopId: string;
  shopOwnerId: string;
  customerId: string;
  type?: 'quality' | 'delivery' | 'prescription' | 'payment' | 'other';
  reason: string;
  details: string;
  evidenceUrl?: string;
  status: 'open' | 'reviewing' | 'under_review' | 'resolved' | 'resolved_buyer' | 'resolved_seller';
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
  brandName?: string;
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
