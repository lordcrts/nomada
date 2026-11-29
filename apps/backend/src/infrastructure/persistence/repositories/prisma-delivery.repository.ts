import { Injectable } from '@nestjs/common';
import { ResultAsync } from 'neverthrow';
import { DomainError } from '../../../domain/errors/domain-error';
import { Delivery } from '../../../domain/models/delivery';
import { DeliveryRepository } from '../../../domain/ports/delivery.repository';
import { toDelivery, toNullable } from '../prisma/mappers';
import { fromPrisma } from '../prisma/prisma-result';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PrismaDeliveryRepository implements DeliveryRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string): ResultAsync<Delivery | null, DomainError> {
    return fromPrisma(this.prisma.delivery.findUnique({ where: { id } }), 'Find delivery').map(
      toNullable(toDelivery),
    );
  }

  findByTransactionId(transactionId: string): ResultAsync<Delivery | null, DomainError> {
    return fromPrisma(
      this.prisma.delivery.findUnique({ where: { transactionId } }),
      'Find delivery by transaction',
    ).map(toNullable(toDelivery));
  }
}
