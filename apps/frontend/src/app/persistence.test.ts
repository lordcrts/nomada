import { initialCartState } from '../features/cart/cart-slice';
import { initialCheckoutState } from '../features/checkout/checkout-slice';
import { CART_ITEM } from '../test/fixtures';
import { STORAGE_KEY, loadState, sanitize, saveState } from './persistence';

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    data,
  };
};

const payment = {
  token: 'tok_secret',
  brand: 'VISA' as const,
  lastFour: '4242',
  holder: 'LAURA',
  installments: 1,
};
const state = {
  cart: { ...initialCartState, item: CART_ITEM, open: true },
  checkout: { ...initialCheckoutState, payment },
};

describe('persistence', () => {
  it('never writes the card token and stores the cart closed', () => {
    const storage = memory();
    saveState(state, storage);
    const raw = storage.data.get(STORAGE_KEY) as string;
    expect(raw).not.toContain('tok_secret');
    expect(JSON.parse(raw)).toMatchObject({
      cart: { open: false, item: { variantId: 'sunset-40' } },
      checkout: { payment: { token: null, lastFour: '4242' } },
    });
  });

  it('round-trips the state and resumes the summary at the payment step', () => {
    const storage = memory();
    saveState(
      { ...state, checkout: { ...state.checkout, screen: 'checkout', checkoutStep: 'summary' } },
      storage,
    );
    const loaded = loadState(storage);
    expect(loaded?.checkout).toMatchObject({ screen: 'checkout', checkoutStep: 'payment' });
    expect(loaded?.cart.item).toEqual(CART_ITEM);
  });

  it('ignores missing, corrupt or incomplete data', () => {
    const storage = memory();
    expect(loadState(storage)).toBeUndefined();
    storage.setItem(STORAGE_KEY, '{not json');
    expect(loadState(storage)).toBeUndefined();
    storage.setItem(STORAGE_KEY, '{"checkout":{"screen":"product"}}');
    expect(loadState(storage)).toBeUndefined();
    storage.setItem(STORAGE_KEY, 'null');
    expect(loadState(storage)).toBeUndefined();
    expect(loadState(null)).toBeUndefined();
  });

  it('survives a storage that throws', () => {
    const broken = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(loadState(broken)).toBeUndefined();
    expect(() => saveState(state, broken)).not.toThrow();
  });

  it('uses window.localStorage by default', () => {
    saveState({ ...state, checkout: { ...state.checkout, screen: 'result' } });
    expect(loadState()?.checkout.screen).toBe('result');
  });

  it('sanitize keeps other steps untouched', () => {
    const clean = sanitize({
      cart: initialCartState,
      checkout: { ...initialCheckoutState, screen: 'checkout', checkoutStep: 'shipping' },
    });
    expect(clean.checkout.checkoutStep).toBe('shipping');
    expect(clean.checkout.payment).toBeNull();
  });
});
