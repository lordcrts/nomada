import { config } from '../test/fixtures';
import { apiErrorMessage } from './api';
import { CardTokenizationError, tokenizeCard } from './card-tokenizer';

const card = { number: '4242 4242 4242 4242', holder: ' laura gómez ', expiry: '08/29', cvc: '123' };

const respond = (status: number, body: unknown) =>
  jest.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe('tokenizeCard', () => {
  it('sends the card to the provider with the public key and returns the token', async () => {
    const fetchFn = respond(201, { data: { id: 'tok_test_1', brand: 'VISA', last_four: '4242' } });

    const result = await tokenizeCard(config.payment, card, fetchFn);

    expect(result).toEqual({ token: 'tok_test_1', brand: 'VISA', lastFour: '4242' });
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('https://sandbox.test/v1/tokens/cards');
    expect(init.headers.Authorization).toBe('Bearer pub_test_123');
    expect(JSON.parse(init.body)).toEqual({
      number: '4242424242424242',
      cvc: '123',
      exp_month: '08',
      exp_year: '29',
      card_holder: 'laura gómez',
    });
  });

  it('falls back to local brand detection and digits', async () => {
    const fetchFn = respond(201, { data: { id: 'tok_2', brand: 'AMEX' } });
    expect(await tokenizeCard(config.payment, { ...card, number: '5555555555554444' }, fetchFn)).toEqual({
      token: 'tok_2',
      brand: 'MASTERCARD',
      lastFour: '4444',
    });
  });

  it('fails with a friendly error when the provider rejects the card', async () => {
    await expect(tokenizeCard(config.payment, card, respond(422, { error: {} }))).rejects.toThrow(
      'No pudimos validar tu tarjeta',
    );
  });

  it('fails when the provider is unreachable or the body is not JSON', async () => {
    const offline = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(tokenizeCard(config.payment, card, offline)).rejects.toBeInstanceOf(CardTokenizationError);
    const html = jest.fn().mockResolvedValue(new Response('<html>', { status: 200 }));
    await expect(tokenizeCard(config.payment, card, html)).rejects.toBeInstanceOf(CardTokenizationError);
  });

  it('rejects malformed expiry dates before calling the provider', async () => {
    const fetchFn = jest.fn();
    await expect(tokenizeCard(config.payment, { ...card, expiry: '829' }, fetchFn)).rejects.toThrow(
      'vencimiento',
    );
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe('apiErrorMessage', () => {
  it('maps API error codes to messages', () => {
    expect(apiErrorMessage({ status: 409, data: { error: 'INSUFFICIENT_STOCK' } })).toContain('unidades');
    expect(apiErrorMessage({ status: 502, data: { error: 'PAYMENT_GATEWAY_ERROR' } })).toContain('pasarela');
    expect(apiErrorMessage({ status: 429, data: { statusCode: 429 } })).toContain('Demasiados');
  });

  it('falls back to the error message or a connection message', () => {
    expect(apiErrorMessage(new Error('boom'))).toBe('boom');
    expect(apiErrorMessage({ status: 'FETCH_ERROR', data: undefined })).toContain('conectarnos');
    expect(apiErrorMessage(null)).toContain('conectarnos');
  });
});
