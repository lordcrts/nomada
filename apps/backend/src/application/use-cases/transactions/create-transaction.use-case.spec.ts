import { errAsync, okAsync } from 'neverthrow';
import { DomainErrors } from '../../../domain/errors/domain-error';
import { IDS, makeProduct, makeVariant, pricingPolicy } from '../../../test-utils/fixtures';
import {
  mockCustomerRepository,
  mockProductRepository,
  mockTransactionRepository,
} from '../../../test-utils/mocks';
import {
  CreateTransactionInput,
  CreateTransactionUseCase,
  generateReference,
} from './create-transaction.use-case';

describe('CreateTransactionUseCase', () => {
  const input: CreateTransactionInput = {
    productId: IDS.product,
    variantId: IDS.variant,
    quantity: 2,
    customer: { email: '  Jane@Example.COM ', fullName: ' Jane Doe ', phoneNumber: ' +573001234567 ' },
    delivery: {
      addressLine1: ' Calle 10 # 43A-30 ',
      city: 'Medellín',
      region: 'Antioquia',
      phoneNumber: '+573001234567',
      country: 'co',
    },
  };

  const setup = () => {
    const products = mockProductRepository();
    const customers = mockCustomerRepository();
    const transactions = mockTransactionRepository();
    const useCase = new CreateTransactionUseCase(
      products,
      customers,
      transactions,
      pricingPolicy,
      () => 'REF-1',
    );
    return { products, customers, transactions, useCase };
  };

  it('creates a PENDING transaction with computed amounts and normalized data', async () => {
    const { customers, transactions, useCase } = setup();

    const result = await useCase.execute(input);

    expect(result.isOk()).toBe(true);
    expect(customers.upsertByEmail).toHaveBeenCalledWith({
      email: 'jane@example.com',
      fullName: 'Jane Doe',
      phoneNumber: '+573001234567',
    });
    expect(transactions.createPending).toHaveBeenCalledWith({
      reference: 'REF-1',
      productId: IDS.product,
      variantId: IDS.variant,
      customerId: IDS.customer,
      quantity: 2,
      amounts: {
        productAmountInCents: 20000000,
        baseFeeInCents: 300000,
        deliveryFeeInCents: 1000000,
        totalInCents: 21300000,
        currency: 'COP',
      },
      delivery: {
        recipientName: 'Jane Doe',
        addressLine1: 'Calle 10 # 43A-30',
        addressLine2: null,
        city: 'Medellín',
        region: 'Antioquia',
        postalCode: null,
        country: 'CO',
        phoneNumber: '+573001234567',
      },
    });
  });

  it('keeps optional delivery fields and defaults the country', async () => {
    const { transactions, useCase } = setup();
    await useCase.execute({
      ...input,
      delivery: {
        ...input.delivery,
        country: undefined,
        recipientName: 'John Roe',
        addressLine2: 'Apto 5',
        postalCode: '050021',
      },
    });
    expect(transactions.createPending.mock.calls[0][0].delivery).toMatchObject({
      recipientName: 'John Roe',
      addressLine2: 'Apto 5',
      postalCode: '050021',
      country: 'CO',
    });
  });

  it('fails with NOT_FOUND when the product does not exist', async () => {
    const { products, transactions, useCase } = setup();
    products.findById.mockReturnValue(okAsync(null));

    const result = await useCase.execute(input);

    expect(result._unsafeUnwrapErr().code).toBe('NOT_FOUND');
    expect(transactions.createPending).not.toHaveBeenCalled();
  });

  it('fails with INSUFFICIENT_STOCK without touching customers', async () => {
    const { products, customers, useCase } = setup();
    products.findById.mockReturnValue(okAsync(makeProduct({ variants: [makeVariant({ stock: 1 })] })));

    const result = await useCase.execute(input);

    expect(result._unsafeUnwrapErr().code).toBe('INSUFFICIENT_STOCK');
    expect(customers.upsertByEmail).not.toHaveBeenCalled();
  });

  it('fails with NOT_FOUND when the variant is not part of the product', async () => {
    const { transactions, useCase } = setup();

    const result = await useCase.execute({ ...input, variantId: 'other-variant' });

    expect(result._unsafeUnwrapErr()).toMatchObject({
      code: 'NOT_FOUND',
      details: { entity: 'ProductVariant' },
    });
    expect(transactions.createPending).not.toHaveBeenCalled();
  });

  it('propagates persistence failures', async () => {
    const { transactions, useCase } = setup();
    transactions.createPending.mockReturnValue(errAsync(DomainErrors.persistence('down')));
    expect((await useCase.execute(input))._unsafeUnwrapErr().code).toBe('PERSISTENCE_ERROR');
  });

  it('generateReference produces unique readable references', () => {
    const a = generateReference();
    const b = generateReference();
    expect(a).toMatch(/^CHK-[A-Z0-9]+-[A-F0-9]{8}$/);
    expect(a).not.toBe(b);
  });

  it('uses generateReference by default', async () => {
    const transactions = mockTransactionRepository();
    const useCase = new CreateTransactionUseCase(
      mockProductRepository(),
      mockCustomerRepository(),
      transactions,
      pricingPolicy,
    );
    await useCase.execute(input);
    expect(transactions.createPending.mock.calls[0][0].reference).toMatch(/^CHK-/);
  });
});
