import { ResultAsync, errAsync } from 'neverthrow';
import { DomainError } from '../../domain/errors/domain-error';
import { Transaction, TransactionStatus, isRejectedStatus } from '../../domain/models/transaction';
import { PaymentResult } from '../../domain/ports/payment-gateway';
import { ProviderPaymentInfo, TransactionRepository } from '../../domain/ports/transaction.repository';
import { requireFound } from '../shared/require-found';

export const OUT_OF_STOCK_AFTER_PAYMENT =
  'Payment approved but the selected size ran out of stock; a refund is required';

export const toProviderInfo = (payment: PaymentResult): ProviderPaymentInfo => ({
  providerTransactionId: payment.providerTransactionId,
  statusMessage: payment.statusMessage,
  cardBrand: payment.cardBrand,
  cardLastFour: payment.cardLastFour,
});

/**
 * Aplica a nuestra transacción el resultado del pago informado por el proveedor:
 *  - APPROVED  -> transacción APPROVED, stock descontado, entrega asignada
 *  - rechazado -> transacción DECLINED/VOIDED/ERROR, entrega cancelada
 *  - PENDING   -> sin cambios
 * Idempotente: si otra petición ya la liquidó, se devuelve la transacción almacenada.
 */
export class TransactionSettlementService {
  constructor(private readonly transactions: TransactionRepository) {}

  settle(transactionId: string, payment: PaymentResult): ResultAsync<Transaction, DomainError> {
    return this.apply(transactionId, payment).orElse((error) =>
      error.code === 'INVALID_STATE' ? this.current(transactionId) : errAsync(error),
    );
  }

  private apply(transactionId: string, payment: PaymentResult): ResultAsync<Transaction, DomainError> {
    const info = toProviderInfo(payment);

    if (payment.status === TransactionStatus.APPROVED) {
      return this.transactions.settleApproved(transactionId, info).orElse((error) =>
        error.code === 'INSUFFICIENT_STOCK'
          ? this.transactions.settleRejected(transactionId, TransactionStatus.ERROR, {
              ...info,
              statusMessage: OUT_OF_STOCK_AFTER_PAYMENT,
            })
          : errAsync(error),
      );
    }

    if (isRejectedStatus(payment.status)) {
      return this.transactions.settleRejected(transactionId, payment.status, info);
    }

    return this.current(transactionId);
  }

  private current(transactionId: string): ResultAsync<Transaction, DomainError> {
    return this.transactions
      .findById(transactionId)
      .andThen(requireFound<Transaction>('Transaction', transactionId));
  }
}
