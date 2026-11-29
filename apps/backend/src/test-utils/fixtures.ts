import { Customer } from '../domain/models/customer';
import { Delivery } from '../domain/models/delivery';
import { Product, ProductVariant } from '../domain/models/product';
import { Transaction } from '../domain/models/transaction';
import { PaymentResult } from '../domain/ports/payment-gateway';
import { PricingPolicy } from '../domain/services/pricing';

export const IDS = {
  product: '6f1c2a5e-3b4d-4c8e-9a1f-2d3e4f5a6b7c',
  variant: '4d5e6f7a-8b9c-4d0e-9f1a-2b3c4d5e6f7a',
  customer: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
  transaction: '2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e',
  delivery: '3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f',
};

export const pricingPolicy: PricingPolicy = {
  baseFeeInCents: 300000,
  deliveryFeeInCents: 1000000,
  maxUnitsPerOrder: 5,
};

export const makeVariant = (overrides: Partial<ProductVariant> = {}): ProductVariant => ({
  id: IDS.variant,
  productId: IDS.product,
  colorKey: 'sunset',
  colorName: 'Atardecer',
  colorHex: '#EE6A2E',
  size: '41',
  stock: 10,
  ...overrides,
});

export const makeProduct = (overrides: Partial<Product> = {}): Product => ({
  id: IDS.product,
  name: 'Nómada Low 01',
  description: 'Urban sneaker',
  imageUrl: '/images/nomada/sunset-1.jpg',
  priceInCents: 10000000,
  currency: 'COP',
  stock: 10,
  variants: [makeVariant()],
  ...overrides,
});

export const makeCustomer = (overrides: Partial<Customer> = {}): Customer => ({
  id: IDS.customer,
  email: 'jane@example.com',
  fullName: 'Jane Doe',
  phoneNumber: '+573001234567',
  ...overrides,
});

export const makeTransaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: IDS.transaction,
  reference: 'CHK-TEST-0001',
  productId: IDS.product,
  variantId: IDS.variant,
  customerId: IDS.customer,
  quantity: 1,
  productAmountInCents: 10000000,
  baseFeeInCents: 300000,
  deliveryFeeInCents: 1000000,
  totalInCents: 11300000,
  currency: 'COP',
  status: 'PENDING',
  statusMessage: null,
  providerTransactionId: null,
  cardBrand: null,
  cardLastFour: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  ...overrides,
});

export const makeDelivery = (overrides: Partial<Delivery> = {}): Delivery => ({
  id: IDS.delivery,
  transactionId: IDS.transaction,
  customerId: IDS.customer,
  productId: IDS.product,
  variantId: IDS.variant,
  quantity: 1,
  recipientName: 'Jane Doe',
  addressLine1: 'Calle 10 # 43A-30',
  addressLine2: null,
  city: 'Medellín',
  region: 'Antioquia',
  postalCode: null,
  country: 'CO',
  phoneNumber: '+573001234567',
  status: 'PENDING',
  ...overrides,
});

export const makePayment = (overrides: Partial<PaymentResult> = {}): PaymentResult => ({
  providerTransactionId: 'prov-123',
  status: 'APPROVED',
  statusMessage: null,
  cardBrand: 'VISA',
  cardLastFour: '4242',
  ...overrides,
});
