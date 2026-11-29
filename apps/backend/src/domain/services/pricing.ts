import { Result, err, ok } from 'neverthrow';
import { DomainError, DomainErrors } from '../errors/domain-error';
import { Product, ProductVariant } from '../models/product';
import { CheckoutAmounts } from '../models/transaction';

export interface PricingPolicy {
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
  readonly maxUnitsPerOrder: number;
}

/** Valida las unidades solicitadas contra el límite por pedido y el stock de la variante. */
export const validateQuantity = (
  variant: ProductVariant,
  quantity: number,
  policy: PricingPolicy,
): Result<number, DomainError> => {
  if (!Number.isInteger(quantity) || quantity < 1) {
    return err(DomainErrors.validation('Quantity must be a positive integer', { quantity }));
  }
  if (quantity > policy.maxUnitsPerOrder) {
    return err(
      DomainErrors.validation(`You can buy up to ${policy.maxUnitsPerOrder} unit(s) per order`, {
        quantity,
        maxUnitsPerOrder: policy.maxUnitsPerOrder,
      }),
    );
  }
  if (quantity > variant.stock) {
    return err(DomainErrors.insufficientStock(variant.id, quantity, variant.stock));
  }
  return ok(quantity);
};

/** Regla de precio pura: valor del producto + tarifa base (siempre) + tarifa de envío. */
export const calculateAmounts = (
  product: Product,
  quantity: number,
  policy: PricingPolicy,
): CheckoutAmounts => {
  const productAmountInCents = product.priceInCents * quantity;
  return {
    productAmountInCents,
    baseFeeInCents: policy.baseFeeInCents,
    deliveryFeeInCents: policy.deliveryFeeInCents,
    totalInCents: productAmountInCents + policy.baseFeeInCents + policy.deliveryFeeInCents,
    currency: product.currency,
  };
};

export const quote = (
  product: Product,
  variant: ProductVariant,
  quantity: number,
  policy: PricingPolicy,
): Result<CheckoutAmounts, DomainError> =>
  validateQuantity(variant, quantity, policy).map((q) => calculateAmounts(product, q, policy));

/** Busca una variante que pertenezca al producto (una variante de otro producto es NOT_FOUND). */
export const findVariant = (product: Product, variantId: string): Result<ProductVariant, DomainError> => {
  const variant = product.variants.find((v) => v.id === variantId);
  return variant ? ok(variant) : err(DomainErrors.notFound('ProductVariant', variantId));
};
