import { ResultAsync } from 'neverthrow';
import { DomainError } from '../../../domain/errors/domain-error';
import { Product } from '../../../domain/models/product';
import { ProductRepository } from '../../../domain/ports/product.repository';

export class ListProductsUseCase {
  constructor(private readonly products: ProductRepository) {}

  execute(): ResultAsync<Product[], DomainError> {
    return this.products.findAll();
  }
}
