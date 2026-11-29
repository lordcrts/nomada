import { DomainErrors } from './domain-error';

describe('DomainErrors', () => {
  it('builds a not found error with entity details', () => {
    expect(DomainErrors.notFound('Product', 'abc')).toEqual({
      code: 'NOT_FOUND',
      message: 'Product abc was not found',
      details: { entity: 'Product', id: 'abc' },
    });
  });

  it('omits details when none are given', () => {
    expect(DomainErrors.persistence('boom')).toEqual({ code: 'PERSISTENCE_ERROR', message: 'boom' });
  });

  it('builds an insufficient stock error', () => {
    expect(DomainErrors.insufficientStock('p1', 3, 1)).toMatchObject({
      code: 'INSUFFICIENT_STOCK',
      details: { variantId: 'p1', requested: 3, available: 1 },
    });
  });
});
