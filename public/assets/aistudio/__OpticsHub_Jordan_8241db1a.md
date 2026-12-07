\# OpticsHub Jordan  
\#\# Multi-Tenant Eyeglasses & Optics Marketplace \+ B2B Wholesale Platform  
\#\#\# Complete Product & Technical Specification — Version 1.1  
\*\*Date:\*\* December 2026    
\*\*Status:\*\* Ready for development    
\*\*Supersedes:\*\* PRD Version 1.0

\---

\#\# 1\. Executive Summary

OpticsHub Jordan is a multi-tenant SaaS platform serving the Jordanian optical industry. It combines two connected marketplaces:

\- \*\*B2C Customer Marketplace\*\*: A public marketplace where customers discover eyewear and optical products from multiple verified optical shops, view the seller, and purchase directly from that shop.  
\- \*\*B2B Wholesale Marketplace\*\*: A closed marketplace where verified optical shops purchase products directly from wholesalers, distributors and manufacturers.

Both marketplaces are included in the \*\*initial release\*\*.

Wholesale suppliers are founding commercial participants in the platform. They provide the initial product supply and commercial activity that helps attract optical shops and establish the marketplace.

OpticsHub acts as a \*\*marketplace facilitator\*\*, not the merchant of record for retail transactions. Shops remain responsible for customer fulfillment, delivery, payment collection, returns and customer support.

For wholesale transactions, suppliers and optical shops transact directly. OpticsHub facilitates product discovery, ordering, order tracking and commercial records, but does \*\*not\*\* collect or hold wholesale payments in the initial release.

\*\*Revenue model:\*\*  
\- Variable commissions on eligible B2C marketplace sales  
\- SaaS subscription plans for businesses  
\- Potential future wholesale transaction fees or supplier subscription plans

\---

\#\# 2\. Product Scope and Launch Commitments

\#\#\# Must be included in the initial release:  
\- Public B2C marketplace  
\- Individual optical shop pages  
\- Wholesale supplier accounts and dashboards  
\- Wholesale product catalogues  
\- Wholesale pricing and quantity-based price tiers  
\- Minimum order quantities (MOQ)  
\- Direct wholesale ordering  
\- Supplier order confirmation and fulfillment workflows  
\- Offline wholesale payment arrangements and payment-status tracking  
\- Verified shop access to wholesale purchasing  
\- Business verification and approval  
\- Multi-tenant data isolation  
\- Arabic and English interfaces  
\- Platform administration and reporting

\#\#\# Explicitly NOT required for initial release:  
\- Wholesale request-for-quotation workflows  
\- Platform-collected wholesale payments  
\- Credit facilities  
\- Integrated wholesale payment processing (cards, escrow, wallets)  
\- Official WhatsApp Business API messaging  
\- Advanced advertising tools  
\- Automated logistics integrations

\---

\#\# 3\. User Roles and Business Types

\#\#\# 3.1 User Roles

\| Role                        \| Initial-release access                                      \|  
\|----------------------------\|-------------------------------------------------------------\|  
\| End Customer               \| Public marketplace, shop pages, retail orders, reviews      \|  
\| Shop Owner                 \| Shop administration, retail sales, wholesale purchasing     \|  
\| Shop Manager               \| Assigned shop operations and purchasing permissions         \|  
\| Shop Staff                 \| Permission-controlled retail and wholesale operations       \|  
\| Wholesale Supplier Owner   \| Supplier profile, catalogue, pricing, orders, staff, analytics \|  
\| Supplier Manager           \| Supplier operations and assigned permissions                \|  
\| Supplier Staff             \| Permission-controlled catalogue and order processing        \|  
\| Platform Admin             \| Full platform control                                       \|  
\| Platform Support           \| Restricted administrative permissions                       \|

A user may belong to more than one business and may hold different roles in each business.

\#\#\# 3.2 Business Types

A \*\*Business\*\* is the central tenant entity. A business can have one or both capabilities:

\- \`retail\_shop\`  
\- \`wholesale\_supplier\`

\*\*Optical Shop capabilities:\*\*  
\- Retail catalogue and pricing  
\- Customer orders  
\- Shop inventory  
\- Delivery and shipping zones  
\- Customer communication  
\- Wholesale purchasing  
\- Retail sales and commission reporting

\*\*Wholesale Supplier capabilities:\*\*  
\- Wholesale catalogue  
\- Wholesale pricing \+ MOQ \+ quantity tiers  
\- Wholesale inventory  
\- Direct orders from optical shops  
\- Order confirmation and fulfillment  
\- Supplier staff and analytics

\---

\#\# 4\. Core Business Principles

\- OpticsHub is a facilitator, not the seller or merchant of record.  
\- Retail shops own their B2C customer relationships and fulfillment.  
\- Wholesale suppliers own their B2B product offers, order acceptance and fulfillment.  
\- Wholesale ordering is direct (no quotation approval required).  
\- Wholesale payments are arranged directly between supplier and shop.  
\- The platform records wholesale payment status but does \*\*not\*\* process or hold wholesale funds initially.  
\- Retail and wholesale transactions have completely separate order lifecycles and financial records.  
\- Each business controls its own catalogue, inventory, staff, settings and transactions.  
\- Strong tenant isolation is mandatory.  
\- Arabic and English are supported from launch.  
\- Mobile-first operation and WhatsApp communication are priorities.

\---

\#\# 5\. Functional Requirements (Summary)

\#\#\# 5.1 Public B2C Marketplace  
\- Aggregated product discovery from all approved shops  
\- Advanced filters (category, brand, frame type, lens type, material, gender, price, city, shop rating)  
\- Product detail pages showing clear seller identity \+ WhatsApp \+ email  
\- Per-shop stock and delivery options  
\- Multi-shop cart is automatically split into independent shop orders at checkout  
\- Customer reviews (product \+ shop)

\#\#\# 5.2 Individual Shop Pages  
\- Public page at \`/shops/{slug}\`  
\- Branding, location, opening hours, catalogue, reviews, contact methods

\#\#\# 5.3 Wholesale Marketplace (Core Initial Feature)  
\- Restricted to verified optical shops only  
\- Suppliers create wholesale offers with base price, MOQ, quantity tiers  
\- Direct ordering workflow  
\- Server-side validation of MOQ, quantity increments and price tiers  
\- Full order lifecycle with status history  
\- Offline payment status tracking (unpaid / partially\_paid / paid / disputed)  
\- Separate buyer and supplier dashboards

\#\#\# 5.4 Retail Vendor Dashboard  
\- Product & variant management with optical attributes  
\- Inventory, orders, shipping zones  
\- Commission statements  
\- Staff & permissions  
\- Wholesale purchasing access

\#\#\# 5.5 Payments & Commission  
\- B2C: COD or shop’s own CliQ / bank details  
\- Platform calculates variable commission per shop (snapshot at order time)  
\- Wholesale: offline only (no platform money handling)

\#\#\# 5.6 Admin Panel  
\- Business verification  
\- Commission configuration  
\- Subscription management  
\- Order monitoring  
\- Audit logs  
\- Analytics

\---

\#\# 6\. Technical Architecture

\#\#\# Recommended Stack  
\- \*\*Frontend:\*\* Next.js 15 (App Router) \+ TypeScript \+ Tailwind \+ shadcn/ui  
\- \*\*Backend:\*\* NestJS (modular)  
\- \*\*Database:\*\* PostgreSQL \+ Prisma  
\- \*\*Search:\*\* Meilisearch  
\- \*\*Cache / Queues:\*\* Redis  
\- \*\*Storage:\*\* S3-compatible (Cloudflare R2 recommended)  
\- \*\*Auth:\*\* Custom JWT \+ session with multi-tenant context

\#\#\# Multi-Tenant Rules  
\- Central \`Business\` entity  
\- Capabilities (\`retail\_shop\`, \`wholesale\_supplier\`) are attached to businesses  
\- Users join businesses via \`BusinessMembership\` with role \+ permissions  
\- Every tenant-owned resource must be scoped by \`businessId\`  
\- Never trust client-supplied \`businessId\` — always resolve from authenticated membership  
\- Use Prisma middleware or NestJS guards for tenant isolation  
\- Prefer Row-Level Security in PostgreSQL as defense in depth

\#\#\# Product Model (Critical)  
\- \`ProductMaster\` \= shared identity \+ technical/optical attributes  
\- \`RetailListing\` \= shop-specific commercial offer (price, stock, visibility)  
\- \`WholesaleOffer\` \= supplier-specific commercial offer (price, MOQ, tiers, stock)

\---

\#\# 7\. Database Schema (Prisma)

\`\`\`prisma  
// \=====================================================  
// OpticsHub Jordan \- Prisma Schema v1.1  
// Dual Marketplace (B2C \+ B2B) \+ Shared Business Identity  
// \=====================================================

generator client {  
  provider \= "prisma-client-js"  
}

datasource db {  
  provider \= "postgresql"  
  url      \= env("DATABASE\_URL")  
}

// \=====================================================  
// 1\. IDENTITY & MULTI-TENANCY  
// \=====================================================

model User {  
  id                 String   @id @default(uuid()) @db.Uuid  
  email              String   @unique @db.VarChar(255)  
  phone              String?  @db.VarChar(20)  
  passwordHash       String?  @map("password\_hash")  
  fullName           String   @map("full\_name") @db.VarChar(255)  
  preferredLanguage  String   @default("ar") @map("preferred\_language") @db.VarChar(5)  
  isActive           Boolean  @default(true) @map("is\_active")  
  lastLoginAt        DateTime? @map("last\_login\_at")  
  createdAt          DateTime @default(now()) @map("created\_at")  
  updatedAt          DateTime @updatedAt @map("updated\_at")

  memberships              BusinessMembership\[\]  
  invitedMemberships       BusinessMembership\[\] @relation("InvitedBy")  
  uploadedDocuments        BusinessDocument\[\]   @relation("UploadedBy")  
  reviewedDocuments        BusinessDocument\[\]   @relation("ReviewedBy")  
  verificationEvents       BusinessVerificationEvent\[\]  
  retailOrders             RetailOrder\[\]  
  createdWholesaleOrders   WholesaleOrder\[\]     @relation("CreatedBy")  
  statusHistoryChanges     WholesaleOrderStatusHistory\[\]  
  paymentRecords           WholesalePaymentRecord\[\]  
  reviews                  Review\[\]  
  auditLogs                AuditLog\[\]

  @@map("users")  
}

model Business {  
  id                  String   @id @default(uuid()) @db.Uuid  
  slug                String   @unique @db.VarChar(100)  
  legalNameAr         String   @map("legal\_name\_ar") @db.VarChar(255)  
  legalNameEn         String   @map("legal\_name\_en") @db.VarChar(255)  
  tradeNameAr         String?  @map("trade\_name\_ar") @db.VarChar(255)  
  tradeNameEn         String?  @map("trade\_name\_en") @db.VarChar(255)  
  descriptionAr       String?  @map("description\_ar")  
  descriptionEn       String?  @map("description\_en")  
  logoUrl             String?  @map("logo\_url")  
  bannerUrl           String?  @map("banner\_url")  
  city                String?  @db.VarChar(100)  
  address             String?  
  latitude            Decimal? @db.Decimal(10, 8\)  
  longitude           Decimal? @db.Decimal(11, 8\)  
  phone               String?  @db.VarChar(20)  
  whatsapp            String   @db.VarChar(20)  
  email               String   @db.VarChar(255)  
  website             String?  
  cliqAlias           String?  @map("cliq\_alias") @db.VarChar(100)  
  cliqIban            String?  @map("cliq\_iban") @db.VarChar(50)  
  bankName            String?  @map("bank\_name") @db.VarChar(100)  
  bankAccountName     String?  @map("bank\_account\_name") @db.VarChar(255)  
  isVerified          Boolean  @default(false) @map("is\_verified")  
  isActive            Boolean  @default(true) @map("is\_active")  
  verificationStatus  String   @default("pending") @map("verification\_status") @db.VarChar(30)  
  ratingAvg           Decimal  @default(0.00) @map("rating\_avg") @db.Decimal(3, 2\)  
  ratingCount         Int      @default(0) @map("rating\_count")  
  createdAt           DateTime @default(now()) @map("created\_at")  
  updatedAt           DateTime @updatedAt @map("updated\_at")

  capabilities            BusinessCapability\[\]  
  memberships             BusinessMembership\[\]  
  documents               BusinessDocument\[\]  
  verificationEvents      BusinessVerificationEvent\[\]  
  retailListings          RetailListing\[\]  
  wholesaleOffers         WholesaleOffer\[\]  
  retailOrders            RetailOrder\[\]  
  commissionLedger        RetailCommissionLedger\[\]  
  buyerWholesaleOrders    WholesaleOrder\[\] @relation("BuyerBusiness")  
  supplierWholesaleOrders WholesaleOrder\[\] @relation("SupplierBusiness")  
  paymentRecords          WholesalePaymentRecord\[\]  
  shippingZones           ShippingZone\[\]  
  reviews                 Review\[\]  
  subscriptions           BusinessSubscription\[\]  
  auditLogs               AuditLog\[\]

  @@map("businesses")  
}

model BusinessCapability {  
  id          String   @id @default(uuid()) @db.Uuid  
  businessId  String   @map("business\_id") @db.Uuid  
  capability  String   @db.VarChar(30) // retail\_shop \| wholesale\_supplier  
  isActive    Boolean  @default(true) @map("is\_active")  
  activatedAt DateTime @default(now()) @map("activated\_at")

  business Business @relation(fields: \[businessId\], references: \[id\], onDelete: Cascade)

  @@unique(\[businessId, capability\])  
  @@map("business\_capabilities")  
}

model BusinessMembership {  
  id          String   @id @default(uuid()) @db.Uuid  
  businessId  String   @map("business\_id") @db.Uuid  
  userId      String   @map("user\_id") @db.Uuid  
  role        String   @db.VarChar(50) // owner \| manager \| staff  
  permissions Json     @default("{}")  
  isActive    Boolean  @default(true) @map("is\_active")  
  invitedById String?  @map("invited\_by") @db.Uuid  
  joinedAt    DateTime @default(now()) @map("joined\_at")

  business  Business @relation(fields: \[businessId\], references: \[id\], onDelete: Cascade)  
  user      User     @relation(fields: \[userId\], references: \[id\], onDelete: Cascade)  
  invitedBy User?    @relation("InvitedBy", fields: \[invitedById\], references: \[id\])

  @@unique(\[businessId, userId\])  
  @@map("business\_memberships")  
}

model BusinessDocument {  
  id           String    @id @default(uuid()) @db.Uuid  
  businessId   String    @map("business\_id") @db.Uuid  
  documentType String    @map("document\_type") @db.VarChar(50)  
  fileUrl      String    @map("file\_url")  
  fileName     String?   @map("file\_name") @db.VarChar(255)  
  uploadedById String?   @map("uploaded\_by") @db.Uuid  
  status       String    @default("pending") @db.VarChar(30)  
  reviewedById String?   @map("reviewed\_by") @db.Uuid  
  reviewedAt   DateTime? @map("reviewed\_at")  
  notes        String?  
  createdAt    DateTime  @default(now()) @map("created\_at")

  business   Business @relation(fields: \[businessId\], references: \[id\], onDelete: Cascade)  
  uploadedBy User?    @relation("UploadedBy", fields: \[uploadedById\], references: \[id\])  
  reviewedBy User?    @relation("ReviewedBy", fields: \[reviewedById\], references: \[id\])

  @@map("business\_documents")  
}

model BusinessVerificationEvent {  
  id          String   @id @default(uuid()) @db.Uuid  
  businessId  String   @map("business\_id") @db.Uuid  
  eventType   String   @map("event\_type") @db.VarChar(50)  
  fromStatus  String?  @map("from\_status") @db.VarChar(30)  
  toStatus    String?  @map("to\_status") @db.VarChar(30)  
  performedBy String?  @map("performed\_by") @db.Uuid  
  notes       String?  
  createdAt   DateTime @default(now()) @map("created\_at")

  business  Business @relation(fields: \[businessId\], references: \[id\], onDelete: Cascade)  
  performer User?    @relation(fields: \[performedBy\], references: \[id\])

  @@map("business\_verification\_events")  
}

// \=====================================================  
// 2\. PRODUCT MASTER \+ COMMERCIAL LISTINGS  
// \=====================================================

model Brand {  
  id        String   @id @default(uuid()) @db.Uuid  
  name      String   @unique @db.VarChar(255)  
  slug      String   @unique @db.VarChar(100)  
  logoUrl   String?  @map("logo\_url")  
  isActive  Boolean  @default(true) @map("is\_active")

  productMasters ProductMaster\[\]

  @@map("brands")  
}

model Category {  
  id        String   @id @default(uuid()) @db.Uuid  
  parentId  String?  @map("parent\_id") @db.Uuid  
  slug      String   @unique @db.VarChar(100)  
  nameAr    String   @map("name\_ar") @db.VarChar(255)  
  nameEn    String   @map("name\_en") @db.VarChar(255)  
  imageUrl  String?  @map("image\_url")  
  sortOrder Int      @default(0) @map("sort\_order")  
  isActive  Boolean  @default(true) @map("is\_active")

  parent         Category?  @relation("CategoryHierarchy", fields: \[parentId\], references: \[id\])  
  children       Category\[\] @relation("CategoryHierarchy")  
  productMasters ProductMaster\[\]

  @@map("categories")  
}

model ProductMaster {  
  id            String   @id @default(uuid()) @db.Uuid  
  brandId       String?  @map("brand\_id") @db.Uuid  
  categoryId    String?  @map("category\_id") @db.Uuid  
  modelCode     String?  @map("model\_code") @db.VarChar(100)  
  nameAr        String   @map("name\_ar") @db.VarChar(500)  
  nameEn        String   @map("name\_en") @db.VarChar(500)  
  descriptionAr String?  @map("description\_ar")  
  descriptionEn String?  @map("description\_en")  
  isActive      Boolean  @default(true) @map("is\_active")  
  createdAt     DateTime @default(now()) @map("created\_at")  
  updatedAt     DateTime @updatedAt @map("updated\_at")

  brand              Brand?                        @relation(fields: \[brandId\], references: \[id\])  
  category           Category?                     @relation(fields: \[categoryId\], references: \[id\])  
  images             ProductMasterImage\[\]  
  attributeValues    ProductMasterAttributeValue\[\]  
  retailListings     RetailListing\[\]  
  wholesaleOffers    WholesaleOffer\[\]

  @@map("product\_masters")  
}

model ProductMasterImage {  
  id              String  @id @default(uuid()) @db.Uuid  
  productMasterId String  @map("product\_master\_id") @db.Uuid  
  url             String  
  altText         String? @map("alt\_text") @db.VarChar(255)  
  sortOrder       Int     @default(0) @map("sort\_order")  
  isPrimary       Boolean @default(false) @map("is\_primary")

  productMaster ProductMaster @relation(fields: \[productMasterId\], references: \[id\], onDelete: Cascade)

  @@map("product\_master\_images")  
}

model RetailListing {  
  id                   String   @id @default(uuid()) @db.Uuid  
  businessId           String   @map("business\_id") @db.Uuid  
  productMasterId      String   @map("product\_master\_id") @db.Uuid  
  sku                  String?  @db.VarChar(100)  
  retailPrice          Decimal  @map("retail\_price") @db.Decimal(12, 3\)  
  compareAtPrice       Decimal? @map("compare\_at\_price") @db.Decimal(12, 3\)  
  stockQuantity        Int      @default(0) @map("stock\_quantity")  
  isActive             Boolean  @default(true) @map("is\_active")  
  isFeatured           Boolean  @default(false) @map("is\_featured")  
  shopSpecificTitleAr  String?  @map("shop\_specific\_title\_ar") @db.VarChar(500)  
  shopSpecificTitleEn  String?  @map("shop\_specific\_title\_en") @db.VarChar(500)  
  shopSpecificDescAr   String?  @map("shop\_specific\_desc\_ar")  
  shopSpecificDescEn   String?  @map("shop\_specific\_desc\_en")  
  viewCount            Int      @default(0) @map("view\_count")  
  soldCount            Int      @default(0) @map("sold\_count")  
  createdAt            DateTime @default(now()) @map("created\_at")  
  updatedAt            DateTime @updatedAt @map("updated\_at")

  business      Business             @relation(fields: \[businessId\], references: \[id\], onDelete: Cascade)  
  productMaster ProductMaster        @relation(fields: \[productMasterId\], references: \[id\])  
  images        RetailListingImage\[\]  
  variants      RetailVariant\[\]  
  orderItems    RetailOrderItem\[\]  
  reviews       Review\[\]

  @@unique(\[businessId, sku\])  
  @@map("retail\_listings")  
}

model RetailListingImage {  
  id              String  @id @default(uuid()) @db.Uuid  
  retailListingId String  @map("retail\_listing\_id") @db.Uuid  
  url             String  
  sortOrder       Int     @default(0) @map("sort\_order")  
  isPrimary       Boolean @default(false) @map("is\_primary")

  retailListing RetailListing @relation(fields: \[retailListingId\], references: \[id\], onDelete: Cascade)

  @@map("retail\_listing\_images")  
}

model WholesaleOffer {  
  id                 String    @id @default(uuid()) @db.Uuid  
  businessId         String    @map("business\_id") @db.Uuid  
  productMasterId    String    @map("product\_master\_id") @db.Uuid  
  sku                String?   @db.VarChar(100)  
  baseWholesalePrice Decimal   @map("base\_wholesale\_price") @db.Decimal(12, 3\)  
  currency           String    @default("JOD") @db.VarChar(3)  
  minOrderQuantity   Int       @default(1) @map("min\_order\_quantity")  
  quantityIncrement  Int       @default(1) @map("quantity\_increment")  
  stockQuantity      Int?      @map("stock\_quantity")  
  isActive           Boolean   @default(true) @map("is\_active")  
  availableFrom      DateTime? @map("available\_from") @db.Date  
  availableUntil     DateTime? @map("available\_until") @db.Date  
  createdAt          DateTime  @default(now()) @map("created\_at")  
  updatedAt          DateTime  @updatedAt @map("updated\_at")

  business      Business             @relation(fields: \[businessId\], references: \[id\], onDelete: Cascade)  
  productMaster ProductMaster        @relation(fields: \[productMasterId\], references: \[id\])  
  priceTiers    WholesalePriceTier\[\]  
  orderItems    WholesaleOrderItem\[\]

  @@map("wholesale\_offers")  
}

model WholesalePriceTier {  
  id               String  @id @default(uuid()) @db.Uuid  
  wholesaleOfferId String  @map("wholesale\_offer\_id") @db.Uuid  
  minQuantity      Int     @map("min\_quantity")  
  maxQuantity      Int?    @map("max\_quantity")  
  unitPrice        Decimal @map("unit\_price") @db.Decimal(12, 3\)  
  sortOrder        Int     @default(0) @map("sort\_order")

  wholesaleOffer WholesaleOffer @relation(fields: \[wholesaleOfferId\], references: \[id\], onDelete: Cascade)

  @@map("wholesale\_price\_tiers")  
}

// \=====================================================  
// 3\. OPTICAL ATTRIBUTES  
// \=====================================================

model AttributeGroup {  
  id        String   @id @default(uuid()) @db.Uuid  
  code      String   @unique @db.VarChar(50)  
  nameAr    String   @map("name\_ar") @db.VarChar(100)  
  nameEn    String   @map("name\_en") @db.VarChar(100)  
  sortOrder Int      @default(0) @map("sort\_order")  
  isActive  Boolean  @default(true) @map("is\_active")

  attributes Attribute\[\]

  @@map("attribute\_groups")  
}

model Attribute {  
  id              String  @id @default(uuid()) @db.Uuid  
  groupId         String? @map("group\_id") @db.Uuid  
  code            String  @unique @db.VarChar(80)  
  nameAr          String  @map("name\_ar") @db.VarChar(150)  
  nameEn          String  @map("name\_en") @db.VarChar(150)  
  dataType        String  @map("data\_type") @db.VarChar(30)  
  unit            String? @db.VarChar(30)  
  isFilterable    Boolean @default(true) @map("is\_filterable")  
  isRequired      Boolean @default(false) @map("is\_required")  
  isVariantLevel  Boolean @default(false) @map("is\_variant\_level")  
  appliesTo       String\[\] @default(\[\]) @map("applies\_to")  
  sortOrder       Int     @default(0) @map("sort\_order")  
  validationRules Json    @default("{}") @map("validation\_rules")  
  isActive        Boolean @default(true) @map("is\_active")

  group                      AttributeGroup?               @relation(fields: \[groupId\], references: \[id\])  
  options                    AttributeOption\[\]  
  productMasterValues        ProductMasterAttributeValue\[\]  
  retailVariantValues        RetailVariantAttributeValue\[\]

  @@map("attributes")  
}

model AttributeOption {  
  id          String  @id @default(uuid()) @db.Uuid  
  attributeId String  @map("attribute\_id") @db.Uuid  
  value       String  @db.VarChar(100)  
  labelAr     String  @map("label\_ar") @db.VarChar(150)  
  labelEn     String  @map("label\_en") @db.VarChar(150)  
  sortOrder   Int     @default(0) @map("sort\_order")  
  isActive    Boolean @default(true) @map("is\_active")

  attribute Attribute @relation(fields: \[attributeId\], references: \[id\], onDelete: Cascade)

  productMasterValues ProductMasterAttributeValue\[\]  
  retailVariantValues RetailVariantAttributeValue\[\]

  @@unique(\[attributeId, value\])  
  @@map("attribute\_options")  
}

model ProductMasterAttributeValue {  
  id              String   @id @default(uuid()) @db.Uuid  
  productMasterId String   @map("product\_master\_id") @db.Uuid  
  attributeId     String   @map("attribute\_id") @db.Uuid  
  valueText       String?  @map("value\_text")  
  valueNumber     Decimal? @map("value\_number") @db.Decimal(12, 4\)  
  valueBoolean    Boolean? @map("value\_boolean")  
  optionId        String?  @map("option\_id") @db.Uuid

  productMaster ProductMaster   @relation(fields: \[productMasterId\], references: \[id\], onDelete: Cascade)  
  attribute     Attribute       @relation(fields: \[attributeId\], references: \[id\])  
  option        AttributeOption? @relation(fields: \[optionId\], references: \[id\])

  @@unique(\[productMasterId, attributeId\])  
  @@map("product\_master\_attribute\_values")  
}

model RetailVariant {  
  id              String  @id @default(uuid()) @db.Uuid  
  retailListingId String  @map("retail\_listing\_id") @db.Uuid  
  sku             String? @db.VarChar(100)  
  name            String? @db.VarChar(255)  
  price           Decimal? @db.Decimal(12, 3\)  
  stockQuantity   Int     @default(0) @map("stock\_quantity")  
  isActive        Boolean @default(true) @map("is\_active")

  retailListing   RetailListing                 @relation(fields: \[retailListingId\], references: \[id\], onDelete: Cascade)  
  attributeValues RetailVariantAttributeValue\[\]  
  orderItems      RetailOrderItem\[\]

  @@map("retail\_variants")  
}

model RetailVariantAttributeValue {  
  id              String   @id @default(uuid()) @db.Uuid  
  retailVariantId String   @map("retail\_variant\_id") @db.Uuid  
  attributeId     String   @map("attribute\_id") @db.Uuid  
  valueText       String?  @map("value\_text")  
  valueNumber     Decimal? @map("value\_number") @db.Decimal(12, 4\)  
  valueBoolean    Boolean? @map("value\_boolean")  
  optionId        String?  @map("option\_id") @db.Uuid

  retailVariant RetailVariant    @relation(fields: \[retailVariantId\], references: \[id\], onDelete: Cascade)  
  attribute     Attribute        @relation(fields: \[attributeId\], references: \[id\])  
  option        AttributeOption? @relation(fields: \[optionId\], references: \[id\])

  @@unique(\[retailVariantId, attributeId\])  
  @@map("retail\_variant\_attribute\_values")  
}

// \=====================================================  
// 4\. RETAIL ORDERS \+ COMMISSION  
// \=====================================================

model RetailOrder {  
  id               String    @id @default(uuid()) @db.Uuid  
  orderNumber      String    @unique @map("order\_number") @db.VarChar(30)  
  businessId       String    @map("business\_id") @db.Uuid  
  customerId       String?   @map("customer\_id") @db.Uuid  
  customerName     String    @map("customer\_name") @db.VarChar(255)  
  customerPhone    String    @map("customer\_phone") @db.VarChar(20)  
  customerEmail    String?   @map("customer\_email") @db.VarChar(255)  
  customerCity     String?   @map("customer\_city") @db.VarChar(100)  
  customerAddress  String    @map("customer\_address")  
  status           String    @default("pending") @db.VarChar(50)  
  paymentMethod    String    @map("payment\_method") @db.VarChar(30)  
  paymentStatus    String    @default("pending") @map("payment\_status") @db.VarChar(30)  
  subtotal         Decimal   @db.Decimal(12, 3\)  
  shippingCost     Decimal   @default(0) @map("shipping\_cost") @db.Decimal(12, 3\)  
  discountAmount   Decimal   @default(0) @map("discount\_amount") @db.Decimal(12, 3\)  
  totalAmount      Decimal   @map("total\_amount") @db.Decimal(12, 3\)  
  commissionRate   Decimal   @map("commission\_rate") @db.Decimal(5, 2\)  
  commissionAmount Decimal   @map("commission\_amount") @db.Decimal(12, 3\)  
  notes            String?  
  trackingNumber   String?   @map("tracking\_number") @db.VarChar(100)  
  shippedAt        DateTime? @map("shipped\_at")  
  deliveredAt      DateTime? @map("delivered\_at")  
  createdAt        DateTime  @default(now()) @map("created\_at")  
  updatedAt        DateTime  @updatedAt @map("updated\_at")

  business         Business                 @relation(fields: \[businessId\], references: \[id\])  
  customer         User?                    @relation(fields: \[customerId\], references: \[id\])  
  items            RetailOrderItem\[\]  
  commissionLedger RetailCommissionLedger\[\]  
  reviews          Review\[\]

  @@map("retail\_orders")  
}

model RetailOrderItem {  
  id                  String  @id @default(uuid()) @db.Uuid  
  retailOrderId       String  @map("retail\_order\_id") @db.Uuid  
  retailListingId     String  @map("retail\_listing\_id") @db.Uuid  
  retailVariantId     String? @map("retail\_variant\_id") @db.Uuid  
  productNameSnapshot String  @map("product\_name\_snapshot") @db.VarChar(500)  
  skuSnapshot         String? @map("sku\_snapshot") @db.VarChar(100)  
  quantity            Int  
  unitPrice           Decimal @map("unit\_price") @db.Decimal(12, 3\)  
  totalPrice          Decimal @map("total\_price") @db.Decimal(12, 3\)  
  attributesSnapshot  Json?   @map("attributes\_snapshot")

  retailOrder   RetailOrder    @relation(fields: \[retailOrderId\], references: \[id\], onDelete: Cascade)  
  retailListing RetailListing  @relation(fields: \[retailListingId\], references: \[id\])  
  retailVariant RetailVariant? @relation(fields: \[retailVariantId\], references: \[id\])

  @@map("retail\_order\_items")  
}

model RetailCommissionLedger {  
  id               String   @id @default(uuid()) @db.Uuid  
  businessId       String   @map("business\_id") @db.Uuid  
  retailOrderId    String   @map("retail\_order\_id") @db.Uuid  
  orderTotal       Decimal  @map("order\_total") @db.Decimal(12, 3\)  
  commissionRate   Decimal  @map("commission\_rate") @db.Decimal(5, 2\)  
  commissionAmount Decimal  @map("commission\_amount") @db.Decimal(12, 3\)  
  status           String   @default("pending") @db.VarChar(30)  
  periodMonth      DateTime? @map("period\_month") @db.Date  
  createdAt        DateTime @default(now()) @map("created\_at")

  business    Business    @relation(fields: \[businessId\], references: \[id\])  
  retailOrder RetailOrder @relation(fields: \[retailOrderId\], references: \[id\])

  @@map("retail\_commission\_ledger")  
}

// \=====================================================  
// 5\. WHOLESALE ORDERS \+ OFFLINE PAYMENTS  
// \=====================================================

model WholesaleOrder {  
  id                 String    @id @default(uuid()) @db.Uuid  
  orderNumber        String    @unique @map("order\_number") @db.VarChar(30)  
  buyerBusinessId    String    @map("buyer\_business\_id") @db.Uuid  
  supplierBusinessId String    @map("supplier\_business\_id") @db.Uuid  
  status             String    @default("pending\_supplier\_confirmation") @db.VarChar(50)  
  currency           String    @default("JOD") @db.VarChar(3)  
  subtotal           Decimal   @db.Decimal(12, 3\)  
  shippingCost       Decimal   @default(0) @map("shipping\_cost") @db.Decimal(12, 3\)  
  discountAmount     Decimal   @default(0) @map("discount\_amount") @db.Decimal(12, 3\)  
  totalAmount        Decimal   @map("total\_amount") @db.Decimal(12, 3\)  
  paymentArrangement String?   @map("payment\_arrangement")  
  paymentStatus      String    @default("unpaid") @map("payment\_status") @db.VarChar(30)  
  notes              String?  
  rejectionReason    String?   @map("rejection\_reason")  
  confirmedAt        DateTime? @map("confirmed\_at")  
  dispatchedAt       DateTime? @map("dispatched\_at")  
  deliveredAt        DateTime? @map("delivered\_at")  
  completedAt        DateTime? @map("completed\_at")  
  createdById        String?   @map("created\_by") @db.Uuid  
  createdAt          DateTime  @default(now()) @map("created\_at")  
  updatedAt          DateTime  @updatedAt @map("updated\_at")

  buyerBusiness    Business                      @relation("BuyerBusiness", fields: \[buyerBusinessId\], references: \[id\])  
  supplierBusiness Business                      @relation("SupplierBusiness", fields: \[supplierBusinessId\], references: \[id\])  
  createdBy        User?                         @relation("CreatedBy", fields: \[createdById\], references: \[id\])  
  items            WholesaleOrderItem\[\]  
  statusHistory    WholesaleOrderStatusHistory\[\]  
  paymentRecords   WholesalePaymentRecord\[\]

  @@map("wholesale\_orders")  
}

model WholesaleOrderItem {  
  id                 String  @id @default(uuid()) @db.Uuid  
  wholesaleOrderId   String  @map("wholesale\_order\_id") @db.Uuid  
  wholesaleOfferId   String  @map("wholesale\_offer\_id") @db.Uuid  
  productNameSnapshot String @map("product\_name\_snapshot") @db.VarChar(500)  
  skuSnapshot        String? @map("sku\_snapshot") @db.VarChar(100)  
  quantity           Int  
  unitPrice          Decimal @map("unit\_price") @db.Decimal(12, 3\)  
  appliedTierMinQty  Int?    @map("applied\_tier\_min\_qty")  
  lineTotal          Decimal @map("line\_total") @db.Decimal(12, 3\)  
  attributesSnapshot Json?   @map("attributes\_snapshot")

  wholesaleOrder WholesaleOrder @relation(fields: \[wholesaleOrderId\], references: \[id\], onDelete: Cascade)  
  wholesaleOffer WholesaleOffer @relation(fields: \[wholesaleOfferId\], references: \[id\])

  @@map("wholesale\_order\_items")  
}

model WholesaleOrderStatusHistory {  
  id               String   @id @default(uuid()) @db.Uuid  
  wholesaleOrderId String   @map("wholesale\_order\_id") @db.Uuid  
  fromStatus       String?  @map("from\_status") @db.VarChar(50)  
  toStatus         String   @map("to\_status") @db.VarChar(50)  
  changedById      String?  @map("changed\_by") @db.Uuid  
  notes            String?  
  createdAt        DateTime @default(now()) @map("created\_at")

  wholesaleOrder WholesaleOrder @relation(fields: \[wholesaleOrderId\], references: \[id\], onDelete: Cascade)  
  changedBy      User?          @relation(fields: \[changedById\], references: \[id\])

  @@map("wholesale\_order\_status\_history")  
}

model WholesalePaymentRecord {  
  id                    String   @id @default(uuid()) @db.Uuid  
  wholesaleOrderId      String   @map("wholesale\_order\_id") @db.Uuid  
  amount                Decimal  @db.Decimal(12, 3\)  
  paymentMethod         String?  @map("payment\_method") @db.VarChar(50)  
  paymentReference      String?  @map("payment\_reference") @db.VarChar(255)  
  status                String   @db.VarChar(30)  
  recordedByBusinessId  String   @map("recorded\_by\_business\_id") @db.Uuid  
  recordedByUserId      String?  @map("recorded\_by\_user\_id") @db.Uuid  
  evidenceUrl           String?  @map("evidence\_url")  
  notes                 String?  
  recordedAt            DateTime @default(now()) @map("recorded\_at")

  wholesaleOrder     WholesaleOrder @relation(fields: \[wholesaleOrderId\], references: \[id\], onDelete: Cascade)  
  recordedByBusiness Business       @relation(fields: \[recordedByBusinessId\], references: \[id\])  
  recordedByUser     User?          @relation(fields: \[recordedByUserId\], references: \[id\])

  @@map("wholesale\_payment\_records")  
}

// \=====================================================  
// 6\. SUPPORTING TABLES  
// \=====================================================

model ShippingZone {  
  id               String  @id @default(uuid()) @db.Uuid  
  businessId       String  @map("business\_id") @db.Uuid  
  name             String  @db.VarChar(100)  
  cities           String\[\]  
  price            Decimal @db.Decimal(10, 3\)  
  estimatedDaysMin Int?    @map("estimated\_days\_min")  
  estimatedDaysMax Int?    @map("estimated\_days\_max")

  business Business @relation(fields: \[businessId\], references: \[id\], onDelete: Cascade)

  @@map("shipping\_zones")  
}

model Review {  
  id                 String   @id @default(uuid()) @db.Uuid  
  retailListingId    String?  @map("retail\_listing\_id") @db.Uuid  
  businessId         String   @map("business\_id") @db.Uuid  
  retailOrderId      String?  @map("retail\_order\_id") @db.Uuid  
  customerId         String?  @map("customer\_id") @db.Uuid  
  rating             Int  
  title              String?  @db.VarChar(255)  
  comment            String?  
  isVerifiedPurchase Boolean  @default(false) @map("is\_verified\_purchase")  
  isApproved         Boolean  @default(false) @map("is\_approved")  
  createdAt          DateTime @default(now()) @map("created\_at")

  retailListing RetailListing? @relation(fields: \[retailListingId\], references: \[id\])  
  business      Business       @relation(fields: \[businessId\], references: \[id\])  
  retailOrder   RetailOrder?   @relation(fields: \[retailOrderId\], references: \[id\])  
  customer      User?          @relation(fields: \[customerId\], references: \[id\])

  @@map("reviews")  
}

model SubscriptionPlan {  
  id           String  @id @default(uuid()) @db.Uuid  
  code         String  @unique @db.VarChar(50)  
  nameAr       String  @map("name\_ar") @db.VarChar(100)  
  nameEn       String  @map("name\_en") @db.VarChar(100)  
  priceMonthly Decimal? @map("price\_monthly") @db.Decimal(10, 3\)  
  priceYearly  Decimal? @map("price\_yearly") @db.Decimal(10, 3\)  
  features     Json?  
  isActive     Boolean @default(true) @map("is\_active")

  subscriptions BusinessSubscription\[\]

  @@map("subscription\_plans")  
}

model BusinessSubscription {  
  id         String    @id @default(uuid()) @db.Uuid  
  businessId String    @map("business\_id") @db.Uuid  
  planId     String    @map("plan\_id") @db.Uuid  
  status     String    @default("active") @db.VarChar(30)  
  startsAt   DateTime  @map("starts\_at")  
  endsAt     DateTime? @map("ends\_at")  
  createdAt  DateTime  @default(now()) @map("created\_at")

  business Business         @relation(fields: \[businessId\], references: \[id\])  
  plan     SubscriptionPlan @relation(fields: \[planId\], references: \[id\])

  @@map("business\_subscriptions")  
}

model AuditLog {  
  id              String   @id @default(uuid()) @db.Uuid  
  actorUserId     String?  @map("actor\_user\_id") @db.Uuid  
  actorBusinessId String?  @map("actor\_business\_id") @db.Uuid  
  action          String   @db.VarChar(100)  
  entityType      String?  @map("entity\_type") @db.VarChar(50)  
  entityId        String?  @map("entity\_id") @db.Uuid  
  oldValues       Json?    @map("old\_values")  
  newValues       Json?    @map("new\_values")  
  ipAddress       String?  @map("ip\_address") @db.Inet  
  userAgent       String?  @map("user\_agent")  
  createdAt       DateTime @default(now()) @map("created\_at")

  actorUser     User?     @relation(fields: \[actorUserId\], references: \[id\])  
  actorBusiness Business? @relation(fields: \[actorBusinessId\], references: \[id\])

  @@map("audit\_logs")  
}

## **8\. Key Business Rules (Must Enforce)**

* Commission is calculated **only** on retail orders and the rate is snapshotted at order creation time.  
* Wholesale orders never generate retail commission.  
* A wholesale order can contain products from **only one supplier**.  
* A retail order belongs to **only one shop**.  
* Prices, product names, SKUs and attributes must be snapshotted on every order item.  
* Inventory reservation must be concurrency-safe (use transactions \+ row locking or equivalent).  
* All status changes on wholesale orders must be recorded in `WholesaleOrderStatusHistory`.  
* Payment status is independent of fulfillment status.

## **9\. Development Sequence (Recommended Order)**

1. **Foundation** — Business identity, multi-tenancy, auth, RBAC, verification, audit logs  
2. **Product Catalogue** — ProductMaster \+ attributes \+ RetailListing \+ WholesaleOffer \+ tiers  
3. **B2B Wholesale Marketplace** — Ordering, confirmation, inventory reservation, offline payments  
4. **B2C Marketplace** — Public discovery, shop pages, cart, retail checkout, order management  
5. **Commercial Layer** — Commission engine, subscriptions, admin dashboard  
6. **Hardening** — Tenant isolation tests, concurrency tests, RTL, performance, security

## **10\. Acceptance Criteria for B2B Launch**

The wholesale marketplace is considered launch-ready only when **all** of the following are true:

* A supplier can register, upload documents and be approved  
* An approved supplier can create and publish wholesale offers with MOQ \+ price tiers  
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

