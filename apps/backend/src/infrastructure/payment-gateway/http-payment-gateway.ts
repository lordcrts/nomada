import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { ResultAsync, errAsync, okAsync } from 'neverthrow';
import { DomainError, DomainErrors } from '../../domain/errors/domain-error';
import { TransactionStatus } from '../../domain/models/transaction';
import {
  AcceptanceTokens,
  CardPaymentRequest,
  PaymentGateway,
  PaymentResult,
} from '../../domain/ports/payment-gateway';
import { PaymentProviderConfig } from '../config/app-config';

type FetchFn = typeof fetch;

interface ProviderTransaction {
  id: string;
  status: string;
  status_message?: string | null;
  payment_method?: { extra?: { brand?: string; last_four?: string } };
}

interface ProviderMerchant {
  presigned_acceptance: { acceptance_token: string; permalink: string };
  presigned_personal_data_auth: { acceptance_token: string; permalink: string };
}

interface ProviderErrorBody {
  error?: { type?: string; reason?: string; messages?: Record<string, unknown> };
}

const KNOWN_STATUSES = new Set<string>(Object.values(TransactionStatus));

/** Firma de integridad exigida por el proveedor: SHA256(referencia + monto + moneda + secreto). */
export const integritySignature = (
  reference: string,
  amountInCents: number,
  currency: string,
  secret: string,
): string => createHash('sha256').update(`${reference}${amountInCents}${currency}${secret}`).digest('hex');

export const toPaymentResult = (data: ProviderTransaction): PaymentResult => ({
  providerTransactionId: data.id,
  status: KNOWN_STATUSES.has(data.status) ? (data.status as TransactionStatus) : TransactionStatus.PENDING,
  statusMessage: data.status_message ?? null,
  cardBrand: data.payment_method?.extra?.brand ?? null,
  cardLastFour: data.payment_method?.extra?.last_four ?? null,
});

/**
 * Adaptador secundario para la API REST del proveedor de pagos con tarjeta (sandbox/UAT).
 * Los datos de la tarjeta se tokenizan en el navegador con la llave pública; este adaptador
 * solo recibe el token, así que el PAN/CVC nunca pasan por nuestro backend.
 */
export class HttpPaymentGateway implements PaymentGateway {
  private readonly logger = new Logger(HttpPaymentGateway.name);

  constructor(
    private readonly config: PaymentProviderConfig,
    private readonly http: FetchFn = fetch,
  ) {}

  getAcceptanceTokens(): ResultAsync<AcceptanceTokens, DomainError> {
    return this.request<ProviderMerchant>('GET', `/merchants/${this.config.publicKey}`).map((data) => ({
      acceptanceToken: data.presigned_acceptance.acceptance_token,
      acceptancePermalink: data.presigned_acceptance.permalink,
      personalDataAuthToken: data.presigned_personal_data_auth.acceptance_token,
      personalDataAuthPermalink: data.presigned_personal_data_auth.permalink,
    }));
  }

  createCardPayment(request: CardPaymentRequest): ResultAsync<PaymentResult, DomainError> {
    const body = {
      acceptance_token: request.acceptanceToken,
      accept_personal_auth: request.personalDataAuthToken,
      amount_in_cents: request.amountInCents,
      currency: request.currency,
      customer_email: request.customerEmail,
      reference: request.reference,
      signature: integritySignature(
        request.reference,
        request.amountInCents,
        request.currency,
        this.config.integritySecret,
      ),
      payment_method: {
        type: 'CARD',
        token: request.cardToken,
        installments: request.installments,
      },
    };
    return this.request<ProviderTransaction>('POST', '/transactions', body, true).map(toPaymentResult);
  }

  getPayment(providerTransactionId: string): ResultAsync<PaymentResult, DomainError> {
    return this.request<ProviderTransaction>(
      'GET',
      `/transactions/${encodeURIComponent(providerTransactionId)}`,
      undefined,
      true,
    ).map(toPaymentResult);
  }

  private request<T>(
    method: 'GET' | 'POST',
    path: string,
    body?: unknown,
    authenticated = false,
  ): ResultAsync<T, DomainError> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (authenticated) headers.Authorization = `Bearer ${this.config.privateKey}`;

    return ResultAsync.fromPromise(
      this.http(`${this.config.apiUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      }),
      (error) => {
        this.logger.error(`${method} ${path} network failure: ${(error as Error).message}`);
        return DomainErrors.paymentGateway('Payment provider is unavailable, try again later');
      },
    ).andThen((response) => this.parse<T>(response, method, path));
  }

  private parse<T>(response: Response, method: string, path: string): ResultAsync<T, DomainError> {
    return ResultAsync.fromPromise(response.json() as Promise<{ data?: T } & ProviderErrorBody>, () =>
      DomainErrors.paymentGateway('Payment provider returned an invalid response'),
    ).andThen((json) => {
      if (response.ok && json.data !== undefined) return okAsync(json.data);

      // Solo se registra el tipo/estado del error: los cuerpos de las peticiones pueden llevar tokens.
      this.logger.warn(`${method} ${path} -> ${response.status} ${json.error?.type ?? ''}`);
      if (response.status === 422 || json.error?.type === 'INPUT_VALIDATION_ERROR') {
        return errAsync(
          DomainErrors.validation('Payment data was rejected by the provider', {
            provider: json.error?.messages ?? json.error?.reason ?? null,
          }),
        );
      }
      return errAsync(
        DomainErrors.paymentGateway(`Payment provider responded with status ${response.status}`),
      );
    });
  }
}
