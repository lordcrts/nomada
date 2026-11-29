import { errAsync, okAsync } from 'neverthrow';
import { DomainErrors } from '../../domain/errors/domain-error';
import { IDS, makeProduct } from '../../test-utils/fixtures';
import {
  mockCustomerRepository,
  mockDeliveryRepository,
  mockPaymentGateway,
  mockProductRepository,
} from '../../test-utils/mocks';
import { GetCustomerUseCase } from './customers/get-customer.use-case';
import { GetDeliveryUseCase } from './deliveries/get-delivery.use-case';
import { GetAcceptanceTokensUseCase } from './payments/get-acceptance-tokens.use-case';
import { GetProductUseCase } from './products/get-product.use-case';
import { ListProductsUseCase } from './products/list-products.use-case';

describe('query use cases', () => {
  it('ListProductsUseCase returns all products', async () => {
    const repo = mockProductRepository();
    const result = await new ListProductsUseCase(repo).execute();
    expect(result._unsafeUnwrap()).toEqual([makeProduct()]);
  });

  it('ListProductsUseCase propagates repository failures', async () => {
    const repo = mockProductRepository();
    repo.findAll.mockReturnValue(errAsync(DomainErrors.persistence('down')));
    const result = await new ListProductsUseCase(repo).execute();
    expect(result._unsafeUnwrapErr().code).toBe('PERSISTENCE_ERROR');
  });

  it('GetProductUseCase returns the product', async () => {
    const result = await new GetProductUseCase(mockProductRepository()).execute(IDS.product);
    expect(result._unsafeUnwrap().id).toBe(IDS.product);
  });

  it('GetProductUseCase fails with NOT_FOUND when missing', async () => {
    const repo = mockProductRepository();
    repo.findById.mockReturnValue(okAsync(null));
    const result = await new GetProductUseCase(repo).execute('missing');
    expect(result._unsafeUnwrapErr()).toMatchObject({ code: 'NOT_FOUND', details: { id: 'missing' } });
  });

  it('GetCustomerUseCase returns the customer or NOT_FOUND', async () => {
    const repo = mockCustomerRepository();
    expect((await new GetCustomerUseCase(repo).execute(IDS.customer)).isOk()).toBe(true);
    repo.findById.mockReturnValue(okAsync(null));
    expect((await new GetCustomerUseCase(repo).execute('x'))._unsafeUnwrapErr().code).toBe('NOT_FOUND');
  });

  it('GetDeliveryUseCase returns the delivery or NOT_FOUND', async () => {
    const repo = mockDeliveryRepository();
    expect((await new GetDeliveryUseCase(repo).execute(IDS.delivery)).isOk()).toBe(true);
    repo.findById.mockReturnValue(okAsync(null));
    expect((await new GetDeliveryUseCase(repo).execute('x'))._unsafeUnwrapErr().code).toBe('NOT_FOUND');
  });

  it('GetAcceptanceTokensUseCase delegates to the gateway', async () => {
    const result = await new GetAcceptanceTokensUseCase(mockPaymentGateway()).execute();
    expect(result._unsafeUnwrap().acceptanceToken).toBe('acc-token');
  });
});
