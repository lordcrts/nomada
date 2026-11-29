import { okAsync } from 'neverthrow';
import { CustomerRepository } from '../domain/ports/customer.repository';
import { DeliveryRepository } from '../domain/ports/delivery.repository';
import { PaymentGateway } from '../domain/ports/payment-gateway';
import { ProductRepository } from '../domain/ports/product.repository';
import { TransactionRepository } from '../domain/ports/transaction.repository';
import {
  makeCustomer,
  makeDelivery,
  makePayment,
  makeProduct,
  makeTransaction,
  makeVariant,
} from './fixtures';

export type Mocked<T> = { [K in keyof T]: jest.Mock };

export const mockProductRepository = (): Mocked<ProductRepository> => ({
  findAll: jest.fn(() => okAsync([makeProduct()])),
  findById: jest.fn(() => okAsync(makeProduct())),
  findVariantById: jest.fn(() => okAsync(makeVariant())),
});

export const mockCustomerRepository = (): Mocked<CustomerRepository> => ({
  upsertByEmail: jest.fn(() => okAsync(makeCustomer())),
  findById: jest.fn(() => okAsync(makeCustomer())),
});

export const mockDeliveryRepository = (): Mocked<DeliveryRepository> => ({
  findById: jest.fn(() => okAsync(makeDelivery())),
  findByTransactionId: jest.fn(() => okAsync(makeDelivery())),
});

export const mockTransactionRepository = (): Mocked<TransactionRepository> => ({
  createPending: jest.fn(() => okAsync({ transaction: makeTransaction(), delivery: makeDelivery() })),
  findById: jest.fn(() => okAsync(makeTransaction())),
  attachProviderPayment: jest.fn(() => okAsync(makeTransaction({ providerTransactionId: 'prov-123' }))),
  settleApproved: jest.fn(() =>
    okAsync(makeTransaction({ status: 'APPROVED', providerTransactionId: 'prov-123' })),
  ),
  settleRejected: jest.fn((_id: string, status: string) =>
    okAsync(makeTransaction({ status: status as never, providerTransactionId: 'prov-123' })),
  ),
});

export const mockPaymentGateway = (): Mocked<PaymentGateway> => ({
  getAcceptanceTokens: jest.fn(() =>
    okAsync({
      acceptanceToken: 'acc-token',
      acceptancePermalink: 'https://example.com/terms.pdf',
      personalDataAuthToken: 'pd-token',
      personalDataAuthPermalink: 'https://example.com/data.pdf',
    }),
  ),
  createCardPayment: jest.fn(() => okAsync(makePayment({ status: 'PENDING' }))),
  getPayment: jest.fn(() => okAsync(makePayment())),
});
