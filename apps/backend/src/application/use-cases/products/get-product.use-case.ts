import { ResultAsync } from 'neverthrow';
import { DomainError } from '../../../domain/errors/domain-error';
import { Product } from '../../../domain/models/product';
import { ProductRepository } from '../../../domain/ports/product.repository';
import { requireFound } from '../../shared/require-found';

export class GetProductUseCase {
  constructor(private readonly products: ProductRepository) {}

  execute(id: string): ResultAsync<Product, DomainError> {
    return this.products.findById(id).andThen(requireFound<Product>('Product', id));
  }
}
