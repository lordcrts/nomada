export const TransactionStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  DECLINED: 'DECLINED',
  VOIDED: 'VOIDED',
  ERROR: 'ERROR',
} as const;

export type TransactionStatus = (typeof TransactionStatus)[keyof typeof TransactionStatus];

/** Estados que rechazan la compra (sin movimiento de stock, entrega cancelada). */
export type RejectedTransactionStatus = Exclude<TransactionStatus, 'PENDING' | 'APPROVED'>;

export interface CheckoutAmounts {
  readonly productAmountInCents: number;
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
  readonly totalInCents: number;
  readonly currency: string;
}

export interface Transaction extends CheckoutAmounts {
  readonly id: string;
  readonly reference: string;
  readonly productId: string;
  readonly variantId: string;
  readonly customerId: string;
  readonly quantity: number;
  readonly status: TransactionStatus;
  readonly statusMessage: string | null;
  readonly providerTransactionId: string | null;
  readonly cardBrand: string | null;
  readonly cardLastFour: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export const isFinalStatus = (status: TransactionStatus): boolean => status !== TransactionStatus.PENDING;

export const isRejectedStatus = (status: TransactionStatus): status is RejectedTransactionStatus =>
  status === TransactionStatus.DECLINED ||
  status === TransactionStatus.VOIDED ||
  status === TransactionStatus.ERROR;
