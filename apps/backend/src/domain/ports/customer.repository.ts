import { ResultAsync } from 'neverthrow';
import { DomainError } from '../errors/domain-error';
import { Customer, CustomerData } from '../models/customer';

export const CUSTOMER_REPOSITORY = Symbol('CUSTOMER_REPOSITORY');

export interface CustomerRepository {
  /** Crea el cliente o actualiza sus datos de contacto si el email ya existe. */
  upsertByEmail(data: CustomerData): ResultAsync<Customer, DomainError>;
  findById(id: string): ResultAsync<Customer | null, DomainError>;
}
