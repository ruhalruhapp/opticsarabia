import type { AddressInfo } from 'net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServerApp } from '../../server.ts';
import { INITIAL_PRODUCTS } from '../data/seedData.ts';

let baseUrl = '';
let closeServer: (() => Promise<void>) | null = null;

beforeAll(async () => {
  const app = createServerApp();
  await new Promise<void>((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      closeServer = () =>
        new Promise<void>((res) => {
          server.close(() => res());
        });
      resolve();
    });
  });
});

afterAll(async () => {
  if (closeServer) {
    await closeServer();
  }
});

describe('OptiJordan Full-Stack Express API Endpoints', () => {
  const sampleProduct = INITIAL_PRODUCTS[0];

  it('returns ok on /api/health', async () => {
    const resp = await fetch(`${baseUrl}/api/health`);
    expect(resp.status).toBe(200);
    const body = (await resp.json()) as { status: string; service: string };
    expect(body.status).toBe('ok');
    expect(body.service).toBe('optijordan-platform-api');
  });

  it('computes authoritative order preview with promo code and Jordan VAT', async () => {
    const resp = await fetch(`${baseUrl}/api/orders/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        shopId: sampleProduct.shopId,
        city: 'Amman',
        promoCode: 'OPTI10',
        items: [{ productId: sampleProduct.id, quantity: 1 }],
      }),
    });
    expect(resp.status).toBe(200);
    const data = (await resp.json()) as {
      promoApplied: string;
      financials: { subtotal: number; discountAmount: number; totalAmount: number; taxAmount: number };
    };
    expect(data.promoApplied).toBe('OPTI10');
    expect(data.financials.subtotal).toBe(sampleProduct.basePrice);
    expect(data.financials.discountAmount).toBeGreaterThan(0);
    expect(data.financials.taxAmount).toBeGreaterThan(0);
    expect(data.financials.totalAmount).toBeGreaterThan(0);
  });

  it('rejects guest checkout with invalid Jordan phone and deduplicates matching idempotency keys', async () => {
    const badResp = await fetch(`${baseUrl}/api/orders/guest-checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        shopId: sampleProduct.shopId,
        customerName: 'Rami Test',
        customerPhone: '12345',
        customerCity: 'Amman',
        structuredAddress: { city: 'Amman', area: 'Abdoun', street: 'Prince Hashem St', building: '10' },
        paymentMethod: 'cod',
        idempotencyKey: 'gst_bad_phone_01',
        items: [{ productId: sampleProduct.id, quantity: 1 }],
      }),
    });
    expect(badResp.status).toBe(400);

    const idemKey = `gst_test_${Date.now()}`;
    const validPayload = {
      shopId: sampleProduct.shopId,
      customerName: 'Rami Haddad',
      customerPhone: '0791234567',
      customerCity: 'Amman',
      structuredAddress: { city: 'Amman', area: 'Abdoun', street: 'Prince Hashem St', building: '10' },
      paymentMethod: 'cliq',
      promoCode: 'OPTI10',
      idempotencyKey: idemKey,
      items: [{ productId: sampleProduct.id, quantity: 1 }],
    };

    const first = await fetch(`${baseUrl}/api/orders/guest-checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validPayload),
    });
    expect(first.status).toBe(201);
    const firstJson = (await first.json()) as {
      deduplicated: boolean;
      order: { orderNumber: string; customerPhone: string; invoiceNumber: string };
    };
    expect(firstJson.deduplicated).toBe(false);
    expect(firstJson.order.customerPhone).toBe('+962791234567');

    // Replay same idempotencyKey -> deduplicated 200 with exact same orderNumber
    const second = await fetch(`${baseUrl}/api/orders/guest-checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validPayload),
    });
    expect(second.status).toBe(200);
    const secondJson = (await second.json()) as {
      deduplicated: boolean;
      order: { orderNumber: string };
    };
    expect(secondJson.deduplicated).toBe(true);
    expect(secondJson.order.orderNumber).toBe(firstJson.order.orderNumber);

    // Lookup guest order by orderNumber + normalized or local phone
    const lookup = await fetch(
      `${baseUrl}/api/orders/guest-lookup?orderNumber=${encodeURIComponent(firstJson.order.orderNumber)}&phone=${encodeURIComponent('0791234567')}`
    );
    expect(lookup.status).toBe(200);
    const lookupJson = (await lookup.json()) as { order: { orderNumber: string } };
    expect(lookupJson.order.orderNumber).toBe(firstJson.order.orderNumber);
  });

  it('validates and builds UBL 2.1 XML on /api/invoices/jofotara-submit', async () => {
    const resp = await fetch(`${baseUrl}/api/invoices/jofotara-submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        invoiceNumber: 'INV-JO-2026-9001',
        issuedAt: '2026-12-05T10:00:00Z',
        sellerLegalName: 'Abdoun Optical Atelier LLC',
        sellerTaxNumber: 'ISTD-10294810',
        buyerName: 'Rami Haddad',
        taxableAmount: 100,
        taxAmount: 16,
        totalAmount: 116,
        currency: 'JOD',
      }),
    });
    expect([200, 202]).toContain(resp.status);
    const data = (await resp.json()) as { jofotaraStatus: string; ublXmlPreview?: string };
    expect(['pending_submission', 'submitted']).toContain(data.jofotaraStatus);
    expect(data.ublXmlPreview).toContain('INV-JO-2026-9001');
    expect(data.ublXmlPreview).toContain('<cbc:TaxAmount currencyID="JOD">16.000</cbc:TaxAmount>');
  });
});
