import type {
  Customer as CustomerRow,
  Delivery as DeliveryRow,
  Product as ProductRow,
  ProductVariant as ProductVariantRow,
  Transaction as TransactionRow,
} from '../../../generated/prisma/client';
import { Customer } from '../../../domain/models/customer';
import { Delivery } from '../../../domain/models/delivery';
import { Product, ProductVariant, totalStock } from '../../../domain/models/product';
import { Transaction } from '../../../domain/models/transaction';

export type ProductWithVariantsRow = ProductRow & { variants: ProductVariantRow[] };

export const toProductVariant = (row: ProductVariantRow): ProductVariant => ({
  id: row.id,
  productId: row.productId,
  colorKey: row.colorKey,
  colorName: row.colorName,
  colorHex: row.colorHex,
  size: row.size,
  stock: row.stock,
});

export const toProduct = (row: ProductWithVariantsRow): Product => {
  const variants = row.variants.map(toProductVariant);
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    imageUrl: row.imageUrl,
    priceInCents: row.priceInCents,
    currency: row.currency,
    stock: totalStock(variants),
    variants,
  };
};

export const toCustomer = (row: CustomerRow): Customer => ({
  id: row.id,
  email: row.email,
  fullName: row.fullName,
  phoneNumber: row.phoneNumber,
});

export const toDelivery = (row: DeliveryRow): Delivery => ({
  id: row.id,
  transactionId: row.transactionId,
  customerId: row.customerId,
  productId: row.productId,
  variantId: row.variantId,
  quantity: row.quantity,
  recipientName: row.recipientName,
  addressLine1: row.addressLine1,
  addressLine2: row.addressLine2,
  city: row.city,
  region: row.region,
  postalCode: row.postalCode,
  country: row.country,
  phoneNumber: row.phoneNumber,
  status: row.status,
});

export const toTransaction = (row: TransactionRow): Transaction => ({
  id: row.id,
  reference: row.reference,
  productId: row.productId,
  variantId: row.variantId,
  customerId: row.customerId,
  quantity: row.quantity,
  productAmountInCents: row.productAmountInCents,
  baseFeeInCents: row.baseFeeInCents,
  deliveryFeeInCents: row.deliveryFeeInCents,
  totalInCents: row.totalInCents,
  currency: row.currency,
  status: row.status,
  statusMessage: row.statusMessage,
  providerTransactionId: row.providerTransactionId,
  cardBrand: row.cardBrand,
  cardLastFour: row.cardLastFour,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export const toNullable =
  <R, D>(map: (row: R) => D) =>
  (row: R | null): D | null =>
    row === null ? null : map(row);
