import { HttpException } from '@nestjs/common';
import { errAsync, okAsync } from 'neverthrow';
import { DomainErrorCode, DomainErrors } from '../../../domain/errors/domain-error';
import { resolveOrThrow, toHttpException } from './result-to-http';

describe('result-to-http', () => {
  it.each<[DomainErrorCode, number]>([
    ['NOT_FOUND', 404],
    ['VALIDATION_ERROR', 422],
    ['INSUFFICIENT_STOCK', 409],
    ['INVALID_STATE', 409],
    ['PAYMENT_GATEWAY_ERROR', 502],
    ['PERSISTENCE_ERROR', 500],
  ])('maps %s to HTTP %d', (code, status) => {
    expect(toHttpException({ code, message: 'm' }).getStatus()).toBe(status);
  });

  it('includes details for client errors only', () => {
    const clientError = toHttpException(DomainErrors.notFound('Product', 'x'));
    expect(clientError.getResponse()).toMatchObject({ error: 'NOT_FOUND', details: { id: 'x' } });

    const serverError = toHttpException(DomainErrors.persistence('db', { host: 'secret' }));
    expect(serverError.getResponse()).not.toHaveProperty('details');
  });

  it('resolveOrThrow returns success values', async () => {
    await expect(resolveOrThrow(okAsync(42))).resolves.toBe(42);
  });

  it('resolveOrThrow throws HttpException on failure', async () => {
    await expect(resolveOrThrow(errAsync(DomainErrors.invalidState('x')))).rejects.toBeInstanceOf(
      HttpException,
    );
  });
});
