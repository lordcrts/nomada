import { Injectable } from '@nestjs/common';
import { ResultAsync } from 'neverthrow';
import { DomainError } from '../../../domain/errors/domain-error';
import { Product, ProductVariant } from '../../../domain/models/product';
import { ProductRepository } from '../../../domain/ports/product.repository';
import { toNullable, toProduct, toProductVariant } from '../prisma/mappers';
import { fromPrisma } from '../prisma/prisma-result';
import { PrismaService } from '../prisma/prisma.service';

/** Variantes ordenadas por color y luego por talla, para que la UI las muestre tal cual. */
const WITH_VARIANTS = {
  variants: { orderBy: [{ createdAt: 'asc' as const }, { size: 'asc' as const }] },
};

@Injectable()
export class PrismaProductRepository implements ProductRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): ResultAsync<Product[], DomainError> {
    return fromPrisma(
      this.prisma.product.findMany({ orderBy: { createdAt: 'asc' }, include: WITH_VARIANTS }),
      'List products',
    ).map((rows) => rows.map(toProduct));
  }

  findById(id: string): ResultAsync<Product | null, DomainError> {
    return fromPrisma(
      this.prisma.product.findUnique({ where: { id }, include: WITH_VARIANTS }),
      'Find product',
    ).map(toNullable(toProduct));
  }

  findVariantById(id: string): ResultAsync<ProductVariant | null, DomainError> {
    return fromPrisma(this.prisma.productVariant.findUnique({ where: { id } }), 'Find product variant').map(
      toNullable(toProductVariant),
    );
  }
}
