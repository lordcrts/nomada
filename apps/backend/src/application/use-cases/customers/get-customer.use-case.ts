import { ResultAsync } from 'neverthrow';
import { DomainError } from '../../../domain/errors/domain-error';
import { Customer } from '../../../domain/models/customer';
import { CustomerRepository } from '../../../domain/ports/customer.repository';
import { requireFound } from '../../shared/require-found';

export class GetCustomerUseCase {
  constructor(private readonly customers: CustomerRepository) {}

  execute(id: string): ResultAsync<Customer, DomainError> {
    return this.customers.findById(id).andThen(requireFound<Customer>('Customer', id));
  }
}
