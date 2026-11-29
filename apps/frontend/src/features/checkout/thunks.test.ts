import { createAppStore } from '../../app/store';
import { CardTokenizationError } from '../../services/card-tokenizer';
import { mockApi } from '../../test/api-mock';
import { CART_ITEM, SHIPPING, config, makeTransaction } from '../../test/fixtures';
import type { CartItem } from '../cart/cart-slice';
import type { CheckoutState } from './checkout-slice';
import { outcomeOf, placeOrder, resumeProcessing, reviewOrder, toCreateRequest } from './thunks';

const payment = {
  token: 'tok_1',
  brand: 'VISA' as const,
  lastFour: '4242',
  holder: 'LAURA',
  installments: 3,
};
const ready: Partial<CheckoutState> = {
  screen: 'checkout',
  checkoutStep: 'summary',
  shipping: SHIPPING,
  payment,
};
const acceptance = { acceptanceToken: 'acc', personalDataAuthToken: 'pd' };
const card = { number: '4242 4242 4242 4242', holder: 'laura gómez', expiry: '08/29', cvc: '123' };

const makeStore = (
  checkout: Partial<CheckoutState>,
  tokenize = jest.fn(),
  item: CartItem | null = CART_ITEM,
) => {
  const sleep = jest.fn(() => Promise.resolve());
  const store = createAppStore({ checkout, cart: { item }, extra: { sleep, tokenize } });
  return { store, sleep, tokenize };
};

describe('outcomeOf', () => {
  it('maps transaction statuses to outcomes', () => {
    expect(outcomeOf(makeTransaction({ status: 'APPROVED' })).kind).toBe('approved');
    expect(outcomeOf(makeTransaction({ status: 'DECLINED', statusMessage: 'x' }))).toEqual({
      kind: 'rejected',
      message: 'x',
    });
    expect(outcomeOf(makeTransaction({ status: 'PENDING' })).kind).toBe('error');
  });
});

describe('toCreateRequest', () => {
  it('builds the API payload with +57 phones and optional address line', () => {
    const { store } = makeStore(ready);
    expect(toCreateRequest(store.getState())).toEqual({
      productId: CART_ITEM.productId,
      variantId: 'sunset-40',
      quantity: 1,
      customer: { email: 'laura@correo.co', fullName: 'Laura Gómez', phoneNumber: '+573001234567' },
      delivery: {
        recipientName: 'Laura Gómez',
        addressLine1: 'Cra. 5 #37-21',
        addressLine2: 'Apto 402',
        city: 'Ibagué',
        region: 'Tolima',
        phoneNumber: '+573001234567',
        country: 'CO',
      },
    });
    const { store: noExtra } = makeStore({ ...ready, shipping: { ...SHIPPING, addressExtra: ' ' } });
    expect(toCreateRequest(noExtra.getState())?.delivery).not.toHaveProperty('addressLine2');
    expect(toCreateRequest(makeStore({}, undefined, null).store.getState())).toBeNull();
  });
});

describe('reviewOrder', () => {
  it('tokenizes the card, stores only display data + token and opens the summary', async () => {
    mockApi({ 'GET /checkout/config': () => ({ body: config }) });
    const tokenize = jest.fn().mockResolvedValue({ token: 'tok_9', brand: 'VISA', lastFour: '4242' });
    const { store } = makeStore({ ...ready, checkoutStep: 'payment', payment: null }, tokenize);

    await store.dispatch(reviewOrder({ card, installments: 6 }));

    expect(tokenize).toHaveBeenCalledWith(config.payment, card);
    const state = store.getState().checkout;
    expect(state.payment).toEqual({
      token: 'tok_9',
      brand: 'VISA',
      lastFour: '4242',
      holder: 'LAURA GÓMEZ',
      installments: 6,
    });
    expect(state.checkoutStep).toBe('summary');
    expect(JSON.stringify(state)).not.toContain('4242 4242');
  });

  it('rejects with the tokenization message', async () => {
    mockApi({ 'GET /checkout/config': () => ({ body: config }) });
    const tokenize = jest.fn().mockRejectedValue(new CardTokenizationError('Tarjeta inválida'));
    const { store } = makeStore({ ...ready, checkoutStep: 'payment' }, tokenize);
    const result = await store.dispatch(reviewOrder({ card, installments: 1 }));
    expect(result.payload).toBe('Tarjeta inválida');
  });

  it('rejects with an API message when the config cannot be loaded', async () => {
    mockApi({ 'GET /checkout/config': () => ({ status: 502, body: { error: 'PAYMENT_GATEWAY_ERROR' } }) });
    const { store } = makeStore({ ...ready, checkoutStep: 'payment' });
    const result = await store.dispatch(reviewOrder({ card, installments: 1 }));
    expect(result.payload).toContain('pasarela');
  });
});

describe('placeOrder', () => {
  it('creates the transaction, pays it, polls until final and shows the result', async () => {
    let polls = 0;
    const { calls } = mockApi({
      'POST /transactions': () => ({ status: 201, body: { transaction: makeTransaction() } }),
      'POST /transactions/tx-1/payment': () => ({ body: makeTransaction({ cardLastFour: '4242' }) }),
      'GET /transactions/tx-1': () => {
        polls++;
        return { body: { transaction: makeTransaction({ status: polls > 1 ? 'APPROVED' : 'PENDING' }) } };
      },
    });
    const { store, sleep } = makeStore(ready);

    await store.dispatch(placeOrder(acceptance));

    expect(calls.find((c) => c.key === 'POST /transactions/tx-1/payment')?.body).toEqual({
      cardToken: 'tok_1',
      installments: 3,
      acceptanceToken: 'acc',
      personalDataAuthToken: 'pd',
    });
    expect(polls).toBe(2);
    expect(sleep).toHaveBeenCalled();
    const state = store.getState().checkout;
    expect(state).toMatchObject({
      screen: 'result',
      outcome: { kind: 'approved' },
      phase: 'confirming',
      order: CART_ITEM,
    });
    expect(store.getState().cart.item).toBeNull();
    expect(state.payment?.token).toBeNull();
  });

  it('shows a declined payment', async () => {
    mockApi({
      'POST /transactions': () => ({ status: 201, body: { transaction: makeTransaction() } }),
      'POST /transactions/tx-1/payment': () => ({
        body: makeTransaction({ status: 'DECLINED', statusMessage: 'Fondos insuficientes' }),
      }),
    });
    const { store } = makeStore(ready);
    await store.dispatch(placeOrder(acceptance));
    expect(store.getState().checkout.outcome).toEqual({ kind: 'rejected', message: 'Fondos insuficientes' });
  });

  it('ends in an error when the transaction cannot be created (e.g. no stock)', async () => {
    mockApi({ 'POST /transactions': () => ({ status: 409, body: { error: 'INSUFFICIENT_STOCK' } }) });
    const { store } = makeStore(ready);
    await store.dispatch(placeOrder(acceptance));
    expect(store.getState().checkout.outcome).toMatchObject({
      kind: 'error',
      message: expect.stringContaining('unidades'),
    });
  });

  it('ends in an error when the charge never started', async () => {
    mockApi({
      'POST /transactions': () => ({ status: 201, body: { transaction: makeTransaction() } }),
      'POST /transactions/tx-1/payment': () => ({ status: 502, body: { error: 'PAYMENT_GATEWAY_ERROR' } }),
      'GET /transactions/tx-1': () => ({ body: { transaction: makeTransaction() } }),
    });
    const { store } = makeStore(ready);
    await store.dispatch(placeOrder(acceptance));
    expect(store.getState().checkout.outcome).toMatchObject({
      kind: 'error',
      message: expect.stringContaining('pasarela'),
    });
  });

  it('recovers the real status when the payment request fails after charging', async () => {
    mockApi({
      'POST /transactions': () => ({ status: 201, body: { transaction: makeTransaction() } }),
      'POST /transactions/tx-1/payment': () => ({ status: 500, body: {} }),
      'GET /transactions/tx-1': () => ({
        body: { transaction: makeTransaction({ status: 'APPROVED', cardLastFour: '4242' }) },
      }),
    });
    const { store } = makeStore(ready);
    await store.dispatch(placeOrder(acceptance));
    expect(store.getState().checkout.outcome?.kind).toBe('approved');
  });

  it('keeps the last status when polling fails and reports it as pending', async () => {
    mockApi({
      'POST /transactions': () => ({ status: 201, body: { transaction: makeTransaction() } }),
      'POST /transactions/tx-1/payment': () => ({ body: makeTransaction({ cardLastFour: '4242' }) }),
      'GET /transactions/tx-1': () => ({ status: 500, body: {} }),
    });
    const { store, sleep } = makeStore(ready);
    await store.dispatch(placeOrder(acceptance));
    expect(sleep).toHaveBeenCalledTimes(11);
    expect(store.getState().checkout.outcome?.kind).toBe('error');
  });

  it('sends the customer back to the card step without a token', async () => {
    const { fetchMock } = mockApi({});
    const { store } = makeStore({ ...ready, payment: { ...payment, token: null } });
    await store.dispatch(placeOrder(acceptance));
    expect(store.getState().checkout.checkoutStep).toBe('payment');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('resumeProcessing', () => {
  it('does nothing outside the processing screen', async () => {
    const { fetchMock } = mockApi({});
    const { store } = makeStore({ screen: 'product' });
    await store.dispatch(resumeProcessing());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('finishes with an error when no transaction was stored', async () => {
    const { store } = makeStore({ screen: 'processing' });
    await store.dispatch(resumeProcessing());
    expect(store.getState().checkout.outcome?.kind).toBe('error');
  });

  it('syncs the stored transaction after a refresh', async () => {
    mockApi({
      'GET /transactions/tx-1': () => ({ body: { transaction: makeTransaction({ status: 'APPROVED' }) } }),
    });
    const { store } = makeStore({ ...ready, screen: 'processing', transaction: makeTransaction() });
    await store.dispatch(resumeProcessing());
    expect(store.getState().checkout).toMatchObject({ screen: 'result', outcome: { kind: 'approved' } });
  });

  it('falls back to the stored transaction when the API is down', async () => {
    mockApi({ 'GET /transactions/tx-1': () => ({ status: 500, body: {} }) });
    const { store } = makeStore({
      ...ready,
      screen: 'processing',
      transaction: makeTransaction({ status: 'DECLINED' }),
    });
    await store.dispatch(resumeProcessing());
    expect(store.getState().checkout.outcome?.kind).toBe('rejected');
  });
});
