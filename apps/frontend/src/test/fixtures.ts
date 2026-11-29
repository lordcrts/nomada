import type { AcceptanceTokens, CheckoutConfig, Product, ProductVariant, Transaction } from '../types';

export const PRODUCT_ID = '6f1c2a5e-3b4d-4c8e-9a1f-2d3e4f5a6b7c';

const variant = (
  colorKey: string,
  colorName: string,
  colorHex: string,
  size: string,
  stock: number,
): ProductVariant => ({
  id: `${colorKey}-${size}`,
  productId: PRODUCT_ID,
  colorKey,
  colorName,
  colorHex,
  size,
  stock,
});

export const makeProduct = (overrides: Partial<Product> = {}): Product => {
  const variants = [
    variant('sunset', 'Atardecer', '#EE6A2E', '40', 8),
    variant('sunset', 'Atardecer', '#EE6A2E', '41', 2),
    variant('sunset', 'Atardecer', '#EE6A2E', '44', 0),
    variant('ocean', 'Océano', '#2A93D8', '41', 7),
  ];
  return {
    id: PRODUCT_ID,
    name: 'Nómada Low 01',
    description: 'Sneaker urbana unisex.',
    imageUrl: '/images/nomada/sunset-1.jpg',
    priceInCents: 28990000,
    currency: 'COP',
    stock: variants.reduce((s, v) => s + v.stock, 0),
    variants,
    ...overrides,
  };
};

export const config: CheckoutConfig = {
  pricing: { baseFeeInCents: 300000, deliveryFeeInCents: 1000000, maxUnitsPerOrder: 5 },
  payment: { apiUrl: 'https://sandbox.test/v1', publicKey: 'pub_test_123' },
};

export const acceptance: AcceptanceTokens = {
  acceptanceToken: 'acc-token',
  acceptancePermalink: 'https://sandbox.test/terms.pdf',
  personalDataAuthToken: 'pd-token',
  personalDataAuthPermalink: 'https://sandbox.test/data.pdf',
};

export const makeTransaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 'tx-1',
  reference: 'CHK-TEST-0001',
  productId: PRODUCT_ID,
  variantId: 'sunset-40',
  quantity: 1,
  productAmountInCents: 28990000,
  baseFeeInCents: 300000,
  deliveryFeeInCents: 1000000,
  totalInCents: 30290000,
  currency: 'COP',
  status: 'PENDING',
  statusMessage: null,
  cardBrand: null,
  cardLastFour: null,
  ...overrides,
});

export const CART_ITEM = {
  productId: PRODUCT_ID,
  variantId: 'sunset-40',
  colorKey: 'sunset',
  colorName: 'Atardecer',
  size: '40',
  quantity: 1,
};

export const SHIPPING = {
  fullName: 'Laura Gómez',
  phone: '3001234567',
  email: 'laura@correo.co',
  region: 'Tolima',
  city: 'Ibagué',
  address: 'Cra. 5 #37-21',
  addressExtra: 'Apto 402',
};
