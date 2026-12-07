import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { pathToFileURL } from 'url';
import { INITIAL_PRODUCTS, INITIAL_SHOPS } from './src/data/seedData.ts';
import type { Product, Shop, StructuredAddress } from './src/types/optics.ts';
import {
  computeOrderFinancials,
  evaluatePromoCode,
  formatStructuredAddress,
  isBusinessApproved,
  isValidJordanPhone,
  normalizeJordanPhone,
  roundJOD,
} from './src/utils/jordanOptics.ts';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId: string;
}

const FIREBASE_CONFIG: FirebaseAppletConfig = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8')
);

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();

function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip =
      (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() ||
      req.socket.remoteAddress ||
      'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (bucket.count >= maxRequests) {
      const retrySec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      return res.status(429).json({
        error: 'Rate limit exceeded. Please retry shortly.',
        code: 'RATE_LIMITED',
      });
    }
    bucket.count += 1;
    return next();
  };
}

function decodeFirestoreValue(val: Record<string, unknown> | undefined): unknown {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return String(val.stringValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    const arr = val.arrayValue as { values?: Record<string, unknown>[] };
    return (arr.values || []).map((v) => decodeFirestoreValue(v));
  }
  if ('mapValue' in val) {
    const mp = val.mapValue as { fields?: Record<string, Record<string, unknown>> };
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(mp.fields || {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

async function fetchPublicFirestoreDoc<T>(collectionName: string, docId: string): Promise<T | null> {
  if (!SAFE_ID_RE.test(collectionName) || !SAFE_ID_RE.test(docId)) {
    return null;
  }
  const url = new URL(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      FIREBASE_CONFIG.projectId
    )}/databases/${encodeURIComponent(
      FIREBASE_CONFIG.firestoreDatabaseId
    )}/documents/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`
  );
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(url, { method: 'GET', signal: controller.signal });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const json = (await resp.json()) as { fields?: Record<string, Record<string, unknown>> };
    if (!json.fields) return null;
    const decoded: Record<string, unknown> = { id: docId };
    for (const [k, v] of Object.entries(json.fields)) {
      decoded[k] = decodeFirestoreValue(v);
    }
    return decoded as T;
  } catch {
    return null;
  }
}

async function resolveShopAuthoritative(shopId: string): Promise<Shop | null> {
  if (!SAFE_ID_RE.test(shopId)) return null;
  const live = await fetchPublicFirestoreDoc<Shop>('shops', shopId);
  if (live) return live;
  return INITIAL_SHOPS.find((s) => s.id === shopId) || null;
}

async function resolveProductAuthoritative(productId: string): Promise<Product | null> {
  if (!SAFE_ID_RE.test(productId)) return null;
  const live = await fetchPublicFirestoreDoc<Product>('products', productId);
  if (live) return live;
  return INITIAL_PRODUCTS.find((p) => p.id === productId) || null;
}

interface PreviewLineInput {
  productId: string;
  variantId?: string;
  quantity: number;
}

interface GuestOrderRecord {
  orderId: string;
  orderNumber: string;
  lookupCode: string;
  idempotencyKey: string;
  shopId: string;
  shopNameEn: string;
  shopNameAr: string;
  customerName: string;
  customerPhone: string;
  customerCity: string;
  customerAddress: string;
  paymentMethod: 'cliq' | 'cod' | 'card';
  status: 'pending';
  currency: 'JOD';
  subtotal: number;
  discountAmount: number;
  promoCode?: string;
  taxableAmount: number;
  taxAmount: number;
  shippingCost: number;
  totalAmount: number;
  commissionRate: number;
  commissionAmount: number;
  items: {
    productId: string;
    variantId?: string;
    sku: string;
    nameEn: string;
    nameAr: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }[];
  invoiceNumber: string;
  createdAt: string;
}

const guestOrdersStore = new Map<string, GuestOrderRecord>();
const guestIdempotencyIndex = new Map<string, GuestOrderRecord>();

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildJoFotaraXml(payload: {
  invoiceNumber: string;
  issuedAt: string;
  sellerLegalName: string;
  sellerTaxNumber: string;
  buyerName: string;
  taxableAmount: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
}): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2">
  <cbc:ID>${escapeXml(payload.invoiceNumber)}</cbc:ID>
  <cbc:IssueDate>${escapeXml(payload.issuedAt.slice(0, 10))}</cbc:IssueDate>
  <cbc:InvoiceTypeCode name="011">388</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>${escapeXml(payload.currency)}</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyTaxScheme><cbc:CompanyID>${escapeXml(payload.sellerTaxNumber)}</cbc:CompanyID></cac:PartyTaxScheme>
      <cac:PartyLegalEntity><cbc:RegistrationName>${escapeXml(payload.sellerLegalName)}</cbc:RegistrationName></cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party><cac:PartyLegalEntity><cbc:RegistrationName>${escapeXml(payload.buyerName)}</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party>
  </cac:AccountingCustomerParty>
  <cac:TaxTotal><cbc:TaxAmount currencyID="${escapeXml(payload.currency)}">${payload.taxAmount.toFixed(3)}</cbc:TaxAmount></cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:TaxExclusiveAmount currencyID="${escapeXml(payload.currency)}">${payload.taxableAmount.toFixed(3)}</cbc:TaxExclusiveAmount>
    <cbc:PayableAmount currencyID="${escapeXml(payload.currency)}">${payload.totalAmount.toFixed(3)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
</Invoice>`;
}

export function createServerApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  // Request ID, structured logs, and security headers
  app.use((req: Request, res: Response, next: NextFunction) => {
    const requestId =
      (req.headers['x-request-id'] as string | undefined)?.slice(0, 64) ||
      crypto.randomUUID();
    res.setHeader('X-Request-Id', requestId);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-XSS-Protection', '0');

    // Verify Origin on mutating /api requests
    if (
      req.path.startsWith('/api/') &&
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)
    ) {
      const origin = req.headers.origin;
      const host = req.headers['x-forwarded-host'] || req.headers.host;
      if (origin && host) {
        try {
          const originHost = new URL(origin).host;
          const allowedExtra = (process.env.ALLOWED_ORIGINS || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          const hostMatch = originHost === host || allowedExtra.includes(origin);
          if (!hostMatch) {
            return res.status(403).json({
              error: 'Cross-origin mutation blocked.',
              requestId,
            });
          }
        } catch {
          return res.status(403).json({ error: 'Invalid Origin header.', requestId });
        }
      }
    }

    const startMs = Date.now();
    res.on('finish', () => {
      if (req.path.startsWith('/api/')) {
        console.log(
          JSON.stringify({
            level: 'info',
            requestId,
            method: req.method,
            path: req.path,
            status: res.statusCode,
            durationMs: Date.now() - startMs,
          })
        );
      }
    });
    next();
  });

  const apiLimiter = createRateLimiter(120, 60_000);
  const checkoutLimiter = createRateLimiter(25, 60_000);
  app.use('/api/', apiLimiter);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'optijordan-platform-api',
      timestamp: new Date().toISOString(),
      jofotaraConfigured: Boolean(
        process.env.JOFOTARA_CLIENT_ID && process.env.JOFOTARA_SECRET_KEY
      ),
    });
  });

  app.post('/api/orders/preview', checkoutLimiter, async (req: Request, res: Response) => {
    try {
      const { shopId, city, promoCode, items } = req.body as {
        shopId?: string;
        city?: string;
        promoCode?: string;
        items?: PreviewLineInput[];
      };

      if (!shopId || !SAFE_ID_RE.test(shopId) || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Valid shopId and non-empty items are required.' });
      }
      if (items.length > 50) {
        return res.status(400).json({ error: 'Too many line items in one order.' });
      }

      const shop = await resolveShopAuthoritative(shopId);
      if (!shop || !isBusinessApproved(shop)) {
        return res.status(400).json({ error: 'Selected optical shop is not active/verified.' });
      }

      const resolvedLines: GuestOrderRecord['items'] = [];
      for (const line of items) {
        if (!line?.productId || !SAFE_ID_RE.test(line.productId)) {
          return res.status(400).json({ error: 'Invalid productId in cart.' });
        }
        const qty = Number(line.quantity);
        if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
          return res.status(400).json({ error: 'Item quantity must be an integer between 1 and 50.' });
        }
        const product = await resolveProductAuthoritative(line.productId);
        if (!product || product.shopId !== shop.id || product.deletedAt || !product.isActive) {
          return res.status(400).json({ error: `Product ${line.productId} is unavailable in this shop.` });
        }

        let unitPrice = product.basePrice;
        let availableStock = product.stockQuantity;
        if (line.variantId && Array.isArray(product.variants)) {
          const v = product.variants.find((x) => x.id === line.variantId);
          if (!v) {
            return res.status(400).json({ error: `Selected variant ${line.variantId} does not exist.` });
          }
          unitPrice = v.price;
          availableStock = v.stockQuantity;
        }
        if (availableStock < qty) {
          return res.status(409).json({
            error: `Insufficient stock for ${product.nameEn} (${availableStock} available).`,
          });
        }

        resolvedLines.push({
          productId: product.id,
          variantId: line.variantId,
          sku: product.sku,
          nameEn: product.nameEn,
          nameAr: product.nameAr,
          quantity: qty,
          unitPrice: roundJOD(unitPrice),
          totalPrice: roundJOD(unitPrice * qty),
        });
      }

      const subtotal = roundJOD(resolvedLines.reduce((sum, l) => sum + l.totalPrice, 0));
      const matchedZone = shop.shippingZones?.find((z) => z.cities.includes(city || shop.city));
      const shippingCost = matchedZone ? roundJOD(matchedZone.price) : 3.5;
      const shippingMethod = matchedZone ? matchedZone.name : `${city || shop.city} Standard Courier`;
      const promo = promoCode ? evaluatePromoCode(String(promoCode), subtotal) : null;
      const financials = computeOrderFinancials({
        subtotal,
        shippingCost,
        discountAmount: promo?.valid ? promo.discountAmount : 0,
        commissionRate: shop.commissionRate ?? 10,
      });

      return res.json({
        shopId: shop.id,
        shippingMethod,
        promoApplied: promo?.valid ? promo.code : null,
        items: resolvedLines,
        financials,
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to compute order preview.',
      });
    }
  });

  app.post('/api/orders/guest-checkout', checkoutLimiter, async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        shopId?: string;
        customerName?: string;
        customerPhone?: string;
        customerCity?: string;
        structuredAddress?: StructuredAddress;
        paymentMethod?: 'cliq' | 'cod' | 'card';
        promoCode?: string;
        prescriptionConsent?: boolean;
        hasRxItem?: boolean;
        idempotencyKey?: string;
        items?: PreviewLineInput[];
      };

      const idem = typeof body.idempotencyKey === 'string' ? body.idempotencyKey.trim() : '';
      if (!idem || !SAFE_ID_RE.test(idem)) {
        return res.status(400).json({ error: 'Valid idempotencyKey is required.' });
      }
      const existing = guestIdempotencyIndex.get(idem);
      if (existing) {
        return res.status(200).json({
          deduplicated: true,
          order: existing,
        });
      }

      const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
      const rawPhone = typeof body.customerPhone === 'string' ? body.customerPhone : '';
      if (!customerName || customerName.length > 120 || !isValidJordanPhone(rawPhone)) {
        return res.status(400).json({
          error: 'Valid full name and Jordan phone (+9627xxxxxxxx) are required.',
        });
      }
      const normalizedPhone = normalizeJordanPhone(rawPhone);
      const addr = body.structuredAddress;
      if (!addr || !addr.area?.trim() || !addr.street?.trim()) {
        return res.status(400).json({
          error: 'Structured Jordanian address (Area and Street) is required.',
        });
      }
      if (body.hasRxItem && !body.prescriptionConsent) {
        return res.status(400).json({
          error: 'Jordan PDPL prescription consent is required for powered lenses.',
        });
      }

      if (!body.shopId || !SAFE_ID_RE.test(body.shopId) || !Array.isArray(body.items) || body.items.length === 0) {
        return res.status(400).json({ error: 'Valid shopId and cart items are required.' });
      }

      const shop = await resolveShopAuthoritative(body.shopId);
      if (!shop || !isBusinessApproved(shop)) {
        return res.status(400).json({ error: 'Selected optical shop is not approved for retail sales.' });
      }

      const resolvedLines: GuestOrderRecord['items'] = [];
      for (const line of body.items) {
        if (!line?.productId || !SAFE_ID_RE.test(line.productId)) {
          return res.status(400).json({ error: 'Invalid productId.' });
        }
        const qty = Number(line.quantity);
        if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
          return res.status(400).json({ error: 'Quantity must be between 1 and 50.' });
        }
        const product = await resolveProductAuthoritative(line.productId);
        if (!product || product.shopId !== shop.id || product.deletedAt || !product.isActive) {
          return res.status(400).json({ error: `Product ${line.productId} is unavailable.` });
        }
        const unitPrice =
          line.variantId && Array.isArray(product.variants)
            ? product.variants.find((v) => v.id === line.variantId)?.price ?? product.basePrice
            : product.basePrice;
        resolvedLines.push({
          productId: product.id,
          variantId: line.variantId,
          sku: product.sku,
          nameEn: product.nameEn,
          nameAr: product.nameAr,
          quantity: qty,
          unitPrice: roundJOD(unitPrice),
          totalPrice: roundJOD(unitPrice * qty),
        });
      }

      const subtotal = roundJOD(resolvedLines.reduce((sum, l) => sum + l.totalPrice, 0));
      const city = body.customerCity?.trim() || addr.city || 'Amman';
      const matchedZone = shop.shippingZones?.find((z) => z.cities.includes(city));
      const shippingCost = matchedZone ? roundJOD(matchedZone.price) : 3.5;
      const promo = body.promoCode ? evaluatePromoCode(body.promoCode, subtotal) : null;
      const financials = computeOrderFinancials({
        subtotal,
        shippingCost,
        discountAmount: promo?.valid ? promo.discountAmount : 0,
        commissionRate: shop.commissionRate ?? 10,
      });

      const orderId = `guest_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
      const orderNumber = `OA-G-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const invoiceNumber = `INV-JO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const lookupCode = crypto.randomBytes(4).toString('hex').toUpperCase();
      const paymentMethod: GuestOrderRecord['paymentMethod'] =
        body.paymentMethod === 'cliq' || body.paymentMethod === 'card' ? body.paymentMethod : 'cod';

      const record: GuestOrderRecord = {
        orderId,
        orderNumber,
        lookupCode,
        idempotencyKey: idem,
        shopId: shop.id,
        shopNameEn: shop.nameEn,
        shopNameAr: shop.nameAr,
        customerName,
        customerPhone: normalizedPhone,
        customerCity: city,
        customerAddress: formatStructuredAddress({ ...addr, city }),
        paymentMethod,
        status: 'pending',
        currency: 'JOD',
        subtotal: financials.subtotal,
        discountAmount: financials.discountAmount,
        promoCode: promo?.valid ? promo.code : undefined,
        taxableAmount: financials.taxableAmount,
        taxAmount: financials.taxAmount,
        shippingCost: financials.shippingCost,
        totalAmount: financials.totalAmount,
        commissionRate: financials.commissionRate,
        commissionAmount: financials.commissionAmount,
        items: resolvedLines,
        invoiceNumber,
        createdAt: new Date().toISOString(),
      };

      guestOrdersStore.set(orderNumber, record);
      guestIdempotencyIndex.set(idem, record);

      return res.status(201).json({
        deduplicated: false,
        order: record,
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to process guest checkout.',
      });
    }
  });

  app.get('/api/orders/guest-lookup', (req: Request, res: Response) => {
    const orderNumber = String(req.query.orderNumber || '').trim();
    const phone = normalizeJordanPhone(String(req.query.phone || ''));
    const record = guestOrdersStore.get(orderNumber);
    if (!record || record.customerPhone !== phone) {
      return res.status(404).json({ error: 'Guest order not found for the provided number and phone.' });
    }
    return res.json({ order: record });
  });

  app.post('/api/invoices/jofotara-submit', checkoutLimiter, async (req: Request, res: Response) => {
    const body = req.body as {
      invoiceNumber?: string;
      issuedAt?: string;
      sellerLegalName?: string;
      sellerTaxNumber?: string;
      buyerName?: string;
      taxableAmount?: number;
      taxAmount?: number;
      totalAmount?: number;
      currency?: string;
    };

    if (!body.invoiceNumber || !body.sellerLegalName || typeof body.totalAmount !== 'number') {
      return res.status(400).json({ error: 'Missing required invoice fields for JoFotara UBL export.' });
    }

    const xml = buildJoFotaraXml({
      invoiceNumber: String(body.invoiceNumber).slice(0, 64),
      issuedAt: String(body.issuedAt || new Date().toISOString()),
      sellerLegalName: String(body.sellerLegalName).slice(0, 200),
      sellerTaxNumber: String(body.sellerTaxNumber || 'PENDING-ISTD-TIN').slice(0, 64),
      buyerName: String(body.buyerName || 'Walk-in Customer').slice(0, 150),
      taxableAmount: roundJOD(Number(body.taxableAmount ?? 0)),
      taxAmount: roundJOD(Number(body.taxAmount ?? 0)),
      totalAmount: roundJOD(Number(body.totalAmount)),
      currency: 'JOD',
    });

    const clientId = process.env.JOFOTARA_CLIENT_ID?.trim();
    const secretKey = process.env.JOFOTARA_SECRET_KEY?.trim();
    const apiUrlRaw = process.env.JOFOTARA_API_URL?.trim() || 'https://backend.jofotara.gov.jo/core/invoices/';

    if (!clientId || !secretKey) {
      return res.status(202).json({
        jofotaraStatus: 'pending_submission',
        message: 'UBL 2.1 XML validated. Add JOFOTARA_CLIENT_ID and JOFOTARA_SECRET_KEY to transmit to ISTD.',
        ublByteLength: Buffer.byteLength(xml, 'utf8'),
        ublXmlPreview: xml,
      });
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(apiUrlRaw);
      if (parsedUrl.protocol !== 'https:' || parsedUrl.hostname !== 'backend.jofotara.gov.jo') {
        return res.status(400).json({ error: 'JOFOTARA_API_URL must target https://backend.jofotara.gov.jo.' });
      }
    } catch {
      return res.status(400).json({ error: 'Invalid JOFOTARA_API_URL configuration.' });
    }

    try {
      const upstream = await fetch(parsedUrl, {
        method: 'POST',
        headers: {
          'Client-Id': clientId,
          'Secret-Key': secretKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ invoice: Buffer.from(xml, 'utf8').toString('base64') }),
      });
      if (!upstream.ok) {
        return res.status(502).json({
          jofotaraStatus: 'pending_submission',
          error: `JoFotara ISTD returned HTTP ${upstream.status}`,
          ublXmlPreview: xml,
        });
      }
      return res.json({ jofotaraStatus: 'submitted', ublXmlPreview: xml });
    } catch (err) {
      return res.status(502).json({
        jofotaraStatus: 'pending_submission',
        error: err instanceof Error ? err.message : 'Unable to reach JoFotara ISTD.',
        ublXmlPreview: xml,
      });
    }
  });

  return app;
}

const DISABLED_HMR_CLIENT_JS = `
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const parsed = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (parsed.search ? '&' + parsed.search.slice(1) : '') + (parsed.hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`;

async function start() {
  const app = createServerApp();
  const PORT = Number(process.env.PORT) || 3000;
  const httpServer = http.createServer(app);
  const disableHmr = process.env.DISABLE_HMR === 'true';

  if (process.env.NODE_ENV !== 'production') {
    if (disableHmr) {
      app.get('/@vite/client', (_req: Request, res: Response) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(DISABLED_HMR_CLIENT_JS);
      });
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        ws: disableHmr ? false : { server: httpServer },
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`OptiJordan full-stack server listening on http://0.0.0.0:${PORT}`);
  });
}

const isEntrypoint =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href &&
  !process.env.VITEST;

if (isEntrypoint) {
  start().catch((err) => {
    console.error('Fatal server startup error:', err);
    process.exit(1);
  });
}
