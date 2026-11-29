import { Injectable } from '@nestjs/common';
import { ResultAsync } from 'neverthrow';
import { DomainError, DomainErrors } from '../../../domain/errors/domain-error';
import { Delivery } from '../../../domain/models/delivery';
import {
  RejectedTransactionStatus,
  Transaction,
  TransactionStatus,
} from '../../../domain/models/transaction';
import {
  NewPendingTransaction,
  ProviderPaymentInfo,
  TransactionRepository,
} from '../../../domain/ports/transaction.repository';
import { toDelivery, toNullable, toTransaction } from '../prisma/mappers';
import { DomainAbort, fromPrisma } from '../prisma/prisma-result';
import { PrismaService } from '../prisma/prisma.service';

const NOT_PENDING = (id: string) =>
  new DomainAbort(DomainErrors.invalidState(`Transaction ${id} is no longer PENDING`));

@Injectable()
export class PrismaTransactionRepository implements TransactionRepository {
  constructor(private readonly prisma: PrismaService) {}

  createPending(
    data: NewPendingTransaction,
  ): ResultAsync<{ transaction: Transaction; delivery: Delivery }, DomainError> {
    const { amounts, delivery } = data;
    return fromPrisma(
      this.prisma.transaction.create({
        data: {
          reference: data.reference,
          productId: data.productId,
          variantId: data.variantId,
          customerId: data.customerId,
          quantity: data.quantity,
          productAmountInCents: amounts.productAmountInCents,
          baseFeeInCents: amounts.baseFeeInCents,
          deliveryFeeInCents: amounts.deliveryFeeInCents,
          totalInCents: amounts.totalInCents,
          currency: amounts.currency,
          status: TransactionStatus.PENDING,
          delivery: {
            create: {
              ...delivery,
              customerId: data.customerId,
              productId: data.productId,
              variantId: data.variantId,
              quantity: data.quantity,
            },
          },
        },
        include: { delivery: true },
      }),
      'Create transaction',
    ).map(({ delivery: deliveryRow, ...row }) => ({
      transaction: toTransaction(row),
      // El create anidado garantiza que la entrega exista.
      delivery: toDelivery(deliveryRow!),
    }));
  }

  findById(id: string): ResultAsync<Transaction | null, DomainError> {
    return fromPrisma(this.prisma.transaction.findUnique({ where: { id } }), 'Find transaction').map(
      toNullable(toTransaction),
    );
  }

  attachProviderPayment(id: string, info: ProviderPaymentInfo): ResultAsync<Transaction, DomainError> {
    return fromPrisma(
      this.prisma.$transaction(async (tx) => {
        // Update condicional = lock optimista: solo una petición puede vincular un pago.
        const { count } = await tx.transaction.updateMany({
          where: { id, status: TransactionStatus.PENDING, providerTransactionId: null },
          data: info,
        });
        if (count === 0) {
          throw new DomainAbort(
            DomainErrors.invalidState('A payment is already in progress for this transaction'),
          );
        }
        return tx.transaction.findUniqueOrThrow({ where: { id } });
      }),
      'Attach provider payment',
    ).map(toTransaction);
  }

  settleApproved(id: string, info: ProviderPaymentInfo): ResultAsync<Transaction, DomainError> {
    return fromPrisma(
      this.prisma.$transaction(async (tx) => {
        const current = await tx.transaction.findUnique({ where: { id } });
        if (!current || current.status !== TransactionStatus.PENDING) throw NOT_PENDING(id);

        const { count: updated } = await tx.transaction.updateMany({
          where: { id, status: TransactionStatus.PENDING },
          data: { ...info, status: TransactionStatus.APPROVED },
        });
        if (updated === 0) throw NOT_PENDING(id);

        // Protección atómica contra la sobreventa: descuenta solo si queda stock suficiente.
        // El stock es por variante (color + talla).
        const { count: decremented } = await tx.productVariant.updateMany({
          where: { id: current.variantId, stock: { gte: current.quantity } },
          data: { stock: { decrement: current.quantity } },
        });
        if (decremented === 0) {
          const variant = await tx.productVariant.findUnique({ where: { id: current.variantId } });
          throw new DomainAbort(
            DomainErrors.insufficientStock(current.variantId, current.quantity, variant?.stock ?? 0),
          );
        }

        await tx.delivery.update({ where: { transactionId: id }, data: { status: 'ASSIGNED' } });
        return tx.transaction.findUniqueOrThrow({ where: { id } });
      }),
      'Settle approved transaction',
    ).map(toTransaction);
  }

  settleRejected(
    id: string,
    status: RejectedTransactionStatus,
    info: Partial<ProviderPaymentInfo>,
  ): ResultAsync<Transaction, DomainError> {
    return fromPrisma(
      this.prisma.$transaction(async (tx) => {
        const { count } = await tx.transaction.updateMany({
          where: { id, status: TransactionStatus.PENDING },
          data: { ...info, status },
        });
        if (count === 0) throw NOT_PENDING(id);

        await tx.delivery.update({ where: { transactionId: id }, data: { status: 'CANCELLED' } });
        return tx.transaction.findUniqueOrThrow({ where: { id } });
      }),
      'Settle rejected transaction',
    ).map(toTransaction);
  }
}
