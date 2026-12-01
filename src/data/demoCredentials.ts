import {
  B2BOrder,
  CommissionLedger,
  Dispute,
  Order,
  OrderItem,
  UserProfile,
} from '../types/optics.ts';

export interface SampleCredential {
  id: string;
  role: UserProfile['role'];
  titleEn: string;
  titleAr: string;
  fullName: string;
  email: string;
  passcode: string;
  uid: string;
  assignedShopId?: string;
  assignedShopNameEn?: string;
  assignedShopNameAr?: string;
  summaryEn: string;
  summaryAr: string;
  dashboardsEn: string[];
  dashboardsAr: string[];
}

export const SAMPLE_CREDENTIALS: SampleCredential[] = [
  {
    id: 'cred_admin',
    role: 'admin',
    titleEn: 'Platform Admin',
    titleAr: 'مدير المنصة',
    fullName: 'Optics Arabia Admin',
    email: 'admin@opticsarabia.jo',
    passcode: 'OA-ADMIN-2026',
    uid: 'demo_admin_opticsarabia',
    summaryEn:
      'Full platform oversight: Vendor KYC approval, variable commission rates, ledger settlement, dispute resolution, review moderation, and B2B wholesale.',
    summaryAr:
      'صلاحيات كاملة لإدارة المنصة: توثيق المحلات، تعديل نسب العمولات، تسوية السجل، حل الشكاوى، ومراجعة التقييمات.',
    dashboardsEn: ['Admin Console', 'All Shop Portals', 'B2B Wholesale', 'My Orders'],
    dashboardsAr: ['لوحة الإدارة', 'جميع بوابات المحلات', 'سوق الجملة B2B', 'طلباتي'],
  },
  {
    id: 'cred_owner',
    role: 'shop_owner',
    titleEn: 'Verified Shop Owner',
    titleAr: 'مالك محل موثق',
    fullName: 'Tariq Al-Majali (Abdoun Atelier)',
    email: 'owner.abdoun@opticsarabia.jo',
    passcode: 'OA-VENDOR-2026',
    uid: 'demo_owner_abdoun',
    assignedShopId: 'shop_abdoun_atelier',
    assignedShopNameEn: 'Abdoun Optical Atelier',
    assignedShopNameAr: 'نظارات عبدون أتيليه',
    summaryEn:
      'Full tenant console for Abdoun Optical Atelier: product catalog & normalized specs, customer orders, commission ledger, CliQ settings, and closed B2B wholesale.',
    summaryAr:
      'إدارة كاملة لنظارات عبدون أتيليه: المنتجات والمواصفات البصرية، الطلبات، سجل العمولات، إعدادات CliQ، وسوق الجملة B2B.',
    dashboardsEn: ['Shop Portal (Owner)', 'B2B Wholesale', 'CliQ & Shipping', 'Commission Ledger'],
    dashboardsAr: ['بوابة التاجر', 'سوق الجملة B2B', 'إعدادات CliQ', 'سجل العمولات'],
  },
  {
    id: 'cred_staff',
    role: 'shop_staff',
    titleEn: 'Shop Staff (Limited)',
    titleAr: 'موظف محل (صلاحيات محدودة)',
    fullName: 'Omar Al-Nasser (Mecca Vision Staff)',
    email: 'staff.mecca@opticsarabia.jo',
    passcode: 'OA-STAFF-2026',
    uid: 'demo_owner_mecca',
    assignedShopId: 'shop_mecca_vision',
    assignedShopNameEn: 'Mecca Street Vision Lab',
    assignedShopNameAr: 'مختبر رؤية شارع مكة',
    summaryEn:
      'Operational staff permissions for Mecca Street Vision Lab: overview metrics, inventory/product updates, and customer order fulfillment (financial ledger & payout settings hidden).',
    summaryAr:
      'صلاحيات تشغيلية لمختبر رؤية شارع مكة: تحديث المخزون والمنتجات ومعالجة الطلبات (مع إخفاء السجل المالي والإعدادات الحساسة).',
    dashboardsEn: ['Shop Overview', 'Inventory & Specs', 'Order Fulfillment'],
    dashboardsAr: ['نظرة عامة', 'إدارة المخزون', 'تنفيذ الطلبات'],
  },
  {
    id: 'cred_customer',
    role: 'customer',
    titleEn: 'Verified Customer',
    titleAr: 'عميل مسجل',
    fullName: 'Lina Al-Khatib',
    email: 'customer.lina@opticsarabia.jo',
    passcode: 'OA-CUST-2026',
    uid: 'demo_cust_lina',
    summaryEn:
      'End-customer journey: faceted eyewear shopping, CliQ & COD checkout, live order tracking, WhatsApp optician contact, and dispute filing.',
    summaryAr:
      'تجربة العميل: تصفح النظارات بالفلاتر البصرية، الدفع عبر CliQ أو عند الاستلام، تتبع الطلبات، ورفع الشكاوى.',
    dashboardsEn: ['Marketplace', 'Opticians Directory', 'My Orders & Disputes'],
    dashboardsAr: ['السوق البصري', 'دليل المحلات', 'طلباتي والشكاوى'],
  },
];

export const DEMO_ORDERS: Order[] = [
  {
    id: 'ord_demo_1001',
    orderNumber: 'OA-2026-4108',
    shopId: 'shop_abdoun_atelier',
    shopOwnerId: 'demo_owner_abdoun',
    customerId: 'demo_cust_lina',
    customerName: 'Lina Al-Khatib',
    customerPhone: '+962 79 412 8890',
    customerEmail: 'customer.lina@opticsarabia.jo',
    customerCity: 'Amman',
    customerAddress: 'Sweifieh, Al-Wakalat St, Bldg 14, Apt 3',
    status: 'processing',
    paymentMethod: 'cliq',
    paymentStatus: 'paid',
    subtotal: 185.0,
    shippingCost: 2.5,
    totalAmount: 187.5,
    commissionRate: 10,
    commissionAmount: 18.5,
    trackingNumber: 'ARAMEX-JO-99412',
    notes: 'OD: SPH -2.25 CYL -0.50 AX 90° ADD +1.50 | OS: SPH -2.00 CYL -0.25 AX 85° ADD +1.50 · PD 62mm',
  },
  {
    id: 'ord_demo_1002',
    orderNumber: 'OA-2026-4115',
    shopId: 'shop_mecca_vision',
    shopOwnerId: 'demo_owner_mecca',
    customerId: 'demo_cust_lina',
    customerName: 'Lina Al-Khatib',
    customerPhone: '+962 79 412 8890',
    customerEmail: 'customer.lina@opticsarabia.jo',
    customerCity: 'Amman',
    customerAddress: 'Sweifieh, Al-Wakalat St, Bldg 14, Apt 3',
    status: 'pending',
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    subtotal: 98.0,
    shippingCost: 2.0,
    totalAmount: 100.0,
    commissionRate: 8.5,
    commissionAmount: 8.33,
    notes: 'Plano (No Power · 0.00) · Blue-light filter for office monitors',
  },
  {
    id: 'ord_demo_1003',
    orderNumber: 'OA-2026-4092',
    shopId: 'shop_abdoun_atelier',
    shopOwnerId: 'demo_owner_abdoun',
    customerId: 'demo_cust_zayd',
    customerName: 'Zayd Al-Tarawneh',
    customerPhone: '+962 77 884 1120',
    customerEmail: 'zayd@example.jo',
    customerCity: 'Irbid',
    customerAddress: 'University St, Complex 9',
    status: 'delivered',
    paymentMethod: 'cliq',
    paymentStatus: 'paid',
    subtotal: 245.0,
    shippingCost: 4.5,
    totalAmount: 249.5,
    commissionRate: 10,
    commissionAmount: 24.5,
    trackingNumber: 'JO-EXP-77210',
    notes: 'OD: SPH -1.50 | OS: SPH -1.75 · PD 64mm',
  },
];

export const DEMO_ORDER_ITEMS: Record<string, OrderItem[]> = {
  ord_demo_1001: [
    {
      id: 'itm_demo_1',
      orderId: 'ord_demo_1001',
      customerId: 'demo_cust_lina',
      shopOwnerId: 'demo_owner_abdoun',
      productId: 'prod_abdoun_cateye_01',
      variantId: 'v_tf_52_tort',
      productName: 'Vistoso Tortoise Cat-Eye Acetate · Progressive AR',
      sku: 'TF-AB-5218-TRT',
      quantity: 1,
      unitPrice: 185.0,
      totalPrice: 185.0,
      attributesSnapshot: {
        eyePowerSelection: {
          mode: 'power',
          rightEye: { sphere: '-2.25', cylinder: '-0.50', axis: 90, add: '+1.50' },
          leftEye: { sphere: '-2.00', cylinder: '-0.25', axis: 85, add: '+1.50' },
          pdMm: 62,
        },
      },
    },
  ],
  ord_demo_1002: [
    {
      id: 'itm_demo_2',
      orderId: 'ord_demo_1002',
      customerId: 'demo_cust_lina',
      shopOwnerId: 'demo_owner_mecca',
      productId: 'prod_mecca_rect_05',
      variantId: 'v_mv_54_blk',
      productName: 'Obsidian Matte Acetate Rectangular · Blue-Light AR',
      sku: 'MV-OB-5417-BLK',
      quantity: 1,
      unitPrice: 98.0,
      totalPrice: 98.0,
      attributesSnapshot: {
        eyePowerSelection: {
          mode: 'plano',
        },
      },
    },
  ],
  ord_demo_1003: [
    {
      id: 'itm_demo_3',
      orderId: 'ord_demo_1003',
      customerId: 'demo_cust_zayd',
      shopOwnerId: 'demo_owner_abdoun',
      productId: 'prod_abdoun_titanium_03',
      variantId: 'v_lb_48_gld',
      productName: 'Sabae Brushed Gold Titanium Round Frame',
      sku: 'LB-TI-4820-GLD',
      quantity: 1,
      unitPrice: 245.0,
      totalPrice: 245.0,
      attributesSnapshot: {
        eyePowerSelection: {
          mode: 'power',
          rightEye: { sphere: '-1.50', cylinder: '0.00' },
          leftEye: { sphere: '-1.75', cylinder: '0.00' },
          pdMm: 64,
        },
      },
    },
  ],
};

export const DEMO_LEDGER: CommissionLedger[] = [
  {
    id: 'led_demo_1001',
    shopId: 'shop_abdoun_atelier',
    shopOwnerId: 'demo_owner_abdoun',
    customerId: 'demo_cust_lina',
    orderId: 'ord_demo_1001',
    orderNumber: 'OA-2026-4108',
    orderTotal: 187.5,
    commissionRate: 10,
    commissionAmount: 18.5,
    status: 'invoiced',
    periodMonth: '2026-12',
  },
  {
    id: 'led_demo_1002',
    shopId: 'shop_mecca_vision',
    shopOwnerId: 'demo_owner_mecca',
    customerId: 'demo_cust_lina',
    orderId: 'ord_demo_1002',
    orderNumber: 'OA-2026-4115',
    orderTotal: 100.0,
    commissionRate: 8.5,
    commissionAmount: 8.33,
    status: 'pending',
    periodMonth: '2026-12',
  },
  {
    id: 'led_demo_1003',
    shopId: 'shop_abdoun_atelier',
    shopOwnerId: 'demo_owner_abdoun',
    customerId: 'demo_cust_zayd',
    orderId: 'ord_demo_1003',
    orderNumber: 'OA-2026-4092',
    orderTotal: 249.5,
    commissionRate: 10,
    commissionAmount: 24.5,
    status: 'settled',
    periodMonth: '2026-12',
  },
];

export const DEMO_B2B_ORDERS: B2BOrder[] = [
  {
    id: 'b2b_demo_201',
    orderNumber: 'B2B-2026-7741',
    buyerShopId: 'shop_abdoun_atelier',
    buyerOwnerId: 'demo_owner_abdoun',
    wholesaleProductId: 'ws_01',
    productName: '2026 Mazzucchelli Acetate Assortment Box (24 Frames)',
    quantity: 24,
    unitPrice: 24.0,
    totalAmount: 576.0,
    status: 'confirmed',
  },
  {
    id: 'b2b_demo_202',
    orderNumber: 'B2B-2026-7759',
    buyerShopId: 'shop_mecca_vision',
    buyerOwnerId: 'demo_owner_mecca',
    wholesaleProductId: 'ws_02',
    productName: 'Uncut 1.67 Freeform Progressive AR + Blue-Cut Lens Blanks (Pair)',
    quantity: 50,
    unitPrice: 16.5,
    totalAmount: 825.0,
    status: 'dispatched',
  },
];

export const DEMO_DISPUTES: Dispute[] = [
  {
    id: 'dsp_demo_301',
    orderId: 'ord_demo_1001',
    orderNumber: 'OA-2026-4108',
    shopId: 'shop_abdoun_atelier',
    shopOwnerId: 'demo_owner_abdoun',
    customerId: 'demo_cust_lina',
    reason: 'Frame fit / prescription mismatch',
    details: 'Requesting temple tip adjustment check upon delivery in Sweifieh.',
    status: 'open',
  },
];
