import { errAsync, okAsync } from 'neverthrow';
import { DomainErrors } from '../../../domain/errors/domain-error';
import { IDS, makePayment, makeTransaction } from '../../../test-utils/fixtures';
import {
  mockDeliveryRepository,
  mockPaymentGateway,
  mockTransactionRepository,
} from '../../../test-utils/mocks';
import { TransactionSettlementService } from '../../services/transaction-settlement.service';
import { GetTransactionUseCase } from './get-transaction.use-case';

describe('GetTransactionUseCase', () => {
  const setup = () => {
    const transactions = mockTransactionRepository();
    const deliveries = mockDeliveryRepository();
    const gateway = mockPaymentGateway();
    const useCase = new GetTransactionUseCase(
      transactions,
      deliveries,
      gateway,
      new TransactionSettlementService(transactions),
    );
    return { transactions, deliveries, gateway, useCase };
  };

  it('returns final transactions without calling the provider', async () => {
    const { transactions, gateway, useCase } = setup();
    transactions.findById.mockReturnValue(okAsync(makeTransaction({ status: 'APPROVED' })));

    const result = await useCase.execute(IDS.transaction);

    expect(result._unsafeUnwrap().transaction.status).toBe('APPROVED');
    expect(result._unsafeUnwrap().delivery?.id).toBe(IDS.delivery);
    expect(gateway.getPayment).not.toHaveBeenCalled();
  });

  it('returns PENDING transactions without provider id as they are', async () => {
    const { gateway, useCase } = setup();
    const result = await useCase.execute(IDS.transaction);
    expect(result._unsafeUnwrap().transaction.status).toBe('PENDING');
    expect(gateway.getPayment).not.toHaveBeenCalled();
  });

  it('syncs PENDING transactions with the provider and settles them', async () => {
    const { transactions, gateway, useCase } = setup();
    transactions.findById.mockReturnValue(okAsync(makeTransaction({ providerTransactionId: 'prov-123' })));
    gateway.getPayment.mockReturnValue(okAsync(makePayment({ status: 'APPROVED' })));

    const result = await useCase.execute(IDS.transaction);

    expect(gateway.getPayment).toHaveBeenCalledWith('prov-123');
    expect(result._unsafeUnwrap().transaction.status).toBe('APPROVED');
  });

  it('falls back to the stored transaction if the provider is unavailable', async () => {
    const { transactions, gateway, useCase } = setup();
    transactions.findById.mockReturnValue(okAsync(makeTransaction({ providerTransactionId: 'prov-123' })));
    gateway.getPayment.mockReturnValue(errAsync(DomainErrors.paymentGateway('down')));

    const result = await useCase.execute(IDS.transaction);

    expect(result._unsafeUnwrap().transaction.status).toBe('PENDING');
  });

  it('fails with NOT_FOUND for unknown transactions', async () => {
    const { transactions, useCase } = setup();
    transactions.findById.mockReturnValue(okAsync(null));
    expect((await useCase.execute('x'))._unsafeUnwrapErr().code).toBe('NOT_FOUND');
  });

  it('returns a null delivery when none exists', async () => {
    const { deliveries, useCase } = setup();
    deliveries.findByTransactionId.mockReturnValue(okAsync(null));
    expect((await useCase.execute(IDS.transaction))._unsafeUnwrap().delivery).toBeNull();
  });
});
