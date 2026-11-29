import { ResultAsync, okAsync } from 'neverthrow';
import { DomainError } from '../../../domain/errors/domain-error';
import { Delivery } from '../../../domain/models/delivery';
import { Transaction, TransactionStatus } from '../../../domain/models/transaction';
import { DeliveryRepository } from '../../../domain/ports/delivery.repository';
import { PaymentGateway } from '../../../domain/ports/payment-gateway';
import { TransactionRepository } from '../../../domain/ports/transaction.repository';
import { TransactionSettlementService } from '../../services/transaction-settlement.service';
import { requireFound } from '../../shared/require-found';

export interface TransactionDetails {
  readonly transaction: Transaction;
  readonly delivery: Delivery | null;
}

/**
 * Devuelve una transacción y, si sigue en PENDING en el proveedor, primero
 * sincroniza su estado. Así la SPA puede recuperar el flujo tras recargar la página.
 */
export class GetTransactionUseCase {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly deliveries: DeliveryRepository,
    private readonly gateway: PaymentGateway,
    private readonly settlement: TransactionSettlementService,
  ) {}

  execute(id: string): ResultAsync<TransactionDetails, DomainError> {
    return this.transactions
      .findById(id)
      .andThen(requireFound<Transaction>('Transaction', id))
      .andThen((tx) => this.syncIfPending(tx))
      .andThen((transaction) =>
        this.deliveries.findByTransactionId(transaction.id).map((delivery) => ({ transaction, delivery })),
      );
  }

  private syncIfPending(tx: Transaction): ResultAsync<Transaction, DomainError> {
    if (tx.status !== TransactionStatus.PENDING || tx.providerTransactionId === null) {
      return okAsync(tx);
    }
    return this.gateway
      .getPayment(tx.providerTransactionId)
      .andThen((payment) => this.settlement.settle(tx.id, payment))
      .orElse(() => okAsync(tx));
  }
}
