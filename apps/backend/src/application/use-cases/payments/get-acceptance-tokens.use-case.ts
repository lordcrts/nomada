import { ResultAsync } from 'neverthrow';
import { DomainError } from '../../../domain/errors/domain-error';
import { AcceptanceTokens, PaymentGateway } from '../../../domain/ports/payment-gateway';

/** Tokens de aceptación de términos y de tratamiento de datos personales que el cliente debe aceptar antes de pagar. */
export class GetAcceptanceTokensUseCase {
  constructor(private readonly gateway: PaymentGateway) {}

  execute(): ResultAsync<AcceptanceTokens, DomainError> {
    return this.gateway.getAcceptanceTokens();
  }
}
