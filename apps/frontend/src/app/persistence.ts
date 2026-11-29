import { type CartState, initialCartState } from '../features/cart/cart-slice';
import { type CheckoutState, initialCheckoutState } from '../features/checkout/checkout-slice';

export const STORAGE_KEY = 'nomada-checkout:v2';

/** Los slices que sobreviven a una recarga de la página. */
export interface PersistedState {
  readonly cart: CartState;
  readonly checkout: CheckoutState;
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

const browserStorage = (): StorageLike | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

/**
 * Deja un estado persistido listo para reanudarse de forma segura:
 *  - el token de la tarjeta nunca se guarda (es de un solo uso y sensible)
 *  - el resumen necesita un token, así que vuelve al paso de pago
 *  - el drawer del carrito arranca cerrado
 */
export const sanitize = ({ cart, checkout }: PersistedState): PersistedState => {
  const needsCard = checkout.screen === 'checkout' && checkout.checkoutStep === 'summary';
  return {
    cart: { ...cart, open: false },
    checkout: {
      ...checkout,
      payment: checkout.payment ? { ...checkout.payment, token: null } : null,
      checkoutStep: needsCard ? 'payment' : checkout.checkoutStep,
    },
  };
};

export const loadState = (storage: StorageLike | null = browserStorage()): PersistedState | undefined => {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Partial<PersistedState> | null;
    if (!parsed?.checkout?.screen || !parsed.cart) return undefined;
    return sanitize({
      cart: { ...initialCartState, ...parsed.cart },
      checkout: { ...initialCheckoutState, ...parsed.checkout },
    });
  } catch {
    return undefined;
  }
};

export const saveState = (state: PersistedState, storage: StorageLike | null = browserStorage()): void => {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(sanitize(state)));
  } catch {
    // Modo privado / cuota excedida: la persistencia es una comodidad, nunca un requisito.
  }
};
