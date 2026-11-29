import { errAsync, okAsync } from 'neverthrow';
import { DomainErrors } from '../../domain/errors/domain-error';
import { IDS, makePayment, makeTransaction } from '../../test-utils/fixtures';
import { mockTransactionRepository } from '../../test-utils/mocks';
import { OUT_OF_STOCK_AFTER_PAYMENT, TransactionSettlementService } from './transaction-settlement.service';

describe('TransactionSettlementService', () => {
  const setup = () => {
    const transactions = mockTransactionRepository();
    return { transactions, service: new TransactionSettlementService(transactions) };
  };

  it('settles APPROVED payments (stock + delivery handled by the repository)', async () => {
    const { transactions, service } = setup();
    const result = await service.settle(IDS.transaction, makePayment());

    expect(result._unsafeUnwrap().status).toBe('APPROVED');
    expect(transactions.settleApproved).toHaveBeenCalledWith(IDS.transaction, {
      providerTransactionId: 'prov-123',
      statusMessage: null,
      cardBrand: 'VISA',
      cardLastFour: '4242',
    });
  });

  it('marks ERROR when approved but stock ran out', async () => {
    const { transactions, service } = setup();
    transactions.settleApproved.mockReturnValue(errAsync(DomainErrors.insufficientStock(IDS.product, 1, 0)));

    const result = await service.settle(IDS.transaction, makePayment());

    expect(result._unsafeUnwrap().status).toBe('ERROR');
    expect(transactions.settleRejected).toHaveBeenCalledWith(
      IDS.transaction,
      'ERROR',
      expect.objectContaining({ statusMessage: OUT_OF_STOCK_AFTER_PAYMENT }),
    );
  });

  it('propagates other approval failures', async () => {
    const { transactions, service } = setup();
    transactions.settleApproved.mockReturnValue(errAsync(DomainErrors.persistence('down')));
    expect((await service.settle(IDS.transaction, makePayment()))._unsafeUnwrapErr().code).toBe(
      'PERSISTENCE_ERROR',
    );
  });

  it.each(['DECLINED', 'VOIDED', 'ERROR'] as const)('settles %s payments as rejected', async (status) => {
    const { transactions, service } = setup();
    const result = await service.settle(IDS.transaction, makePayment({ status }));

    expect(result._unsafeUnwrap().status).toBe(status);
    expect(transactions.settleRejected).toHaveBeenCalledWith(IDS.transaction, status, expect.any(Object));
    expect(transactions.settleApproved).not.toHaveBeenCalled();
  });

  it('returns the current transaction when the payment is still PENDING', async () => {
    const { transactions, service } = setup();
    const result = await service.settle(IDS.transaction, makePayment({ status: 'PENDING' }));

    expect(result._unsafeUnwrap().status).toBe('PENDING');
    expect(transactions.settleApproved).not.toHaveBeenCalled();
    expect(transactions.settleRejected).not.toHaveBeenCalled();
  });

  it('is idempotent: if already settled elsewhere it returns the stored transaction', async () => {
    const { transactions, service } = setup();
    transactions.settleApproved.mockReturnValue(errAsync(DomainErrors.invalidState('not pending')));
    transactions.findById.mockReturnValue(okAsync(makeTransaction({ status: 'APPROVED' })));

    const result = await service.settle(IDS.transaction, makePayment());

    expect(result._unsafeUnwrap().status).toBe('APPROVED');
  });

  it('fails with NOT_FOUND if the transaction disappeared', async () => {
    const { transactions, service } = setup();
    transactions.findById.mockReturnValue(okAsync(null));
    const result = await service.settle(IDS.transaction, makePayment({ status: 'PENDING' }));
    expect(result._unsafeUnwrapErr().code).toBe('NOT_FOUND');
  });
});
