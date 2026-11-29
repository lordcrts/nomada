import { ResultAsync } from 'neverthrow';
import { DomainError } from '../errors/domain-error';
import { TransactionStatus } from '../models/transaction';

export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

export interface AcceptanceTokens {
  readonly acceptanceToken: string;
  readonly acceptancePermalink: string;
  readonly personalDataAuthToken: string;
  readonly personalDataAuthPermalink: string;
}

export interface CardPaymentRequest {
  readonly reference: string;
  readonly amountInCents: number;
  readonly currency: string;
  readonly customerEmail: string;
  /** Token generado por el proveedor en el navegador: los datos de la tarjeta nunca llegan a esta API. */
  readonly cardToken: string;
  readonly installments: number;
  readonly acceptanceToken: string;
  readonly personalDataAuthToken: string;
}

export interface PaymentResult {
  readonly providerTransactionId: string;
  readonly status: TransactionStatus;
  readonly statusMessage: string | null;
  readonly cardBrand: string | null;
  readonly cardLastFour: string | null;
}

export interface PaymentGateway {
  getAcceptanceTokens(): ResultAsync<AcceptanceTokens, DomainError>;
  createCardPayment(request: CardPaymentRequest): ResultAsync<PaymentResult, DomainError>;
  getPayment(providerTransactionId: string): ResultAsync<PaymentResult, DomainError>;
}
