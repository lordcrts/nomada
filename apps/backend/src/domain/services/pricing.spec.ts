import { IDS, makeProduct, makeVariant, pricingPolicy } from '../../test-utils/fixtures';
import { calculateAmounts, findVariant, quote, validateQuantity } from './pricing';

describe('pricing', () => {
  const variant = makeVariant({ stock: 3 });
  const product = makeProduct({ priceInCents: 5000000, stock: 3, variants: [variant] });

  describe('validateQuantity', () => {
    it.each([0, -1, 1.5, Number.NaN])('rejects non positive-integer quantity %p', (quantity) => {
      const result = validateQuantity(variant, quantity, pricingPolicy);
      expect(result._unsafeUnwrapErr().code).toBe('VALIDATION_ERROR');
    });

    it('rejects quantities above the per-order limit', () => {
      const result = validateQuantity(makeVariant({ stock: 100 }), 6, pricingPolicy);
      expect(result._unsafeUnwrapErr()).toMatchObject({
        code: 'VALIDATION_ERROR',
        details: { maxUnitsPerOrder: 5 },
      });
    });

    it('rejects quantities above available stock', () => {
      const result = validateQuantity(variant, 4, pricingPolicy);
      expect(result._unsafeUnwrapErr()).toMatchObject({
        code: 'INSUFFICIENT_STOCK',
        details: { variantId: IDS.variant, requested: 4, available: 3 },
      });
    });

    it('accepts a valid quantity', () => {
      expect(validateQuantity(variant, 3, pricingPolicy)._unsafeUnwrap()).toBe(3);
    });
  });

  describe('calculateAmounts', () => {
    it('adds the base fee and the delivery fee to the product amount', () => {
      expect(calculateAmounts(product, 2, pricingPolicy)).toEqual({
        productAmountInCents: 10000000,
        baseFeeInCents: 300000,
        deliveryFeeInCents: 1000000,
        totalInCents: 11300000,
        currency: 'COP',
      });
    });
  });

  describe('quote', () => {
    it('returns amounts for a valid quantity', () => {
      expect(quote(product, variant, 1, pricingPolicy)._unsafeUnwrap().totalInCents).toBe(6300000);
    });

    it('short-circuits on invalid quantity', () => {
      expect(quote(product, variant, 10, pricingPolicy).isErr()).toBe(true);
    });
  });

  describe('findVariant', () => {
    it('returns the variant that belongs to the product', () => {
      expect(findVariant(product, IDS.variant)._unsafeUnwrap()).toBe(variant);
    });

    it('fails with NOT_FOUND for a variant of another product', () => {
      expect(findVariant(product, 'other')._unsafeUnwrapErr()).toMatchObject({
        code: 'NOT_FOUND',
        details: { entity: 'ProductVariant', id: 'other' },
      });
    });
  });
});
