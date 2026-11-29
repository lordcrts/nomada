import { ResultAsync } from 'neverthrow';
import { DomainError } from '../errors/domain-error';
import { Delivery, DeliveryAddress } from '../models/delivery';
import { CheckoutAmounts, RejectedTransactionStatus, Transaction } from '../models/transaction';

export const TRANSACTION_REPOSITORY = Symbol('TRANSACTION_REPOSITORY');

export interface NewPendingTransaction {
  readonly reference: string;
  readonly productId: string;
  readonly variantId: string;
  readonly customerId: string;
  readonly quantity: number;
  readonly amounts: CheckoutAmounts;
  readonly delivery: DeliveryAddress;
}

export interface ProviderPaymentInfo {
  readonly providerTransactionId: string;
  readonly statusMessage: string | null;
  readonly cardBrand: string | null;
  readonly cardLastFour: string | null;
}

export interface TransactionRepository {
  /** Persiste una transacción PENDING junto con su entrega PENDING (de forma atómica). */
  createPending(
    data: NewPendingTransaction,
  ): ResultAsync<{ transaction: Transaction; delivery: Delivery }, DomainError>;

  findById(id: string): ResultAsync<Transaction | null, DomainError>;

  /**
   * Vincula la transacción del proveedor a una transacción PENDING que aún no tiene una.
   * Falla con INVALID_STATE si ya estaba vinculada (evita cobros dobles).
   */
  attachProviderPayment(id: string, info: ProviderPaymentInfo): ResultAsync<Transaction, DomainError>;

  /**
   * De forma atómica: PENDING -> APPROVED, descuenta el stock de la variante y asigna la entrega.
   * Falla con INSUFFICIENT_STOCK (no se persiste nada) o INVALID_STATE si no está en PENDING.
   */
  settleApproved(id: string, info: ProviderPaymentInfo): ResultAsync<Transaction, DomainError>;

  /** De forma atómica: PENDING -> DECLINED | VOIDED | ERROR y cancela la entrega. */
  settleRejected(
    id: string,
    status: RejectedTransactionStatus,
    info: Partial<ProviderPaymentInfo>,
  ): ResultAsync<Transaction, DomainError>;
}
