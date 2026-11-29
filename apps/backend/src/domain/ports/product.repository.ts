import { ResultAsync } from 'neverthrow';
import { DomainError } from '../errors/domain-error';
import { Product, ProductVariant } from '../models/product';

export const PRODUCT_REPOSITORY = Symbol('PRODUCT_REPOSITORY');

export interface ProductRepository {
  findAll(): ResultAsync<Product[], DomainError>;
  findById(id: string): ResultAsync<Product | null, DomainError>;
  findVariantById(id: string): ResultAsync<ProductVariant | null, DomainError>;
}
