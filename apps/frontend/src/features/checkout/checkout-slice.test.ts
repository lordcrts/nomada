import { CART_ITEM, makeTransaction } from '../../test/fixtures';
import {
  type CheckoutState,
  checkoutActions as a,
  checkoutReducer,
  initialCheckoutState,
} from './checkout-slice';

const reduce = (state: CheckoutState, ...actions: Parameters<typeof checkoutReducer>[1][]) =>
  actions.reduce(checkoutReducer, state);

const payment = {
  token: 'tok_1',
  brand: 'VISA' as const,
  lastFour: '4242',
  holder: 'LAURA',
  installments: 1,
};

describe('checkout slice', () => {
  it('opens the checkout and moves between steps with a direction', () => {
    let state = reduce(initialCheckoutState, a.startCheckout());
    expect(state).toMatchObject({ screen: 'checkout', checkoutStep: 'shipping' });
    state = reduce(state, a.goToStep('summary'));
    expect(state).toMatchObject({ checkoutStep: 'summary', direction: 'fwd' });
    state = reduce(state, a.goToStep('shipping'));
    expect(state.direction).toBe('back');
    state = reduce(state, a.goToStep('payment'), a.stepBack());
    expect(state.checkoutStep).toBe('shipping');
    expect(reduce(state, a.stepBack()).screen).toBe('product');
  });

  it('keeps a snapshot of the order and drops the single-use token when it finishes', () => {
    const state = reduce(
      initialCheckoutState,
      a.savePayment(payment),
      a.processingStarted(CART_ITEM),
      a.setPhase('paying'),
      a.transactionUpdated(makeTransaction()),
      a.finished({ kind: 'rejected', message: 'nope' }),
    );
    expect(state).toMatchObject({ screen: 'result', order: CART_ITEM, outcome: { kind: 'rejected' } });
    expect(state.payment?.token).toBeNull();
  });

  it('retries from the payment step with a clean payment', () => {
    const state = reduce(
      { ...initialCheckoutState, screen: 'result', payment, outcome: { kind: 'rejected', message: null } },
      a.retryPayment(),
    );
    expect(state).toMatchObject({
      screen: 'checkout',
      checkoutStep: 'payment',
      payment: null,
      outcome: null,
    });
  });

  it('goes back to the product page clearing the finished order', () => {
    const state = reduce(
      {
        ...initialCheckoutState,
        screen: 'result',
        order: CART_ITEM,
        outcome: { kind: 'approved', message: null },
      },
      a.continueShopping(),
    );
    expect(state).toMatchObject({ screen: 'product', order: null, outcome: null, transaction: null });
  });
});
