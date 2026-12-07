# OpticsHub Jordan
## Multi-Tenant Eyeglasses & Optics Marketplace + B2B Wholesale Platform
### Complete Product & Technical Specification — Version 1.2
**Date:** December 2026

**Status:** Cleaned draft (v1.2)

**Supersedes:** PRD Version 1.0; OpticsHub Jordan v1.1

## v1.2 Changelog

- Stripped all backslash markdown-escapes, incl. inside the Prisma block; normalized LF; trimmed trailing whitespace.
- Fixed inconsistent escaping/numbering of sections 8-10.
- Kept sections 1-10 content unchanged; appended clearly-marked **draft** sections 11-29 (see "v1.2 Addenda").
- Prisma schema cleaned but **not mechanically validated** here; run `prisma validate` in CI.

---

## 1. Executive Summary

OpticsHub Jordan is a multi-tenant SaaS platform serving the Jordanian optical industry. It combines two connected marketplaces:

- **B2C Customer Marketplace**: A public marketplace where customers discover eyewear and optical products from multiple verified optical shops, view the seller, and purchase directly from that shop.
- **B2B Wholesale Marketplace**: A closed marketplace where verified optical shops purchase products directly from wholesalers, distributors and manufacturers.

Both marketplaces are included in the **initial release**.

Wholesale suppliers are founding commercial participants in the platform. They provide the initial product supply and commercial activity that helps attract optical shops and establish the marketplace.

OpticsHub acts as a **marketplace facilitator**, not the merchant of record for retail transactions. Shops remain responsible for customer fulfillment, delivery, payment collection, returns and customer support.

For wholesale transactions, suppliers and optical shops transact directly. OpticsHub facilitates product discovery, ordering, order tracking and commercial records, but does **not** collect or hold wholesale payments in the initial release.

**Revenue model:**
- Variable commissions on eligible B2C marketplace sales
- SaaS subscription plans for businesses
- Potential future wholesale transaction fees or supplier subscription plans

---

## 2. Product Scope and Launch Commitments

### Must be included in the initial release:
- Public B2C marketplace
- Individual optical shop pages
- Wholesale supplier accounts and dashboards
- Wholesale product catalogues
- Wholesale pricing and quantity-based price tiers
- Minimum order quantities (MOQ)
- Direct wholesale ordering
- Supplier order confirmation and fulfillment workflows
- Offline wholesale payment arrangements and payment-status tracking
- Verified shop access to wholesale purchasing
- Business verification and approval
- Multi-tenant data isolation
- Arabic and English interfaces
- Platform administration and reporting

### Explicitly NOT required for initial release:
- Wholesale request-for-quotation workflows
- Platform-collected wholesale payments
- Credit facilities
- Integrated wholesale payment processing (cards, escrow, wallets)
- Official WhatsApp Business API messaging
- Advanced advertising tools
- Automated logistics integrations

---

## 3. User Roles and Business Types

### 3.1 User Roles

| Role                        | Initial-release access                                      |
|----------------------------|-------------------------------------------------------------|
| End Customer               | Public marketplace, shop pages, retail orders, reviews      |
| Shop Owner                 | Shop administration, retail sales, wholesale purchasing     |
| Shop Manager               | Assigned shop operations and purchasing permissions         |
| Shop Staff                 | Permission-controlled retail and wholesale operations       |
| Wholesale Supplier Owner   | Supplier profile, catalogue, pricing, orders, staff, analytics |
| Supplier Manager           | Supplier operations and assigned permissions                |
| Supplier Staff             | Permission-controlled catalogue and order processing        |
| Platform Admin             | Full platform control                                       |
| Platform Support           | Restricted administrative permissions                       |

A user may belong to more than one business and may hold different roles in each business.

### 3.2 Business Types

A **Business** is the central tenant entity. A business can have one or both capabilities:

- `retail_shop`
- `wholesale_supplier`

**Optical Shop capabilities:**
- Retail catalogue and pricing
- Customer orders
- Shop inventory
- Delivery and shipping zones
- Customer communication
- Wholesale purchasing
- Retail sales and commission reporting

**Wholesale Supplier capabilities:**
- Wholesale catalogue
- Wholesale pricing + MOQ + quantity tiers
- Wholesale inventory
- Direct orders from optical shops
- Order confirmation and fulfillment
- Supplier staff and analytics

---

## 4. Core Business Principles

- OpticsHub is a facilitator, not the seller or merchant of record.
- Retail shops own their B2C customer relationships and fulfillment.
- Wholesale suppliers own their B2B product offers, order acceptance and fulfillment.
- Wholesale ordering is direct (no quotation approval required).
- Wholesale payments are arranged directly between supplier and shop.
- The platform records wholesale payment status but does **not** process or hold wholesale funds initially.
- Retail and wholesale transactions have completely separate order lifecycles and financial records.
- Each business controls its own catalogue, inventory, staff, settings and transactions.
- Strong tenant isolation is mandatory.
- Arabic and English are supported from launch.
- Mobile-first operation and WhatsApp communication are priorities.

---

## 5. Functional Requirements (Summary)

### 5.1 Public B2C Marketplace
- Aggregated product discovery from all approved shops
- Advanced filters (category, brand, frame type, lens type, material, gender, price, city, shop rating)
- Product detail pages showing clear seller identity + WhatsApp + email
- Per-shop stock and delivery options
- Multi-shop cart is automatically split into independent shop orders at checkout
- Customer reviews (product + shop)

### 5.2 Individual Shop Pages
- Public page at `/shops/{slug}`
- Branding, location, opening hours, catalogue, reviews, contact methods

### 5.3 Wholesale Marketplace (Core Initial Feature)
- Restricted to verified optical shops only
- Suppliers create wholesale offers with base price, MOQ, quantity tiers
- Direct ordering workflow
- Server-side validation of MOQ, quantity increments and price tiers
- Full order lifecycle with status history
- Offline payment status tracking (unpaid / partially_paid / paid / disputed)
- Separate buyer and supplier dashboards

### 5.4 Retail Vendor Dashboard
- Product & variant management with optical attributes
- Inventory, orders, shipping zones
- Commission statements
- Staff & permissions
- Wholesale purchasing access

### 5.5 Payments & Commission
- B2C: COD or shop’s own CliQ / bank details
- Platform calculates variable commission per shop (snapshot at order time)
- Wholesale: offline only (no platform money handling)

### 5.6 Admin Panel
- Business verification
- Commission configuration
- Subscription management
- Order monitoring
- Audit logs
- Analytics

---

## 6. Technical Architecture

### Recommended Stack
- **Frontend:** Next.js 15 (App Router) + TypeScript + Tailwind + shadcn/ui
- **Backend:** NestJS (modular)
- **Database:** PostgreSQL + Prisma
- **Search:** Meilisearch
- **Cache / Queues:** Redis
- **Storage:** S3-compatible (Cloudflare R2 recommended)
- **Auth:** Custom JWT + session with multi-tenant context

### Multi-Tenant Rules
- Central `Business` entity
- Capabilities (`retail_shop`, `wholesale_supplier`) are attached to businesses
- Users join businesses via `BusinessMembership` with role + permissions
- Every tenant-owned resource must be scoped by `businessId`
- Never trust client-supplied `businessId` — always resolve from authenticated membership
- Use Prisma middleware or NestJS guards for tenant isolation
- Prefer Row-Level Security in PostgreSQL as defense in depth

### Product Model (Critical)
- `ProductMaster` = shared identity + technical/optical attributes
- `RetailListing` = shop-specific commercial offer (price, stock, visibility)
- `WholesaleOffer` = supplier-specific commercial offer (price, MOQ, tiers, stock)

---

## 7. Database Schema (Prisma)

```prisma
// =====================================================
// OpticsHub Jordan - Prisma Schema v1.1
// Dual Marketplace (B2C + B2B) + Shared Business Identity
// =====================================================

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// =====================================================
// 1. IDENTITY & MULTI-TENANCY
// =====================================================

model User {
  id                 String   @id @default(uuid()) @db.Uuid
  email              String   @unique @db.VarChar(255)
  phone              String?  @db.VarChar(20)
  passwordHash       String?  @map("password_hash")
  fullName           String   @map("full_name") @db.VarChar(255)
  preferredLanguage  String   @default("ar") @map("preferred_language") @db.VarChar(5)
  isActive           Boolean  @default(true) @map("is_active")
  lastLoginAt        DateTime? @map("last_login_at")
  createdAt          DateTime @default(now()) @map("created_at")
  updatedAt          DateTime @updatedAt @map("updated_at")

  memberships              BusinessMembership[]
  invitedMemberships       BusinessMembership[] @relation("InvitedBy")
  uploadedDocuments        BusinessDocument[]   @relation("UploadedBy")
  reviewedDocuments        BusinessDocument[]   @relation("ReviewedBy")
  verificationEvents       BusinessVerificationEvent[]
  retailOrders             RetailOrder[]
  createdWholesaleOrders   WholesaleOrder[]     @relation("CreatedBy")
  statusHistoryChanges     WholesaleOrderStatusHistory[]
  paymentRecords           WholesalePaymentRecord[]
  reviews                  Review[]
  auditLogs                AuditLog[]

  @@map("users")
}

model Business {
  id                  String   @id @default(uuid()) @db.Uuid
  slug                String   @unique @db.VarChar(100)
  legalNameAr         String   @map("legal_name_ar") @db.VarChar(255)
  legalNameEn         String   @map("legal_name_en") @db.VarChar(255)
  tradeNameAr         String?  @map("trade_name_ar") @db.VarChar(255)
  tradeNameEn         String?  @map("trade_name_en") @db.VarChar(255)
  descriptionAr       String?  @map("description_ar")
  descriptionEn       String?  @map("description_en")
  logoUrl             String?  @map("logo_url")
  bannerUrl           String?  @map("banner_url")
  city                String?  @db.VarChar(100)
  address             String?
  latitude            Decimal? @db.Decimal(10, 8)
  longitude           Decimal? @db.Decimal(11, 8)
  phone               String?  @db.VarChar(20)
  whatsapp            String   @db.VarChar(20)
  email               String   @db.VarChar(255)
  website             String?
  cliqAlias           String?  @map("cliq_alias") @db.VarChar(100)
  cliqIban            String?  @map("cliq_iban") @db.VarChar(50)
  bankName            String?  @map("bank_name") @db.VarChar(100)
  bankAccountName     String?  @map("bank_account_name") @db.VarChar(255)
  isVerified          Boolean  @default(false) @map("is_verified")
  isActive            Boolean  @default(true) @map("is_active")
  verificationStatus  String   @default("pending") @map("verification_status") @db.VarChar(30)
  ratingAvg           Decimal  @default(0.00) @map("rating_avg") @db.Decimal(3, 2)
  ratingCount         Int      @default(0) @map("rating_count")
  createdAt           DateTime @default(now()) @map("created_at")
  updatedAt           DateTime @updatedAt @map("updated_at")

  capabilities            BusinessCapability[]
  memberships             BusinessMembership[]
  documents               BusinessDocument[]
  verificationEvents      BusinessVerificationEvent[]
  retailListings          RetailListing[]
  wholesaleOffers         WholesaleOffer[]
  retailOrders            RetailOrder[]
  commissionLedger        RetailCommissionLedger[]
  buyerWholesaleOrders    WholesaleOrder[] @relation("BuyerBusiness")
  supplierWholesaleOrders WholesaleOrder[] @relation("SupplierBusiness")
  paymentRecords          WholesalePaymentRecord[]
  shippingZones           ShippingZone[]
  reviews                 Review[]
  subscriptions           BusinessSubscription[]
  auditLogs               AuditLog[]

  @@map("businesses")
}

model BusinessCapability {
  id          String   @id @default(uuid()) @db.Uuid
  businessId  String   @map("business_id") @db.Uuid
  capability  String   @db.VarChar(30) // retail_shop | wholesale_supplier
  isActive    Boolean  @default(true) @map("is_active")
  activatedAt DateTime @default(now()) @map("activated_at")

  business Business @relation(fields: [businessId], references: [id], onDelete: Cascade)

  @@unique([businessId, capability])
  @@map("business_capabilities")
}

model BusinessMembership {
  id          String   @id @default(uuid()) @db.Uuid
  businessId  String   @map("business_id") @db.Uuid
  userId      String   @map("user_id") @db.Uuid
  role        String   @db.VarChar(50) // owner | manager | staff
  permissions Json     @default("{}")
  isActive    Boolean  @default(true) @map("is_active")
  invitedById String?  @map("invited_by") @db.Uuid
  joinedAt    DateTime @default(now()) @map("joined_at")

  business  Business @relation(fields: [businessId], references: [id], onDelete: Cascade)
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  invitedBy User?    @relation("InvitedBy", fields: [invitedById], references: [id])

  @@unique([businessId, userId])
  @@map("business_memberships")
}

model BusinessDocument {
  id           String    @id @default(uuid()) @db.Uuid
  businessId   String    @map("business_id") @db.Uuid
  documentType String    @map("document_type") @db.VarChar(50)
  fileUrl      String    @map("file_url")
  fileName     String?   @map("file_name") @db.VarChar(255)
  uploadedById String?   @map("uploaded_by") @db.Uuid
  status       String    @default("pending") @db.VarChar(30)
  reviewedById String?   @map("reviewed_by") @db.Uuid
  reviewedAt   DateTime? @map("reviewed_at")
  notes        String?
  createdAt    DateTime  @default(now()) @map("created_at")

  business   Business @relation(fields: [businessId], references: [id], onDelete: Cascade)
  uploadedBy User?    @relation("UploadedBy", fields: [uploadedById], references: [id])
  reviewedBy User?    @relation("ReviewedBy", fields: [reviewedById], references: [id])

  @@map("business_documents")
}

model BusinessVerificationEvent {
  id          String   @id @default(uuid()) @db.Uuid
  businessId  String   @map("business_id") @db.Uuid
  eventType   String   @map("event_type") @db.VarChar(50)
  fromStatus  String?  @map("from_status") @db.VarChar(30)
  toStatus    String?  @map("to_status") @db.VarChar(30)
  performedBy String?  @map("performed_by") @db.Uuid
  notes       String?
  createdAt   DateTime @default(now()) @map("created_at")

  business  Business @relation(fields: [businessId], references: [id], onDelete: Cascade)
  performer User?    @relation(fields: [performedBy], references: [id])

  @@map("business_verification_events")
}

// =====================================================
// 2. PRODUCT MASTER + COMMERCIAL LISTINGS
// =====================================================

model Brand {
  id        String   @id @default(uuid()) @db.Uuid
  name      String   @unique @db.VarChar(255)
  slug      String   @unique @db.VarChar(100)
  logoUrl   String?  @map("logo_url")
  isActive  Boolean  @default(true) @map("is_active")

  productMasters ProductMaster[]

  @@map("brands")
}

model Category {
  id        String   @id @default(uuid()) @db.Uuid
  parentId  String?  @map("parent_id") @db.Uuid
  slug      String   @unique @db.VarChar(100)
  nameAr    String   @map("name_ar") @db.VarChar(255)
  nameEn    String   @map("name_en") @db.VarChar(255)
  imageUrl  String?  @map("image_url")
  sortOrder Int      @default(0) @map("sort_order")
  isActive  Boolean  @default(true) @map("is_active")

  parent         Category?  @relation("CategoryHierarchy", fields: [parentId], references: [id])
  children       Category[] @relation("CategoryHierarchy")
  productMasters ProductMaster[]

  @@map("categories")
}

model ProductMaster {
  id            String   @id @default(uuid()) @db.Uuid
  brandId       String?  @map("brand_id") @db.Uuid
  categoryId    String?  @map("category_id") @db.Uuid
  modelCode     String?  @map("model_code") @db.VarChar(100)
  nameAr        String   @map("name_ar") @db.VarChar(500)
  nameEn        String   @map("name_en") @db.VarChar(500)
  descriptionAr String?  @map("description_ar")
  descriptionEn String?  @map("description_en")
  isActive      Boolean  @default(true) @map("is_active")
  createdAt     DateTime @default(now()) @map("created_at")
  updatedAt     DateTime @updatedAt @map("updated_at")

  brand              Brand?                        @relation(fields: [brandId], references: [id])
  category           Category?                     @relation(fields: [categoryId], references: [id])
  images             ProductMasterImage[]
  attributeValues    ProductMasterAttributeValue[]
  retailListings     RetailListing[]
  wholesaleOffers    WholesaleOffer[]

  @@map("product_masters")
}

model ProductMasterImage {
  id              String  @id @default(uuid()) @db.Uuid
  productMasterId String  @map("product_master_id") @db.Uuid
  url             String
  altText         String? @map("alt_text") @db.VarChar(255)
  sortOrder       Int     @default(0) @map("sort_order")
  isPrimary       Boolean @default(false) @map("is_primary")

  productMaster ProductMaster @relation(fields: [productMasterId], references: [id], onDelete: Cascade)

  @@map("product_master_images")
}

model RetailListing {
  id                   String   @id @default(uuid()) @db.Uuid
  businessId           String   @map("business_id") @db.Uuid
  productMasterId      String   @map("product_master_id") @db.Uuid
  sku                  String?  @db.VarChar(100)
  retailPrice          Decimal  @map("retail_price") @db.Decimal(12, 3)
  compareAtPrice       Decimal? @map("compare_at_price") @db.Decimal(12, 3)
  stockQuantity        Int      @default(0) @map("stock_quantity")
  isActive             Boolean  @default(true) @map("is_active")
  isFeatured           Boolean  @default(false) @map("is_featured")
  shopSpecificTitleAr  String?  @map("shop_specific_title_ar") @db.VarChar(500)
  shopSpecificTitleEn  String?  @map("shop_specific_title_en") @db.VarChar(500)
  shopSpecificDescAr   String?  @map("shop_specific_desc_ar")
  shopSpecificDescEn   String?  @map("shop_specific_desc_en")
  viewCount            Int      @default(0) @map("view_count")
  soldCount            Int      @default(0) @map("sold_count")
  createdAt            DateTime @default(now()) @map("created_at")
  updatedAt            DateTime @updatedAt @map("updated_at")

  business      Business             @relation(fields: [businessId], references: [id], onDelete: Cascade)
  productMaster ProductMaster        @relation(fields: [productMasterId], references: [id])
  images        RetailListingImage[]
  variants      RetailVariant[]
  orderItems    RetailOrderItem[]
  reviews       Review[]

  @@unique([businessId, sku])
  @@map("retail_listings")
}

model RetailListingImage {
  id              String  @id @default(uuid()) @db.Uuid
  retailListingId String  @map("retail_listing_id") @db.Uuid
  url             String
  sortOrder       Int     @default(0) @map("sort_order")
  isPrimary       Boolean @default(false) @map("is_primary")

  retailListing RetailListing @relation(fields: [retailListingId], references: [id], onDelete: Cascade)

  @@map("retail_listing_images")
}

model WholesaleOffer {
  id                 String    @id @default(uuid()) @db.Uuid
  businessId         String    @map("business_id") @db.Uuid
  productMasterId    String    @map("product_master_id") @db.Uuid
  sku                String?   @db.VarChar(100)
  baseWholesalePrice Decimal   @map("base_wholesale_price") @db.Decimal(12, 3)
  currency           String    @default("JOD") @db.VarChar(3)
  minOrderQuantity   Int       @default(1) @map("min_order_quantity")
  quantityIncrement  Int       @default(1) @map("quantity_increment")
  stockQuantity      Int?      @map("stock_quantity")
  isActive           Boolean   @default(true) @map("is_active")
  availableFrom      DateTime? @map("available_from") @db.Date
  availableUntil     DateTime? @map("available_until") @db.Date
  createdAt          DateTime  @default(now()) @map("created_at")
  updatedAt          DateTime  @updatedAt @map("updated_at")

  business      Business             @relation(fields: [businessId], references: [id], onDelete: Cascade)
  productMaster ProductMaster        @relation(fields: [productMasterId], references: [id])
  priceTiers    WholesalePriceTier[]
  orderItems    WholesaleOrderItem[]

  @@map("wholesale_offers")
}

model WholesalePriceTier {
  id               String  @id @default(uuid()) @db.Uuid
  wholesaleOfferId String  @map("wholesale_offer_id") @db.Uuid
  minQuantity      Int     @map("min_quantity")
  maxQuantity      Int?    @map("max_quantity")
  unitPrice        Decimal @map("unit_price") @db.Decimal(12, 3)
  sortOrder        Int     @default(0) @map("sort_order")

  wholesaleOffer WholesaleOffer @relation(fields: [wholesaleOfferId], references: [id], onDelete: Cascade)

  @@map("wholesale_price_tiers")
}

// =====================================================
// 3. OPTICAL ATTRIBUTES
// =====================================================

model AttributeGroup {
  id        String   @id @default(uuid()) @db.Uuid
  code      String   @unique @db.VarChar(50)
  nameAr    String   @map("name_ar") @db.VarChar(100)
  nameEn    String   @map("name_en") @db.VarChar(100)
  sortOrder Int      @default(0) @map("sort_order")
  isActive  Boolean  @default(true) @map("is_active")

  attributes Attribute[]

  @@map("attribute_groups")
}

model Attribute {
  id              String  @id @default(uuid()) @db.Uuid
  groupId         String? @map("group_id") @db.Uuid
  code            String  @unique @db.VarChar(80)
  nameAr          String  @map("name_ar") @db.VarChar(150)
  nameEn          String  @map("name_en") @db.VarChar(150)
  dataType        String  @map("data_type") @db.VarChar(30)
  unit            String? @db.VarChar(30)
  isFilterable    Boolean @default(true) @map("is_filterable")
  isRequired      Boolean @default(false) @map("is_required")
  isVariantLevel  Boolean @default(false) @map("is_variant_level")
  appliesTo       String[] @default([]) @map("applies_to")
  sortOrder       Int     @default(0) @map("sort_order")
  validationRules Json    @default("{}") @map("validation_rules")
  isActive        Boolean @default(true) @map("is_active")

  group                      AttributeGroup?               @relation(fields: [groupId], references: [id])
  options                    AttributeOption[]
  productMasterValues        ProductMasterAttributeValue[]
  retailVariantValues        RetailVariantAttributeValue[]

  @@map("attributes")
}

model AttributeOption {
  id          String  @id @default(uuid()) @db.Uuid
  attributeId String  @map("attribute_id") @db.Uuid
  value       String  @db.VarChar(100)
  labelAr     String  @map("label_ar") @db.VarChar(150)
  labelEn     String  @map("label_en") @db.VarChar(150)
  sortOrder   Int     @default(0) @map("sort_order")
  isActive    Boolean @default(true) @map("is_active")

  attribute Attribute @relation(fields: [attributeId], references: [id], onDelete: Cascade)

  productMasterValues ProductMasterAttributeValue[]
  retailVariantValues RetailVariantAttributeValue[]

  @@unique([attributeId, value])
  @@map("attribute_options")
}

model ProductMasterAttributeValue {
  id              String   @id @default(uuid()) @db.Uuid
  productMasterId String   @map("product_master_id") @db.Uuid
  attributeId     String   @map("attribute_id") @db.Uuid
  valueText       String?  @map("value_text")
  valueNumber     Decimal? @map("value_number") @db.Decimal(12, 4)
  valueBoolean    Boolean? @map("value_boolean")
  optionId        String?  @map("option_id") @db.Uuid

  productMaster ProductMaster   @relation(fields: [productMasterId], references: [id], onDelete: Cascade)
  attribute     Attribute       @relation(fields: [attributeId], references: [id])
  option        AttributeOption? @relation(fields: [optionId], references: [id])

  @@unique([productMasterId, attributeId])
  @@map("product_master_attribute_values")
}

model RetailVariant {
  id              String  @id @default(uuid()) @db.Uuid
  retailListingId String  @map("retail_listing_id") @db.Uuid
  sku             String? @db.VarChar(100)
  name            String? @db.VarChar(255)
  price           Decimal? @db.Decimal(12, 3)
  stockQuantity   Int     @default(0) @map("stock_quantity")
  isActive        Boolean @default(true) @map("is_active")

  retailListing   RetailListing                 @relation(fields: [retailListingId], references: [id], onDelete: Cascade)
  attributeValues RetailVariantAttributeValue[]
  orderItems      RetailOrderItem[]

  @@map("retail_variants")
}

model RetailVariantAttributeValue {
  id              String   @id @default(uuid()) @db.Uuid
  retailVariantId String   @map("retail_variant_id") @db.Uuid
  attributeId     String   @map("attribute_id") @db.Uuid
  valueText       String?  @map("value_text")
  valueNumber     Decimal? @map("value_number") @db.Decimal(12, 4)
  valueBoolean    Boolean? @map("value_boolean")
  optionId        String?  @map("option_id") @db.Uuid

  retailVariant RetailVariant    @relation(fields: [retailVariantId], references: [id], onDelete: Cascade)
  attribute     Attribute        @relation(fields: [attributeId], references: [id])
  option        AttributeOption? @relation(fields: [optionId], references: [id])

  @@unique([retailVariantId, attributeId])
  @@map("retail_variant_attribute_values")
}

// =====================================================
// 4. RETAIL ORDERS + COMMISSION
// =====================================================

model RetailOrder {
  id               String    @id @default(uuid()) @db.Uuid
  orderNumber      String    @unique @map("order_number") @db.VarChar(30)
  businessId       String    @map("business_id") @db.Uuid
  customerId       String?   @map("customer_id") @db.Uuid
  customerName     String    @map("customer_name") @db.VarChar(255)
  customerPhone    String    @map("customer_phone") @db.VarChar(20)
  customerEmail    String?   @map("customer_email") @db.VarChar(255)
  customerCity     String?   @map("customer_city") @db.VarChar(100)
  customerAddress  String    @map("customer_address")
  status           String    @default("pending") @db.VarChar(50)
  paymentMethod    String    @map("payment_method") @db.VarChar(30)
  paymentStatus    String    @default("pending") @map("payment_status") @db.VarChar(30)
  subtotal         Decimal   @db.Decimal(12, 3)
  shippingCost     Decimal   @default(0) @map("shipping_cost") @db.Decimal(12, 3)
  discountAmount   Decimal   @default(0) @map("discount_amount") @db.Decimal(12, 3)
  totalAmount      Decimal   @map("total_amount") @db.Decimal(12, 3)
  commissionRate   Decimal   @map("commission_rate") @db.Decimal(5, 2)
  commissionAmount Decimal   @map("commission_amount") @db.Decimal(12, 3)
  notes            String?
  trackingNumber   String?   @map("tracking_number") @db.VarChar(100)
  shippedAt        DateTime? @map("shipped_at")
  deliveredAt      DateTime? @map("delivered_at")
  createdAt        DateTime  @default(now()) @map("created_at")
  updatedAt        DateTime  @updatedAt @map("updated_at")

  business         Business                 @relation(fields: [businessId], references: [id])
  customer         User?                    @relation(fields: [customerId], references: [id])
  items            RetailOrderItem[]
  commissionLedger RetailCommissionLedger[]
  reviews          Review[]

  @@map("retail_orders")
}

model RetailOrderItem {
  id                  String  @id @default(uuid()) @db.Uuid
  retailOrderId       String  @map("retail_order_id") @db.Uuid
  retailListingId     String  @map("retail_listing_id") @db.Uuid
  retailVariantId     String? @map("retail_variant_id") @db.Uuid
  productNameSnapshot String  @map("product_name_snapshot") @db.VarChar(500)
  skuSnapshot         String? @map("sku_snapshot") @db.VarChar(100)
  quantity            Int
  unitPrice           Decimal @map("unit_price") @db.Decimal(12, 3)
  totalPrice          Decimal @map("total_price") @db.Decimal(12, 3)
  attributesSnapshot  Json?   @map("attributes_snapshot")

  retailOrder   RetailOrder    @relation(fields: [retailOrderId], references: [id], onDelete: Cascade)
  retailListing RetailListing  @relation(fields: [retailListingId], references: [id])
  retailVariant RetailVariant? @relation(fields: [retailVariantId], references: [id])

  @@map("retail_order_items")
}

model RetailCommissionLedger {
  id               String   @id @default(uuid()) @db.Uuid
  businessId       String   @map("business_id") @db.Uuid
  retailOrderId    String   @map("retail_order_id") @db.Uuid
  orderTotal       Decimal  @map("order_total") @db.Decimal(12, 3)
  commissionRate   Decimal  @map("commission_rate") @db.Decimal(5, 2)
  commissionAmount Decimal  @map("commission_amount") @db.Decimal(12, 3)
  status           String   @default("pending") @db.VarChar(30)
  periodMonth      DateTime? @map("period_month") @db.Date
  createdAt        DateTime @default(now()) @map("created_at")

  business    Business    @relation(fields: [businessId], references: [id])
  retailOrder RetailOrder @relation(fields: [retailOrderId], references: [id])

  @@map("retail_commission_ledger")
}

// =====================================================
// 5. WHOLESALE ORDERS + OFFLINE PAYMENTS
// =====================================================

model WholesaleOrder {
  id                 String    @id @default(uuid()) @db.Uuid
  orderNumber        String    @unique @map("order_number") @db.VarChar(30)
  buyerBusinessId    String    @map("buyer_business_id") @db.Uuid
  supplierBusinessId String    @map("supplier_business_id") @db.Uuid
  status             String    @default("pending_supplier_confirmation") @db.VarChar(50)
  currency           String    @default("JOD") @db.VarChar(3)
  subtotal           Decimal   @db.Decimal(12, 3)
  shippingCost       Decimal   @default(0) @map("shipping_cost") @db.Decimal(12, 3)
  discountAmount     Decimal   @default(0) @map("discount_amount") @db.Decimal(12, 3)
  totalAmount        Decimal   @map("total_amount") @db.Decimal(12, 3)
  paymentArrangement String?   @map("payment_arrangement")
  paymentStatus      String    @default("unpaid") @map("payment_status") @db.VarChar(30)
  notes              String?
  rejectionReason    String?   @map("rejection_reason")
  confirmedAt        DateTime? @map("confirmed_at")
  dispatchedAt       DateTime? @map("dispatched_at")
  deliveredAt        DateTime? @map("delivered_at")
  completedAt        DateTime? @map("completed_at")
  createdById        String?   @map("created_by") @db.Uuid
  createdAt          DateTime  @default(now()) @map("created_at")
  updatedAt          DateTime  @updatedAt @map("updated_at")

  buyerBusiness    Business                      @relation("BuyerBusiness", fields: [buyerBusinessId], references: [id])
  supplierBusiness Business                      @relation("SupplierBusiness", fields: [supplierBusinessId], references: [id])
  createdBy        User?                         @relation("CreatedBy", fields: [createdById], references: [id])
  items            WholesaleOrderItem[]
  statusHistory    WholesaleOrderStatusHistory[]
  paymentRecords   WholesalePaymentRecord[]

  @@map("wholesale_orders")
}

model WholesaleOrderItem {
  id                 String  @id @default(uuid()) @db.Uuid
  wholesaleOrderId   String  @map("wholesale_order_id") @db.Uuid
  wholesaleOfferId   String  @map("wholesale_offer_id") @db.Uuid
  productNameSnapshot String @map("product_name_snapshot") @db.VarChar(500)
  skuSnapshot        String? @map("sku_snapshot") @db.VarChar(100)
  quantity           Int
  unitPrice          Decimal @map("unit_price") @db.Decimal(12, 3)
  appliedTierMinQty  Int?    @map("applied_tier_min_qty")
  lineTotal          Decimal @map("line_total") @db.Decimal(12, 3)
  attributesSnapshot Json?   @map("attributes_snapshot")

  wholesaleOrder WholesaleOrder @relation(fields: [wholesaleOrderId], references: [id], onDelete: Cascade)
  wholesaleOffer WholesaleOffer @relation(fields: [wholesaleOfferId], references: [id])

  @@map("wholesale_order_items")
}

model WholesaleOrderStatusHistory {
  id               String   @id @default(uuid()) @db.Uuid
  wholesaleOrderId String   @map("wholesale_order_id") @db.Uuid
  fromStatus       String?  @map("from_status") @db.VarChar(50)
  toStatus         String   @map("to_status") @db.VarChar(50)
  changedById      String?  @map("changed_by") @db.Uuid
  notes            String?
  createdAt        DateTime @default(now()) @map("created_at")

  wholesaleOrder WholesaleOrder @relation(fields: [wholesaleOrderId], references: [id], onDelete: Cascade)
  changedBy      User?          @relation(fields: [changedById], references: [id])

  @@map("wholesale_order_status_history")
}

model WholesalePaymentRecord {
  id                    String   @id @default(uuid()) @db.Uuid
  wholesaleOrderId      String   @map("wholesale_order_id") @db.Uuid
  amount                Decimal  @db.Decimal(12, 3)
  paymentMethod         String?  @map("payment_method") @db.VarChar(50)
  paymentReference      String?  @map("payment_reference") @db.VarChar(255)
  status                String   @db.VarChar(30)
  recordedByBusinessId  String   @map("recorded_by_business_id") @db.Uuid
  recordedByUserId      String?  @map("recorded_by_user_id") @db.Uuid
  evidenceUrl           String?  @map("evidence_url")
  notes                 String?
  recordedAt            DateTime @default(now()) @map("recorded_at")

  wholesaleOrder     WholesaleOrder @relation(fields: [wholesaleOrderId], references: [id], onDelete: Cascade)
  recordedByBusiness Business       @relation(fields: [recordedByBusinessId], references: [id])
  recordedByUser     User?          @relation(fields: [recordedByUserId], references: [id])

  @@map("wholesale_payment_records")
}

// =====================================================
// 6. SUPPORTING TABLES
// =====================================================

model ShippingZone {
  id               String  @id @default(uuid()) @db.Uuid
  businessId       String  @map("business_id") @db.Uuid
  name             String  @db.VarChar(100)
  cities           String[]
  price            Decimal @db.Decimal(10, 3)
  estimatedDaysMin Int?    @map("estimated_days_min")
  estimatedDaysMax Int?    @map("estimated_days_max")

  business Business @relation(fields: [businessId], references: [id], onDelete: Cascade)

  @@map("shipping_zones")
}

model Review {
  id                 String   @id @default(uuid()) @db.Uuid
  retailListingId    String?  @map("retail_listing_id") @db.Uuid
  businessId         String   @map("business_id") @db.Uuid
  retailOrderId      String?  @map("retail_order_id") @db.Uuid
  customerId         String?  @map("customer_id") @db.Uuid
  rating             Int
  title              String?  @db.VarChar(255)
  comment            String?
  isVerifiedPurchase Boolean  @default(false) @map("is_verified_purchase")
  isApproved         Boolean  @default(false) @map("is_approved")
  createdAt          DateTime @default(now()) @map("created_at")

  retailListing RetailListing? @relation(fields: [retailListingId], references: [id])
  business      Business       @relation(fields: [businessId], references: [id])
  retailOrder   RetailOrder?   @relation(fields: [retailOrderId], references: [id])
  customer      User?          @relation(fields: [customerId], references: [id])

  @@map("reviews")
}

model SubscriptionPlan {
  id           String  @id @default(uuid()) @db.Uuid
  code         String  @unique @db.VarChar(50)
  nameAr       String  @map("name_ar") @db.VarChar(100)
  nameEn       String  @map("name_en") @db.VarChar(100)
  priceMonthly Decimal? @map("price_monthly") @db.Decimal(10, 3)
  priceYearly  Decimal? @map("price_yearly") @db.Decimal(10, 3)
  features     Json?
  isActive     Boolean @default(true) @map("is_active")

  subscriptions BusinessSubscription[]

  @@map("subscription_plans")
}

model BusinessSubscription {
  id         String    @id @default(uuid()) @db.Uuid
  businessId String    @map("business_id") @db.Uuid
  planId     String    @map("plan_id") @db.Uuid
  status     String    @default("active") @db.VarChar(30)
  startsAt   DateTime  @map("starts_at")
  endsAt     DateTime? @map("ends_at")
  createdAt  DateTime  @default(now()) @map("created_at")

  business Business         @relation(fields: [businessId], references: [id])
  plan     SubscriptionPlan @relation(fields: [planId], references: [id])

  @@map("business_subscriptions")
}

model AuditLog {
  id              String   @id @default(uuid()) @db.Uuid
  actorUserId     String?  @map("actor_user_id") @db.Uuid
  actorBusinessId String?  @map("actor_business_id") @db.Uuid
  action          String   @db.VarChar(100)
  entityType      String?  @map("entity_type") @db.VarChar(50)
  entityId        String?  @map("entity_id") @db.Uuid
  oldValues       Json?    @map("old_values")
  newValues       Json?    @map("new_values")
  ipAddress       String?  @map("ip_address") @db.Inet
  userAgent       String?  @map("user_agent")
  createdAt       DateTime @default(now()) @map("created_at")

  actorUser     User?     @relation(fields: [actorUserId], references: [id])
  actorBusiness Business? @relation(fields: [actorBusinessId], references: [id])

  @@map("audit_logs")
}

```

## 8. Key Business Rules (Must Enforce)

* Commission is calculated **only** on retail orders and the rate is snapshotted at order creation time.
* Wholesale orders never generate retail commission.
* A wholesale order can contain products from **only one supplier**.
* A retail order belongs to **only one shop**.
* Prices, product names, SKUs and attributes must be snapshotted on every order item.
* Inventory reservation must be concurrency-safe (use transactions + row locking or equivalent).
* All status changes on wholesale orders must be recorded in `WholesaleOrderStatusHistory`.
* Payment status is independent of fulfillment status.

## 9. Development Sequence (Recommended Order)

1. **Foundation** — Business identity, multi-tenancy, auth, RBAC, verification, audit logs
2. **Product Catalogue** — ProductMaster + attributes + RetailListing + WholesaleOffer + tiers
3. **B2B Wholesale Marketplace** — Ordering, confirmation, inventory reservation, offline payments
4. **B2C Marketplace** — Public discovery, shop pages, cart, retail checkout, order management
5. **Commercial Layer** — Commission engine, subscriptions, admin dashboard
6. **Hardening** — Tenant isolation tests, concurrency tests, RTL, performance, security

## 10. Acceptance Criteria for B2B Launch

The wholesale marketplace is considered launch-ready only when **all** of the following are true:

* A supplier can register, upload documents and be approved
* An approved supplier can create and publish wholesale offers with MOQ + price tiers
* An approved optical shop can access the wholesale marketplace
* Unauthorized users / unverified shops are blocked
* A shop can submit a direct order to one supplier
* Backend validates price tier, MOQ, availability and permissions
* Supplier can confirm or reject with reason
* Supplier can mark as preparing / dispatched
* Shop can record receipt
* Both parties see the same authoritative timeline
* Offline payment status can be recorded by either party
* Payment status is independent of fulfillment status
* All important changes are auditable
* Cross-tenant access is impossible
* Concurrent orders cannot oversell inventory
* Historical order data remains immutable after catalogue changes

**End of Specification**

This document is the single source of truth for development.

---

# v1.2 Addenda — Draft Sections (pending team review)

> Everything in this section is **new in v1.2** and marked *(draft)*. It does not modify sections 1–10; it fills gaps found in review. Reconcile before implementation.

## 11. Order Status Enums & State Machines *(draft)*

Replace stringly-typed statuses with PostgreSQL enums / checked types. Keep **fulfillment status independent of payment status** (§8).

**Retail order `RetailOrderStatus`:** `pending` → `confirmed` → `preparing` → `shipped` → `delivered` → `completed`; terminal/branch: `cancelled`, `return_requested` → `returned`, `refunded`, `failed`. (Define allowed transitions per role; record every transition.)

**Retail payment `RetailPaymentStatus`:** `pending`, `paid`, `partially_refunded`, `refunded`, `failed`, `cod_collected`. Add `paidAt`, `paymentReference`, `paymentNote`, `paymentEvidenceUrl`, `currency`. No automatic coupling to fulfillment.

**Wholesale order `WholesaleOrderStatus`** (extends §10): `pending_supplier_confirmation` → `confirmed` → `preparing` → `dispatched` → `delivered`/`received` → `completed`; branch: `rejected`, `cancelled_by_buyer`, `cancelled_by_supplier`, `return_requested` → `returned`. Add `trackingNumber`, `shippingMethod`, `expectedDeliveryAt`, `cancelledAt`, `cancelReason`, `dispatch` details. All transitions recorded in `WholesaleOrderStatusHistory` (and a parallel retail order-event log).

**Wholesale payment `WholesalePaymentStatus`:** `unpaid`, `partially_paid`, `paid`, `disputed`, `refunded` (currently free string, §5.3). `WholesalePaymentRecord.status` constrained. **`paymentArrangement` enum:** `cod`, `cliq`, `bank_transfer`, `net_terms` (credit facilities out of scope but record terms), `cash`, `other`. Add `paymentDueAt`.

## 12. Cancellations, Returns, Refunds & Disputes *(draft)*

- **`Cancellation`**: order ref, requestedBy (business/user/admin), reason, `cancelledAt`, restock effect.
- **`Return` / `ReturnItem`**: order + line refs, quantity, reason, condition, restocking, return shipping responsibility; retail + wholesale.
- **`Refund`**: amount, method, `refundedAt`, `paymentReference`, linked to `Return`/`Cancellation`; **commission reversal** linkage to `RetailCommissionLedger`.
- **`Dispute`** (esp. wholesale `disputed` payment, and B2C complaints): openedBy, type, evidence (`evidenceUrl`), status (`open → under_review → resolved_*`), resolution, audit; admin + Platform Support access.
- **Policies**: published cancellation/return policy per platform + per shop; **Jordanian consumer-protection** note for B2C; wholesale return terms; no silent reversals — every change audited + notified.

## 13. Tax & Invoicing — Jordan VAT & E-invoicing *(draft)*

- **Tax model**: `TaxRule` (rate, inclusive/exclusive, applies-to, exemptions), `taxRate`, `taxAmount`, `taxableAmount`, `total` = subtotal − discount + shipping + tax; **line-level tax snapshot**; **Jordan VAT (currently 16%)** — verify current rate; shipping taxability; rounding policy. Platform commission taxation separate.
- **Tax invoice**: `Invoice` model; sequential numbering; buyer/seller legal name + **commercial registration + VAT/tax number**; line detail; totals; issue date; **credit notes** for returns/refunds.
- **E-invoicing**: **verify Jordanian national e-invoicing (JoFotara) obligations** for sellers and marketplace facilitators; note schema/integration requirements; this is a compliance *open item*, not silently satisfied.
- **Currency**: single `JOD` (3-decimal fils, matches `Decimal(12,3)`) stated explicitly; **`currency` on `RetailOrder`** (currently missing); currency on `RetailListing`; rounding rules; no FX in initial release (note).

## 14. Commission Rules, Adjustments & Settlement *(draft)*

- **Rate source**: store `commissionRate` on `Business`; optional **`CommissionRule`** (scope: shop/category/product/tier; effective dates; rate). Keep snapshot at order creation (§8). **State units** (percent vs fraction).
- **Base**: commission on net (post-discount, post-return) **retail sales**; exclude shipping & tax unless stated; never on wholesale (§8).
- **Recognition**: commission recognized at `delivered`/`paid` (pick + state); **`CommissionAdjustment`** for cancellations/returns/refunds; period close/locking; rounding.
- **Settlement**: **`Invoice`** to shop for commission; **`Payout`/`Settlement`** + `PayoutMethod`; period statements (§5.4); clarify **who pays platform when shops collect payment** (since platform isn't merchant of record, §1); reconciliation report; dispute path.
- **Subscriptions**: billing model (invoice/payment, trial, renewal, dunning, status), payment method for platform fees, **interaction with commission**, `SubscriptionPlan.features` typed; currently no billing.

## 15. Optical Domain & Prescriptions *(draft)*

- **Product type taxonomy**: `frame`, `lens`, `contact_lens`, `sunglasses`, `reader`, `accessory`, `case`, `solution`, `service`. **Ready-made vs prescription-required vs custom-manufactured**.
- **`Prescription`**: sphere/cylinder/axis/add, PD binocular/monocular, prism, base curve/diameter (contacts), `source` (optometrist/uploaded/self), issue date, **expiry/validity**, **verification**, upload, **consent**; attachable to retail order for custom lenses; prescription-only items gating; **Jordanian medical-device rules for contact lenses** review.
- **`GTIN`/barcode/UPC**; `unitOfMeasure`/pack size; warranty; country-of-origin; safety/compliance marks; recall.
- **Optical attribute seeds + types**; `Attribute.dataType` enum; variant-level images; **wholesale variants**; frame measurements (lens width/bridge/temple); sizing (kids/adult); reading-add range.
- **Custom prescription fulfillment** vs stock ready-made; lab ordering; **receiving wholesale → retail stock** flow. Appointments/eye-exams explicitly in/out of scope.

## 16. Cart, Checkout & Addresses *(draft)*

- **`Cart` / `CartItem`** (retail + wholesale), persistence, expiry, guest cart. **Guest checkout** policy.
- **`Address`**: structured Jordanian address (city, area/district, street, building, floor, landmark, postal code), saved addresses, per-order contact phone + delivery notes. Canonical Jordanian **city list** for `ShippingZone`. `shippingMethod`.
- **Checkout flow** specified end-to-end; totals incl. tax; **COD vs CliQ vs bank** selection + instructions; **`discount`/coupon** model + commission interaction; **`orderLocale`**; **idempotency key**; transactional order + stock locking; **duplicate-submit** protection; **multi-shop split** detail (retail) + **one-supplier-per-order** (wholesale, §8) + multi-supplier wholesale cart split.
- **`orderLocale`** + **bilingual order snapshots** (`productNameSnapshotAr/En`) + brand snapshot + **applied MOQ/increment snapshot**.

## 17. Inventory Model *(draft)*

- **Single authoritative stock**: pick listing-level vs **variant-level**; variant-level recommended when variants exist.
- **`reservedQuantity` + `availableQuantity`**; **inventory ledger/movements** (stock-in/out/adjust/reserve/release); reservation lifecycle + **TTL/expiry**; backorder/preorder; low-stock threshold; stock location/warehouse; **shared vs separate retail/wholesale pools**; null `stockQuantity` semantics (`null` = untracked/unlimited, state it); stock-adjustment audit; concurrency (§8) via transactions + row locking + idempotency. `WholesaleOffer` variants + units.

## 18. Auth, RBAC & Platform Roles *(draft)*

- **Match §3.1 roles**: don't collapse to `owner|manager|staff`. `BusinessMembership.role` ∈ `shop_owner|shop_manager|shop_staff|supplier_owner|supplier_manager|supplier_staff`, or role + capability scope. **Platform roles** separate: **`PlatformAdmin`, `PlatformSupport`** (`PlatformUser`/`platformRole`); not inside `BusinessMembership`.
- **Defined permission keys** + sample sets; inheritance; permission checks server-side per tenant + capability + `isVerified`. **Active-tenant context**; switching; multi-business.
- **Auth hardening**: `Session` model; access/refresh; revocation; expiry; **2FA/MFA**; password policy; reset; **email + phone/OTP**; lockout; rate limiting; login auditing; **PDPL** data-subject tooling. `passwordHash` nullable rationale.
- **Platform support/impersonation**: audited, time-boxed, read-only default; support access logged; business suspension; capability revocation; business deletion + **data export**.

## 19. Business Verification Workflow *(draft)*

- **Status enum**: `pending → under_review → approved → rejected → suspended → revoked`.
- **Required documents** (`documentType` enum) for Jordanian optical businesses: **commercial registration (السجل التجاري)**, **VAT/tax certificate + tax number**, **optical business license**, **owner ID**, **shop photo/address proof**, bank/CliQ details; document `expiry`, `mimeType`, `fileSize`, re-verification triggers; effect on listing/ordering when verification lost. Add `registrationNumber`, `taxNumber`, `licenseNumber` to `Business`. `isVerified` derivation.

## 20. Notifications & Messaging *(draft)*

- **`Notification`**: recipient, type, channel (in-app/email/SMS/WhatsApp), template (AR/EN), payload, read/delivered, preferences + opt-out. Order events → notify customer + shop + supplier.
- **WhatsApp**: official Business API deferred (§2); **click-to-chat `wa.me` fallback**; shop `whatsapp`; order share. **CliQ** alias/IBAN already on `Business`. Support channel + SLA.

## 21. Localization Depth *(draft)*

- Keep `*Ar/*En`, `preferredLanguage`, RTL (§9). Add **translation workflow + status + fallback**; **don't require both languages** (fallback); `nameAr`/`nameEn` required reconsidered; **`orderLocale`**; **bilingual snapshots**; **Arabic search normalization** (alef/ya/ta-marbuta, diacritics, Arabic-Indic digits, definite article); pluralization; per-locale number/currency/date; **`Asia/Amman`**; Jordanian **`+962`** phone normalization.

## 22. Non-Functional Requirements *(draft)*

- **Performance**: TTFB, search latency, checkout/order p95, Meilisearch sync lag; cache; pagination.
- **Scalability/availability**: SLA; horizontal scale; queue workers.
- **Resilience**: **backups + RPO/RTO**; disaster recovery; idempotent retries; dead-letter.
- **Accessibility**: **WCAG 2.1/2.2 AA**, RTL, keyboard, screen reader, focus, contrast, reduced motion.
- **Mobile/PWA**; offline; **observability**: structured logs, metrics, tracing, alerts, `requestId`, **audit retention**; **CI/CD + environments + migrations + seed + rollback + feature flags**; i18n testing; **LTS + security updates**.

## 23. Security & Tenant Isolation *(draft)*

- **Encryption** at rest + in transit; secrets management; **OWASP**; rate limiting; CSRF; secure headers; **least privilege**; separation of duties; penetration testing; dependency scanning; secure upload (malware, type, size); **no secrets in logs**.
- **Tenant isolation in depth**: keep `businessId` scoping (§6) **+ PostgreSQL Row-Level Security** wired correctly for Prisma (`SET LOCAL app.business_id` per transaction; note Prisma middleware deprecation → **Prisma extensions**); never trust client `businessId`; cross-tenant tests; admin audited access. `ProductMaster` global vs tenant-owned resolved (see §24.4).

## 24. Privacy & Compliance — Jordan *(draft)*

- **PDPL (Jordan Personal Data Protection Law No. 24 of 2023)**: lawful basis/consent; **sensitive health data** (prescriptions); data-subject rights (**access, correction, deletion, portability, objection**); retention/deletion; breach notification; controller/processor + **DPA**; cross-border transfers; privacy notice; cookie/consent; **DPO**.
- **Consumer protection / e-commerce**: cancellation/return/refund + dispute; accurate info + pricing transparency (incl. shipping+tax); complaints; age; prohibited products; **TOS / AUP / marketplace-facilitator terms**; liability/indemnity; insurance; shop responsibility matrix; **platform not merchant of record** consistent commission note.
- **Optical product safety / licensing** verify; **VAT** (§13); **JoFotara** (§13).

## 25. API Contract *(draft)*

- **OpenAPI/REST** (or GraphQL); versioning; **pagination/filtering/sorting**; error model; **idempotency keys**; `ETag`; auth + active-tenant header rules; **never trust client `businessId`**; rate limiting; `POST /orders` transaction; **order-totals preview**; **events/outbox + webhooks**; money as string/decimal + currency; locale; `requestId`.

## 26. Testing, CI/CD & Operations *(draft)*

- **Testing**: unit, integration, **contract**, **E2E**, **tenant-isolation**, **concurrency/oversell**, **idempotency**, **snapshot/immutability**, **RLS**, i18n/RTL, a11y; coverage + review gates; **seed data**; test matrix retail/wholesale/multi-role.
- **CI/CD**: lint, `prisma validate`, `prisma format`, migrate (expand-contract), build, test, security scan, staged deploy + rollback; **environments** (dev/stage/prod); secrets; observability wiring; **runbooks**; **SLA/support**; feature flags.

## 27. B2C Acceptance Criteria *(draft — mirrors §10 for B2B)*

B2C marketplace launch-ready when: discovery + filters + shop pages work; multi-shop cart splits into per-shop orders; totals incl. tax correct; **COD + shop CliQ/bank** ordering; order confirmation + number; shop fulfillment + `trackingNumber`; **cancellation/return** path; **reviews** (verified purchase, moderation); **localization AR/EN + RTL**; **guest + registered** checkout; **tenant isolation**; **historical order immutability**; **concurrency no-oversell**; **no unverified shop selling**; **PDPL** basics; **a11y**; retail **commission snapshot + settlement**.

## 28. Schema Patches — Additive, Draft v1.2 *(apply on top of §7; keep schema valid)*

```prisma
// --- enums (replace free-string statuses) ---
enum RetailOrderStatus { pending confirmed preparing shipped delivered completed cancelled return_requested returned refunded failed }
enum RetailPaymentStatus { pending paid partially_refunded refunded failed cod_collected }
enum WholesaleOrderStatus { pending_supplier_confirmation confirmed preparing dispatched delivered received completed rejected cancelled_by_buyer cancelled_by_supplier return_requested returned }
enum WholesalePaymentStatus { unpaid partially_paid paid disputed refunded }
enum VerificationStatus { pending under_review approved rejected suspended revoked }
enum PlatformRole { admin support }
enum ProductType { frame lens contact_lens sunglasses reader accessory case solution service }

// --- field additions (illustrative; merge into §7 models) ---
// Business: registrationNumber, taxNumber, licenseNumber, commissionRate Decimal(5,2), defaultCurrency @default("JOD"), suspendedAt DateTime?
// RetailOrder: currency @default("JOD"), taxRate, taxAmount @default(0), orderLocale, shippingMethod, paymentReference, paidAt, cancelledAt, cancelReason, idempotencyKey @unique, trackingNumber
// RetailOrderItem: productNameArSnapshot, productNameEnSnapshot, brandSnapshot, taxRate, taxAmount, onDelete: Restrict; make listing FK nullable for immutability + snapshots
// WholesaleOrder: trackingNumber, shippingMethod, expectedDeliveryAt, cancelledAt, cancelReason, paymentDueAt, idempotencyKey @unique
// WholesaleOrderItem: minOrderQuantitySnapshot, quantityIncrementSnapshot, taxAmount, appliedTierSnapshot Json
// RetailListing: barcode, unitOfMeasure, reservedQuantity @default(0), lowStockThreshold, onDelete: Restrict + deletedAt
// RetailVariant: barcode @unique, imageUrl; stock model documented (variant authoritative)
// WholesaleOffer: barcode, unitOfMeasure, packSize, leadTimeDays, reservedQuantity, minOrderValue, maxOrderQuantity; variants (see draft)
// Review: add CHECK rating BETWEEN 1 AND 5; replyText; media; anti-self-review rule
// BusinessMembership.role: enum incl. shop_/supplier_ roles (see §18); document permission keys

// --- new models (draft; relations/back-relations + @@index to add) ---
model PlatformUser { id String @id @default(uuid()) @db.Uuid; userId String @unique; platformRole PlatformRole; isActive Boolean @default(true); createdAt DateTime @default(now()) }
model Cart { id String @id @default(uuid()) @db.Uuid; userId String?; businessId String?; sessionId String?; kind String; createdAt DateTime @default(now()); expiresAt DateTime?; items CartItem[] }
model CartItem { id String @id @default(uuid()) @db.Uuid; cartId String; kind String; listingId String?; offerId String?; variantId String?; quantity Int; @@index([cartId]) }
model Address { id String @id @default(uuid()) @db.Uuid; businessId String?; userId String?; label String?; city String; area String?; street String?; building String?; floor String?; landmark String?; postalCode String?; contactPhone String?; @@index([userId]); @@index([businessId]) }
model Prescription { id String @id @default(uuid()) @db.Uuid; userId String; sphereOd Decimal?; sphereOs Decimal?; cylinderOd Decimal?; cylinderOs Decimal?; axisOd Int?; axisOs Int?; addOd Decimal?; addOs Decimal?; pdBinocular Decimal?; pdRight Decimal?; pdLeft Decimal?; prismJson Json?; contactJson Json?; source String?; issuedAt DateTime?; expiresAt DateTime?; verified Boolean @default(false); documentUrl String?; consentGiven Boolean @default(false); createdAt DateTime @default(now()); @@index([userId]) }
model RetailOrderEvent { id String @id @default(uuid()) @db.Uuid; retailOrderId String; fromStatus String?; toStatus String; changedById String?; notes String?; createdAt DateTime @default(now()); @@index([retailOrderId]) }
model Cancellation { id String @id @default(uuid()) @db.Uuid; kind String; orderKind String; orderId String; requestedById String?; reason String?; cancelledAt DateTime; restock Boolean @default(true); @@index([orderId]) }
model Return { id String @id @default(uuid()) @db.Uuid; orderKind String; orderId String; status String; reason String?; restocking Boolean @default(true); requestedById String?; createdAt DateTime @default(now()); items Json?; @@index([orderId]) }
model Refund { id String @id @default(uuid()) @db.Uuid; orderKind String; orderId String; amount Decimal @db.Decimal(12,3); currency String @default("JOD"); method String?; paymentReference String?; commissionReversalId String?; refundedAt DateTime; createdAt DateTime @default(now()); @@index([orderId]) }
model Dispute { id String @id @default(uuid()) @db.Uuid; orderKind String; orderId String; type String; status String; openedById String?; evidenceUrl String?; resolution String?; createdAt DateTime @default(now()); resolvedAt DateTime?; @@index([orderId]) }
model CommissionRule { id String @id @default(uuid()) @db.Uuid; scope String; scopeId String?; rate Decimal @db.Decimal(5,2); effectiveFrom DateTime; effectiveUntil DateTime?; isActive Boolean @default(true); @@index([scopeId]) }
model CommissionAdjustment { id String @id @default(uuid()) @db.Uuid; commissionLedgerId String; amount Decimal @db.Decimal(12,3); reason String; createdAt DateTime @default(now()); @@index([commissionLedgerId]) }
model Invoice { id String @id @default(uuid()) @db.Uuid; number String @unique; businessId String; kind String; subtotal Decimal @db.Decimal(12,3); taxAmount Decimal @default(0) @db.Decimal(12,3); total Decimal @db.Decimal(12,3); currency String @default("JOD"); status String; issuedAt DateTime; dueAt DateTime?; creditNoteForId String?; @@index([businessId]) }
model Payout { id String @id @default(uuid()) @db.Uuid; businessId String; amount Decimal @db.Decimal(12,3); currency String @default("JOD"); periodMonth DateTime; status String; paidAt DateTime?; method String?; reference String?; @@index([businessId]) }
model Notification { id String @id @default(uuid()) @db.Uuid; recipientUserId String?; recipientBusinessId String?; type String; channel String; titleAr String?; titleEn String?; bodyAr String?; bodyEn String?; payload Json?; readAt DateTime?; createdAt DateTime @default(now()); @@index([recipientUserId]); @@index([recipientBusinessId]) }
model InventoryMovement { id String @id @default(uuid()) @db.Uuid; businessId String; skuOrOfferId String; variantId String?; type String; quantity Int; balanceAfter Int; referenceType String?; referenceId String?; createdAt DateTime @default(now()); @@index([businessId]); @@index([skuOrOfferId]) }
model Session { id String @id @default(uuid()) @db.Uuid; userId String; tokenHash String; ipAddress String?; userAgent String?; expiresAt DateTime; revokedAt DateTime?; createdAt DateTime @default(now()); @@index([userId]) }
model ProductVariantImage { id String @id @default(uuid()) @db.Uuid; variantId String; url String; sortOrder Int @default(0); @@index([variantId]) }

// --- indexing baseline (add @@index; Postgres does NOT auto-index FKs) ---
// e.g. @@index([businessId]) on every tenant-owned model; @@index on order FKs (retailOrderId/wholesaleOrderId/retailListingId/wholesaleOfferId/retailVariantId/productMasterId/customerId/recordedBy*), status, createdAt, orderNumber, slug, and AuditLog(actor*, entity*, createdAt).
// --- timestamps: use @db.Timestamptz + UTC; @db.Timestamptz vs @db.Date chosen per field; timezone Asia/Amman for display. ---
// --- email: citext or lowercase + unique; phone +962 normalization. ---
// --- order numbers: sequence + format + concurrency; do not rely on app-side randomness. ---
// --- onDelete: explicit everywhere; Restrict for order FKs; soft delete (deletedAt); conflict resolution vs §8 immutability. ---
```

## 29. v1.2 Cleaning Notes *(this revision)*

- Stripped all markdown backslash-escapes, including inside the `prisma` code fence (e.g. `=`, `_`, `[`, `]`, `(`, `)`, `|`, `-`, `.`, `+`, `*`, `#`, backticks).
- Normalized **LF** line endings; trimmed trailing whitespace; removed stray hard-break noise.
- Fixed inconsistent numbering/escaping of sections 8–10.
- Bumped **Version 1.1 → 1.2**; added changelog.
- Left sections 1–10 content intact; appended **draft** sections 11–29.
- **`prisma validate` not run** (Prisma not installed, no network here) — run in CI; schema cleaned but **not mechanically verified**.

**End of Specification v1.2 (draft).**
