import { Result, err, ok } from 'neverthrow';
import { DomainError, DomainErrors } from '../../domain/errors/domain-error';

/** Desvío del railway: convierte una búsqueda que puede ser nula en el carril de fallo NOT_FOUND. */
export const requireFound =
  <T>(entity: string, id: string) =>
  (value: T | null): Result<T, DomainError> =>
    value === null ? err(DomainErrors.notFound(entity, id)) : ok(value);
