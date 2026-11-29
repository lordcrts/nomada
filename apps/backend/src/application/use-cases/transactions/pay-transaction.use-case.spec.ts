import { errAsync, okAsync } from 'neverthrow';
import { DomainErrors } from '../../../domain/errors/domain-error';
import { IDS, makePayment, makeTransaction, makeVariant } from '../../../test-utils/fixtures';
import {
  mockCustomerRepository,
  mockPaymentGateway,
  mockProductRepository,
  mockTransactionRepository,
} from '../../../test-utils/mocks';
import { TransactionSettlementService } from '../../services/transaction-settlement.service';
import { PayTransactionInput, PayTransactionUseCase, defaultSleep } from './pay-transaction.use-case';

describe('PayTransactionUseCase', () => {
  const input: PayTransactionInput = {
    transactionId: IDS.transaction,
    cardToken: 'tok_test_123',
    installments: 1,
    acceptanceToken: 'acc-token',
    personalDataAuthToken: 'pd-token',
  };

  const setup = (attempts = 3) => {
    const transactions = mockTransactionRepository();
    const products = mockProductRepository();
    const customers = mockCustomerRepository();
    const gateway = mockPaymentGateway();
    const sleep = jest.fn(() => Promise.resolve());
    const useCase = new PayTransactionUseCase(
      transactions,
      products,
      customers,
      gateway,
      new TransactionSettlementService(transactions),
      { attempts, intervalMs: 10, sleep },
    );
    return { transactions, products, customers, gateway, sleep, useCase };
  };

  it('charges the card, polls until final and settles APPROVED', async () => {
    const { transactions, gateway, sleep, useCase } = setup();

    const result = await useCase.execute(input);

    expect(result._unsafeUnwrap().status).toBe('APPROVED');
    expect(gateway.createCardPayment).toHaveBeenCalledWith({
      reference: 'CHK-TEST-0001',
      amountInCents: 11300000,
      currency: 'COP',
      customerEmail: 'jane@example.com',
      cardToken: 'tok_test_123',
      installments: 1,
      acceptanceToken: 'acc-token',
      personalDataAuthToken: 'pd-token',
    });
    expect(transactions.attachProviderPayment).toHaveBeenCalledWith(
      IDS.transaction,
      expect.objectContaining({ providerTransactionId: 'prov-123' }),
    );
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(gateway.getPayment).toHaveBeenCalledWith('prov-123');
    expect(transactions.settleApproved).toHaveBeenCalled();
  });

  it('does not poll when the provider answers with a final status', async () => {
    const { gateway, transactions, useCase } = setup();
    gateway.createCardPayment.mockReturnValue(okAsync(makePayment({ status: 'DECLINED' })));

    const result = await useCase.execute(input);

    expect(result._unsafeUnwrap().status).toBe('DECLINED');
    expect(gateway.getPayment).not.toHaveBeenCalled();
    expect(transactions.settleRejected).toHaveBeenCalledWith(IDS.transaction, 'DECLINED', expect.any(Object));
  });

  it('stops polling after the configured attempts and leaves it PENDING', async () => {
    const { gateway, transactions, useCase } = setup(2);
    gateway.getPayment.mockReturnValue(okAsync(makePayment({ status: 'PENDING' })));
    transactions.findById.mockReturnValue(okAsync(makeTransaction()));

    const result = await useCase.execute(input);

    expect(gateway.getPayment).toHaveBeenCalledTimes(2);
    expect(result._unsafeUnwrap().status).toBe('PENDING');
  });

  it('keeps the last known status if polling fails', async () => {
    const { gateway, transactions, useCase } = setup();
    gateway.getPayment.mockReturnValue(errAsync(DomainErrors.paymentGateway('down')));
    transactions.findById.mockReturnValue(okAsync(makeTransaction()));

    const result = await useCase.execute(input);

    expect(result._unsafeUnwrap().status).toBe('PENDING');
    expect(transactions.settleApproved).not.toHaveBeenCalled();
  });

  it('fails with NOT_FOUND for unknown transactions', async () => {
    const { transactions, gateway, useCase } = setup();
    transactions.findById.mockReturnValue(okAsync(null));
    expect((await useCase.execute(input))._unsafeUnwrapErr().code).toBe('NOT_FOUND');
    expect(gateway.createCardPayment).not.toHaveBeenCalled();
  });

  it('rejects transactions that are not PENDING (no double charge)', async () => {
    const { transactions, gateway, useCase } = setup();
    transactions.findById.mockReturnValue(okAsync(makeTransaction({ status: 'APPROVED' })));
    expect((await useCase.execute(input))._unsafeUnwrapErr().code).toBe('INVALID_STATE');
    expect(gateway.createCardPayment).not.toHaveBeenCalled();
  });

  it('rejects transactions with a payment already in progress', async () => {
    const { transactions, gateway, useCase } = setup();
    transactions.findById.mockReturnValue(okAsync(makeTransaction({ providerTransactionId: 'prov-1' })));
    expect((await useCase.execute(input))._unsafeUnwrapErr().code).toBe('INVALID_STATE');
    expect(gateway.createCardPayment).not.toHaveBeenCalled();
  });

  it('fails fast with INSUFFICIENT_STOCK before charging', async () => {
    const { products, gateway, useCase } = setup();
    products.findVariantById.mockReturnValue(okAsync(makeVariant({ stock: 0 })));
    expect((await useCase.execute(input))._unsafeUnwrapErr().code).toBe('INSUFFICIENT_STOCK');
    expect(gateway.createCardPayment).not.toHaveBeenCalled();
  });

  it('fails with NOT_FOUND if the variant was removed', async () => {
    const { products, useCase } = setup();
    products.findVariantById.mockReturnValue(okAsync(null));
    expect((await useCase.execute(input))._unsafeUnwrapErr().code).toBe('NOT_FOUND');
  });

  it('fails with NOT_FOUND if the customer is missing', async () => {
    const { customers, useCase } = setup();
    customers.findById.mockReturnValue(okAsync(null));
    expect((await useCase.execute(input))._unsafeUnwrapErr().code).toBe('NOT_FOUND');
  });

  it('keeps the transaction PENDING and unlinked when the provider rejects the card token', async () => {
    const { gateway, transactions, useCase } = setup();
    gateway.createCardPayment.mockReturnValue(errAsync(DomainErrors.validation('bad token')));

    const result = await useCase.execute(input);

    expect(result._unsafeUnwrapErr().code).toBe('VALIDATION_ERROR');
    expect(transactions.attachProviderPayment).not.toHaveBeenCalled();
  });

  it('propagates a concurrent payment conflict when linking the provider transaction', async () => {
    const { transactions, useCase } = setup();
    transactions.attachProviderPayment.mockReturnValue(errAsync(DomainErrors.invalidState('in progress')));
    expect((await useCase.execute(input))._unsafeUnwrapErr().code).toBe('INVALID_STATE');
  });

  it('defaultSleep resolves after the given time', async () => {
    jest.useFakeTimers();
    const promise = defaultSleep(1000);
    jest.advanceTimersByTime(1000);
    await expect(promise).resolves.toBeUndefined();
    jest.useRealTimers();
  });
});
