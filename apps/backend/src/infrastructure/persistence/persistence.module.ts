import { Module } from '@nestjs/common';
import { CUSTOMER_REPOSITORY } from '../../domain/ports/customer.repository';
import { DELIVERY_REPOSITORY } from '../../domain/ports/delivery.repository';
import { PRODUCT_REPOSITORY } from '../../domain/ports/product.repository';
import { TRANSACTION_REPOSITORY } from '../../domain/ports/transaction.repository';
import { PrismaService } from './prisma/prisma.service';
import { PrismaCustomerRepository } from './repositories/prisma-customer.repository';
import { PrismaDeliveryRepository } from './repositories/prisma-delivery.repository';
import { PrismaProductRepository } from './repositories/prisma-product.repository';
import { PrismaTransactionRepository } from './repositories/prisma-transaction.repository';

/** Adaptadores secundarios: asocia cada puerto de repositorio con su implementación en Prisma. */
@Module({
  providers: [
    PrismaService,
    { provide: PRODUCT_REPOSITORY, useClass: PrismaProductRepository },
    { provide: CUSTOMER_REPOSITORY, useClass: PrismaCustomerRepository },
    { provide: TRANSACTION_REPOSITORY, useClass: PrismaTransactionRepository },
    { provide: DELIVERY_REPOSITORY, useClass: PrismaDeliveryRepository },
  ],
  exports: [PRODUCT_REPOSITORY, CUSTOMER_REPOSITORY, TRANSACTION_REPOSITORY, DELIVERY_REPOSITORY],
})
export class PersistenceModule {}
