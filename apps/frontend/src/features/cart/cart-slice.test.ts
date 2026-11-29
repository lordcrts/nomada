import { CART_ITEM } from '../../test/fixtures';
import { checkoutActions } from '../checkout/checkout-slice';
import { type CartState, cartActions as a, cartReducer, initialCartState } from './cart-slice';

const reduce = (state: CartState, ...actions: Parameters<typeof cartReducer>[1][]) =>
  actions.reduce(cartReducer, state);

describe('cart slice', () => {
  it('resets size and quantity when the color changes', () => {
    const state = reduce(initialCartState, a.selectSize('41'), a.setQuantity(3), a.selectColor('ocean'));
    expect(state.selection).toEqual({ colorKey: 'ocean', size: null, quantity: 1 });
    expect(reduce(initialCartState, a.setQuantity(0)).selection.quantity).toBe(1);
  });

  it('accumulates units of the same variant up to the limit and replaces other variants', () => {
    let state = reduce(initialCartState, a.add({ item: CART_ITEM, maxUnits: 2 }));
    state = reduce(state, a.add({ item: CART_ITEM, maxUnits: 2 }), a.add({ item: CART_ITEM, maxUnits: 2 }));
    expect(state.item?.quantity).toBe(2);
    state = reduce(state, a.add({ item: { ...CART_ITEM, variantId: 'ocean-41', size: '41' }, maxUnits: 5 }));
    expect(state.item).toMatchObject({ variantId: 'ocean-41', quantity: 1 });
  });

  it('updates and removes the cart line', () => {
    let state = reduce(initialCartState, a.setItemQuantity(3));
    expect(state.item).toBeNull();
    state = reduce(state, a.add({ item: CART_ITEM, maxUnits: 5 }), a.setItemQuantity(3));
    expect(state.item?.quantity).toBe(3);
    expect(reduce(state, a.setItemQuantity(0)).item).toBeNull();
  });

  it('opens, closes and closes when the checkout starts', () => {
    const open = reduce(initialCartState, a.open());
    expect(open.open).toBe(true);
    expect(reduce(open, a.close()).open).toBe(false);
    expect(reduce(open, checkoutActions.startCheckout()).open).toBe(false);
  });

  it('empties the cart only when a payment is approved', () => {
    const full = reduce(initialCartState, a.add({ item: CART_ITEM, maxUnits: 5 }), a.selectSize('40'));
    const approved = reduce(full, checkoutActions.finished({ kind: 'approved', message: null }));
    expect(approved.item).toBeNull();
    expect(approved.selection.size).toBeNull();
    const rejected = reduce(full, checkoutActions.finished({ kind: 'rejected', message: 'x' }));
    expect(rejected.item).not.toBeNull();
  });
});
