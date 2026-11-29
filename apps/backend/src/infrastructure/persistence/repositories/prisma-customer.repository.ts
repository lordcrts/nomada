import { Injectable } from '@nestjs/common';
import { ResultAsync } from 'neverthrow';
import { DomainError } from '../../../domain/errors/domain-error';
import { Customer, CustomerData } from '../../../domain/models/customer';
import { CustomerRepository } from '../../../domain/ports/customer.repository';
import { toCustomer, toNullable } from '../prisma/mappers';
import { fromPrisma } from '../prisma/prisma-result';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PrismaCustomerRepository implements CustomerRepository {
  constructor(private readonly prisma: PrismaService) {}

  upsertByEmail(data: CustomerData): ResultAsync<Customer, DomainError> {
    return fromPrisma(
      this.prisma.customer.upsert({
        where: { email: data.email },
        create: data,
        update: { fullName: data.fullName, phoneNumber: data.phoneNumber },
      }),
      'Save customer',
    ).map(toCustomer);
  }

  findById(id: string): ResultAsync<Customer | null, DomainError> {
    return fromPrisma(this.prisma.customer.findUnique({ where: { id } }), 'Find customer').map(
      toNullable(toCustomer),
    );
  }
}
