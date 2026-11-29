import { Result, ResultAsync, err, ok, okAsync } from 'neverthrow';
import { DomainError, DomainErrors } from '../../../domain/errors/domain-error';
import { Customer } from '../../../domain/models/customer';
import { ProductVariant } from '../../../domain/models/product';
import { Transaction, TransactionStatus, isFinalStatus } from '../../../domain/models/transaction';
import { CustomerRepository } from '../../../domain/ports/customer.repository';
import { PaymentGateway, PaymentResult } from '../../../domain/ports/payment-gateway';
import { ProductRepository } from '../../../domain/ports/product.repository';
import { TransactionRepository } from '../../../domain/ports/transaction.repository';
import { TransactionSettlementService, toProviderInfo } from '../../services/transaction-settlement.service';
import { requireFound } from '../../shared/require-found';

export interface PayTransactionInput {
  readonly transactionId: string;
  readonly cardToken: string;
  readonly installments: number;
  readonly acceptanceToken: string;
  readonly personalDataAuthToken: string;
}

export interface PollingPolicy {
  readonly attempts: number;
  readonly intervalMs: number;
  readonly sleep: (ms: number) => Promise<void>;
}

export const defaultSleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const ensurePayable = (tx: Transaction): Result<Transaction, DomainError> => {
  if (tx.status !== TransactionStatus.PENDING) {
    return err(DomainErrors.invalidState(`Transaction is already ${tx.status}`, { status: tx.status }));
  }
  if (tx.providerTransactionId !== null) {
    return err(DomainErrors.invalidState('A payment is already in progress for this transaction'));
  }
  return ok(tx);
};

/**
 * Pasos 5.2 y 5.3: cobra la tarjeta a través del proveedor de pagos, espera un estado
 * final y liquida la transacción (estado, asignación de la entrega y stock).
 */
export class PayTransactionUseCase {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly products: ProductRepository,
    private readonly customers: CustomerRepository,
    private readonly gateway: PaymentGateway,
    private readonly settlement: TransactionSettlementService,
    private readonly polling: PollingPolicy,
  ) {}

  execute(input: PayTransactionInput): ResultAsync<Transaction, DomainError> {
    const { transactionId } = input;

    return this.transactions
      .findById(transactionId)
      .andThen(requireFound<Transaction>('Transaction', transactionId))
      .andThen(ensurePayable)
      .andThen((tx) => this.ensureStockStillAvailable(tx).map(() => tx))
      .andThen((tx) => this.loadCustomer(tx).map((customer) => ({ tx, customer })))
      .andThen(({ tx, customer }) =>
        this.gateway.createCardPayment({
          reference: tx.reference,
          amountInCents: tx.totalInCents,
          currency: tx.currency,
          customerEmail: customer.email,
          cardToken: input.cardToken,
          installments: input.installments,
          acceptanceToken: input.acceptanceToken,
          personalDataAuthToken: input.personalDataAuthToken,
        }),
      )
      .andThen((payment) =>
        this.transactions.attachProviderPayment(transactionId, toProviderInfo(payment)).map(() => payment),
      )
      .andThen((payment) => this.waitForFinalStatus(payment))
      .andThen((payment) => this.settlement.settle(transactionId, payment));
  }

  private ensureStockStillAvailable(tx: Transaction): ResultAsync<ProductVariant, DomainError> {
    return this.products
      .findVariantById(tx.variantId)
      .andThen(requireFound<ProductVariant>('ProductVariant', tx.variantId))
      .andThen((variant) =>
        variant.stock >= tx.quantity
          ? ok(variant)
          : err(DomainErrors.insufficientStock(variant.id, tx.quantity, variant.stock)),
      );
  }

  private loadCustomer(tx: Transaction): ResultAsync<Customer, DomainError> {
    return this.customers.findById(tx.customerId).andThen(requireFound<Customer>('Customer', tx.customerId));
  }

  /** Consulta periódicamente al proveedor; si una consulta falla, conserva el último resultado conocido (pendiente). */
  private waitForFinalStatus(payment: PaymentResult, attempt = 1): ResultAsync<PaymentResult, DomainError> {
    if (isFinalStatus(payment.status) || attempt > this.polling.attempts) {
      return okAsync(payment);
    }
    return ResultAsync.fromSafePromise(this.polling.sleep(this.polling.intervalMs))
      .andThen(() => this.gateway.getPayment(payment.providerTransactionId))
      .andThen((next) => this.waitForFinalStatus(next, attempt + 1))
      .orElse(() => okAsync(payment));
  }
}
