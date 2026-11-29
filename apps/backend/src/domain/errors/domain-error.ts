export type DomainErrorCode =
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'INSUFFICIENT_STOCK'
  | 'INVALID_STATE'
  | 'PAYMENT_GATEWAY_ERROR'
  | 'PERSISTENCE_ERROR';

export interface DomainError {
  readonly code: DomainErrorCode;
  readonly message: string;
  readonly details?: Record<string, unknown>;
}

const make =
  (code: DomainErrorCode) =>
  (message: string, details?: Record<string, unknown>): DomainError => ({
    code,
    message,
    ...(details ? { details } : {}),
  });

export const DomainErrors = {
  notFound: (entity: string, id: string): DomainError =>
    make('NOT_FOUND')(`${entity} ${id} was not found`, { entity, id }),
  validation: make('VALIDATION_ERROR'),
  insufficientStock: (variantId: string, requested: number, available: number): DomainError =>
    make('INSUFFICIENT_STOCK')(`Only ${available} unit(s) available`, {
      variantId,
      requested,
      available,
    }),
  invalidState: make('INVALID_STATE'),
  paymentGateway: make('PAYMENT_GATEWAY_ERROR'),
  persistence: make('PERSISTENCE_ERROR'),
};
