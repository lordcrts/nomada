import { ResultAsync } from 'neverthrow';
import { DomainError, DomainErrors } from '../../../domain/errors/domain-error';

/** Se lanza dentro de una transacción interactiva de Prisma para hacer rollback con un error de dominio. */
export class DomainAbort extends Error {
  constructor(readonly domainError: DomainError) {
    super(domainError.message);
  }
}

const isPrismaKnownError = (e: unknown): e is { code: string } =>
  typeof e === 'object' && e !== null && 'code' in e && typeof (e as { code: unknown }).code === 'string';

export const toDomainError = (error: unknown, operation: string): DomainError => {
  if (error instanceof DomainAbort) return error.domainError;
  if (isPrismaKnownError(error) && error.code === 'P2025') {
    return DomainErrors.invalidState(`${operation}: record not found or not in expected state`);
  }
  if (isPrismaKnownError(error) && error.code === 'P2002') {
    return DomainErrors.invalidState(`${operation}: unique constraint violated`);
  }
  return DomainErrors.persistence(`${operation} failed`);
};

/** Sube una promesa de Prisma al railway: los rechazos se convierten en fallos DomainError. */
export const fromPrisma = <T>(promise: Promise<T>, operation: string): ResultAsync<T, DomainError> =>
  ResultAsync.fromPromise(promise, (error) => toDomainError(error, operation));
