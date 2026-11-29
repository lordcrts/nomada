import { randomBytes } from 'node:crypto';
import { ResultAsync } from 'neverthrow';
import { DomainError } from '../../../domain/errors/domain-error';
import { CustomerData } from '../../../domain/models/customer';
import { Delivery, DeliveryAddress } from '../../../domain/models/delivery';
import { Product } from '../../../domain/models/product';
import { Transaction } from '../../../domain/models/transaction';
import { CustomerRepository } from '../../../domain/ports/customer.repository';
import { ProductRepository } from '../../../domain/ports/product.repository';
import { TransactionRepository } from '../../../domain/ports/transaction.repository';
import { PricingPolicy, findVariant, quote } from '../../../domain/services/pricing';
import { requireFound } from '../../shared/require-found';

export interface CreateTransactionInput {
  readonly productId: string;
  readonly variantId: string;
  readonly quantity: number;
  readonly customer: CustomerData;
  readonly delivery: Omit<DeliveryAddress, 'recipientName' | 'addressLine2' | 'postalCode' | 'country'> &
    Partial<Pick<DeliveryAddress, 'recipientName' | 'addressLine2' | 'postalCode' | 'country'>>;
}

export interface CreateTransactionOutput {
  readonly transaction: Transaction;
  readonly delivery: Delivery;
}

export const generateReference = (): string =>
  `CHK-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString('hex').toUpperCase()}`;

/** Paso 5.1: crea la transacción en PENDING (con sus datos de entrega) antes de cobrar. */
export class CreateTransactionUseCase {
  constructor(
    private readonly products: ProductRepository,
    private readonly customers: CustomerRepository,
    private readonly transactions: TransactionRepository,
    private readonly pricing: PricingPolicy,
    private readonly newReference: () => string = generateReference,
  ) {}

  execute(input: CreateTransactionInput): ResultAsync<CreateTransactionOutput, DomainError> {
    const customerData = normalizeCustomer(input.customer);

    return this.products
      .findById(input.productId)
      .andThen(requireFound<Product>('Product', input.productId))
      .andThen((product) =>
        findVariant(product, input.variantId).andThen((variant) =>
          quote(product, variant, input.quantity, this.pricing),
        ),
      )
      .andThen((amounts) =>
        this.customers.upsertByEmail(customerData).map((customer) => ({ amounts, customer })),
      )
      .andThen(({ amounts, customer }) =>
        this.transactions.createPending({
          reference: this.newReference(),
          productId: input.productId,
          variantId: input.variantId,
          customerId: customer.id,
          quantity: input.quantity,
          amounts,
          delivery: toDeliveryAddress(input.delivery, customer.fullName),
        }),
      );
  }
}

const normalizeCustomer = (customer: CustomerData): CustomerData => ({
  email: customer.email.trim().toLowerCase(),
  fullName: customer.fullName.trim(),
  phoneNumber: customer.phoneNumber.trim(),
});

const toDeliveryAddress = (
  delivery: CreateTransactionInput['delivery'],
  fallbackRecipient: string,
): DeliveryAddress => ({
  recipientName: delivery.recipientName?.trim() || fallbackRecipient,
  addressLine1: delivery.addressLine1.trim(),
  addressLine2: delivery.addressLine2?.trim() || null,
  city: delivery.city.trim(),
  region: delivery.region.trim(),
  postalCode: delivery.postalCode?.trim() || null,
  country: (delivery.country ?? 'CO').toUpperCase(),
  phoneNumber: delivery.phoneNumber.trim(),
});
