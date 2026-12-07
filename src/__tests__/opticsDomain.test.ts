import { describe, expect, it } from 'vitest';
import {
  computeOrderFinancials,
  containsNormalizedQuery,
  evaluatePromoCode,
  isValidJordanPhone,
  normalizeArabicSearch,
  normalizeJordanPhone,
  canTransitionRetailStatus,
  canTransitionB2BStatus,
} from '../utils/jordanOptics.ts';
import {
  computeWholesaleTierPrice,
  validateWholesaleOrderQuantity,
} from '../services/firestoreService.ts';
import { INITIAL_WHOLESALE_PRODUCTS } from '../data/seedData.ts';

describe('Jordan Optical Financial & Validation Domain Logic', () => {
  it('computes 16% VAT inclusive breakdown and net commission accurately', () => {
    const fin = computeOrderFinancials({
      subtotal: 116,
      shippingCost: 3.5,
      discountAmount: 0,
      commissionRate: 10,
    });
    expect(fin.taxableAmount).toBe(100);
    expect(fin.taxAmount).toBe(16);
    expect(fin.totalAmount).toBe(119.5);
    expect(fin.commissionAmount).toBe(11.6);
  });

  it('evaluates OPTI10 and AMMAN5 promo codes with caps and minimum spend', () => {
    const opti = evaluatePromoCode('opti10', 300);
    expect(opti.valid).toBe(true);
    expect(opti.code).toBe('OPTI10');
    expect(opti.discountAmount).toBe(25); // capped at 25 JOD

    const ammanOk = evaluatePromoCode('AMMAN5', 50);
    expect(ammanOk.valid).toBe(true);
    expect(ammanOk.discountAmount).toBe(5);

    const ammanTooLow = evaluatePromoCode('AMMAN5', 25);
    expect(ammanTooLow.valid).toBe(false);
  });

  it('normalizes and validates Jordanian mobile and landline numbers', () => {
    expect(normalizeJordanPhone('0791234567')).toBe('+962791234567');
    expect(normalizeJordanPhone('00962781234567')).toBe('+962781234567');
    expect(isValidJordanPhone('0791234567')).toBe(true);
    expect(isValidJordanPhone('+962779876543')).toBe(true);
    expect(isValidJordanPhone('+15551234567')).toBe(false);
    expect(isValidJordanPhone('12345')).toBe(false);
  });

  it('normalizes Arabic search queries (hamza, ta marbuta, diacritics, digits)', () => {
    expect(normalizeArabicSearch('نَظّارَة أَسيتات ٢٠٢٦')).toBe('نظاره اسيتات 2026');
    expect(containsNormalizedQuery('إطارات الأسيتات الطبية', 'اسيتات')).toBe(true);
  });

  it('enforces valid retail and B2B order status state machine transitions', () => {
    expect(canTransitionRetailStatus('pending', 'confirmed')).toBe(true);
    expect(canTransitionRetailStatus('shipped', 'out_for_delivery')).toBe(true);
    expect(canTransitionRetailStatus('out_for_delivery', 'delivered')).toBe(true);
    expect(canTransitionRetailStatus('cancelled', 'out_for_delivery')).toBe(false);
    expect(canTransitionRetailStatus('cancelled', 'shipped')).toBe(false);
    expect(canTransitionRetailStatus('delivered', 'return_requested')).toBe(true);

    expect(canTransitionB2BStatus('pending_supplier_confirmation', 'confirmed')).toBe(true);
    expect(canTransitionB2BStatus('rejected', 'dispatched')).toBe(false);
  });

  it('computes B2B wholesale tier pricing and validates MOQ / step increments', () => {
    const offer = INITIAL_WHOLESALE_PRODUCTS[0];
    const invalidLow = validateWholesaleOrderQuantity(offer, offer.moq - 1);
    expect(invalidLow).toContain('MOQ');

    const validOk = validateWholesaleOrderQuantity(offer, offer.moq);
    expect(validOk).toBeNull();

    const tierPrice = computeWholesaleTierPrice(offer, offer.moq + (offer.quantityIncrement || 1) * 4);
    expect(tierPrice.unitPrice).toBeLessThanOrEqual(offer.baseWholesalePrice);
  });

  it('resolves studio product images and editorial category showcases with bilingual alt text', async () => {
    const { getProductImageSpec, getCategoryShowcaseImage } = await import('../shared/productImages.ts');
    const wayfarer = getProductImageSpec({ visualStyle: 'wayfarer' });
    expect(wayfarer.src).toContain('product_wayfarer_acetate_');
    expect(wayfarer.altEn.length).toBeGreaterThan(5);
    expect(wayfarer.altAr.length).toBeGreaterThan(5);

    const contacts = getProductImageSpec({ categorySlug: 'contact-lenses' });
    expect(contacts.src).toContain('product_contact_lenses_pack_');

    const rimless = getProductImageSpec({ visualStyle: 'rimless' });
    expect(rimless.src).toContain('product_rimless_titanium_');

    const sunglassesShowcase = getCategoryShowcaseImage('sunglasses');
    expect(sunglassesShowcase.src).toContain('/src/assets/images/');
    expect(sunglassesShowcase.titleAr.length).toBeGreaterThan(4);
  });
});
