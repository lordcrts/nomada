import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { PaymentProviderConfig } from '../config/app-config';
import { HttpPaymentGateway, integritySignature, toPaymentResult } from './http-payment-gateway';

const config: PaymentProviderConfig = {
  apiUrl: 'https://sandbox.example.com/v1',
  publicKey: 'pub_test_key',
  privateKey: 'prv_test_key',
  integritySecret: 'integrity_secret',
  timeoutMs: 5000,
};

const jsonResponse = (status: number, body: unknown) =>
  ({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) }) as Response;

const providerTx = {
  id: 'prov-123',
  status: 'APPROVED',
  status_message: null,
  payment_method: { extra: { brand: 'VISA', last_four: '4242' } },
};

describe('HttpPaymentGateway', () => {
  let http: jest.Mock;
  let gateway: HttpPaymentGateway;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  beforeEach(() => {
    http = jest.fn();
    gateway = new HttpPaymentGateway(config, http);
  });

  it('integritySignature = sha256(reference + amount + currency + secret)', () => {
    const expected = createHash('sha256').update('REF1100COPsecret').digest('hex');
    expect(integritySignature('REF1', 100, 'COP', 'secret')).toBe(expected);
  });

  it('toPaymentResult maps unknown statuses to PENDING and missing card info to null', () => {
    expect(toPaymentResult({ id: 'x', status: 'WEIRD' })).toEqual({
      providerTransactionId: 'x',
      status: 'PENDING',
      statusMessage: null,
      cardBrand: null,
      cardLastFour: null,
    });
  });

  it('fetches acceptance tokens from the merchant endpoint (public, no auth header)', async () => {
    http.mockResolvedValue(
      jsonResponse(200, {
        data: {
          presigned_acceptance: { acceptance_token: 'acc', permalink: 'https://t/terms' },
          presigned_personal_data_auth: { acceptance_token: 'pd', permalink: 'https://t/data' },
        },
      }),
    );

    const result = await gateway.getAcceptanceTokens();

    expect(result._unsafeUnwrap()).toEqual({
      acceptanceToken: 'acc',
      acceptancePermalink: 'https://t/terms',
      personalDataAuthToken: 'pd',
      personalDataAuthPermalink: 'https://t/data',
    });
    const [url, init] = http.mock.calls[0];
    expect(url).toBe('https://sandbox.example.com/v1/merchants/pub_test_key');
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBeUndefined();
  });

  it('creates a signed card transaction with the private key', async () => {
    http.mockResolvedValue(jsonResponse(201, { data: { ...providerTx, status: 'PENDING' } }));

    const result = await gateway.createCardPayment({
      reference: 'REF1',
      amountInCents: 11300000,
      currency: 'COP',
      customerEmail: 'jane@example.com',
      cardToken: 'tok_123',
      installments: 2,
      acceptanceToken: 'acc',
      personalDataAuthToken: 'pd',
    });

    expect(result._unsafeUnwrap()).toMatchObject({ providerTransactionId: 'prov-123', status: 'PENDING' });
    const [url, init] = http.mock.calls[0];
    expect(url).toBe('https://sandbox.example.com/v1/transactions');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer prv_test_key',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(init.body)).toEqual({
      acceptance_token: 'acc',
      accept_personal_auth: 'pd',
      amount_in_cents: 11300000,
      currency: 'COP',
      customer_email: 'jane@example.com',
      reference: 'REF1',
      signature: integritySignature('REF1', 11300000, 'COP', 'integrity_secret'),
      payment_method: { type: 'CARD', token: 'tok_123', installments: 2 },
    });
  });

  it('gets a transaction status with card info', async () => {
    http.mockResolvedValue(jsonResponse(200, { data: providerTx }));
    const result = await gateway.getPayment('prov/123');
    expect(result._unsafeUnwrap()).toEqual({
      providerTransactionId: 'prov-123',
      status: 'APPROVED',
      statusMessage: null,
      cardBrand: 'VISA',
      cardLastFour: '4242',
    });
    expect(http.mock.calls[0][0]).toBe('https://sandbox.example.com/v1/transactions/prov%2F123');
  });

  it('maps provider 422 to VALIDATION_ERROR with provider messages', async () => {
    http.mockResolvedValue(
      jsonResponse(422, { error: { type: 'INPUT_VALIDATION_ERROR', messages: { token: ['invalid'] } } }),
    );
    const result = await gateway.getPayment('x');
    expect(result._unsafeUnwrapErr()).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: { provider: { token: ['invalid'] } },
    });
  });

  it('maps a validation error type with reason only', async () => {
    http.mockResolvedValue(jsonResponse(400, { error: { type: 'INPUT_VALIDATION_ERROR', reason: 'bad' } }));
    expect((await gateway.getPayment('x'))._unsafeUnwrapErr().details).toEqual({ provider: 'bad' });
  });

  it('maps 422 without error body', async () => {
    http.mockResolvedValue(jsonResponse(422, {}));
    expect((await gateway.getPayment('x'))._unsafeUnwrapErr().details).toEqual({ provider: null });
  });

  it('maps other provider errors to PAYMENT_GATEWAY_ERROR', async () => {
    http.mockResolvedValue(jsonResponse(500, { error: { type: 'INTERNAL' } }));
    expect((await gateway.getPayment('x'))._unsafeUnwrapErr()).toMatchObject({
      code: 'PAYMENT_GATEWAY_ERROR',
      message: expect.stringContaining('500'),
    });
  });

  it('treats a 2xx response without data as an error', async () => {
    http.mockResolvedValue(jsonResponse(200, {}));
    expect((await gateway.getPayment('x'))._unsafeUnwrapErr().code).toBe('PAYMENT_GATEWAY_ERROR');
  });

  it('maps network failures/timeouts to PAYMENT_GATEWAY_ERROR', async () => {
    http.mockRejectedValue(new Error('ETIMEDOUT'));
    expect((await gateway.getAcceptanceTokens())._unsafeUnwrapErr().code).toBe('PAYMENT_GATEWAY_ERROR');
  });

  it('maps invalid JSON responses to PAYMENT_GATEWAY_ERROR', async () => {
    http.mockResolvedValue({ ok: true, status: 200, json: () => Promise.reject(new Error('bad json')) });
    expect((await gateway.getPayment('x'))._unsafeUnwrapErr().message).toMatch(/invalid response/);
  });
});
