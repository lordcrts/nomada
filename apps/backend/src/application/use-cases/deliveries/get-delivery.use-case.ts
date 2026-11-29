import { ResultAsync } from 'neverthrow';
import { DomainError } from '../../../domain/errors/domain-error';
import { Delivery } from '../../../domain/models/delivery';
import { DeliveryRepository } from '../../../domain/ports/delivery.repository';
import { requireFound } from '../../shared/require-found';

export class GetDeliveryUseCase {
  constructor(private readonly deliveries: DeliveryRepository) {}

  execute(id: string): ResultAsync<Delivery, DomainError> {
    return this.deliveries.findById(id).andThen(requireFound<Delivery>('Delivery', id));
  }
}
