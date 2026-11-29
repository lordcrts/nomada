import { DomainErrors } from '../../../domain/errors/domain-error';
import { DomainAbort, fromPrisma, toDomainError } from './prisma-result';

describe('prisma-result', () => {
  it('maps DomainAbort to its domain error', () => {
    const error = DomainErrors.invalidState('nope');
    expect(toDomainError(new DomainAbort(error), 'op')).toBe(error);
  });

  it('maps P2025 and P2002 to INVALID_STATE', () => {
    expect(toDomainError({ code: 'P2025' }, 'Update').code).toBe('INVALID_STATE');
    expect(toDomainError({ code: 'P2002' }, 'Create').message).toMatch(/unique constraint/);
  });

  it('maps unknown errors to PERSISTENCE_ERROR without leaking internals', () => {
    const error = toDomainError(new Error('connection refused at 10.0.0.1'), 'Find product');
    expect(error).toEqual({ code: 'PERSISTENCE_ERROR', message: 'Find product failed' });
    expect(toDomainError({ code: 'P1001' }, 'X').code).toBe('PERSISTENCE_ERROR');
  });

  it('fromPrisma lifts resolved and rejected promises onto the railway', async () => {
    expect((await fromPrisma(Promise.resolve(1), 'op'))._unsafeUnwrap()).toBe(1);
    expect((await fromPrisma(Promise.reject(new Error('x')), 'op'))._unsafeUnwrapErr().code).toBe(
      'PERSISTENCE_ERROR',
    );
  });
});
