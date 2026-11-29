import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { type CartState, cartReducer, initialCartState } from '../features/cart/cart-slice';
import {
  type CheckoutState,
  checkoutReducer,
  initialCheckoutState,
} from '../features/checkout/checkout-slice';
import { checkoutApi } from '../services/api';
import { tokenizeCard } from '../services/card-tokenizer';

/** Dependencias con efectos secundarios inyectadas en los thunks (los tests las reemplazan por fakes). */
export interface ThunkExtra {
  readonly sleep: (ms: number) => Promise<void>;
  readonly tokenize: typeof tokenizeCard;
}

export const defaultExtra: ThunkExtra = {
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  tokenize: tokenizeCard,
};

const rootReducer = combineReducers({
  cart: cartReducer,
  checkout: checkoutReducer,
  [checkoutApi.reducerPath]: checkoutApi.reducer,
});

export interface StoreOptions {
  readonly cart?: Partial<CartState>;
  readonly checkout?: Partial<CheckoutState>;
  readonly extra?: Partial<ThunkExtra>;
}

export const createAppStore = ({ cart, checkout, extra }: StoreOptions = {}) =>
  configureStore({
    reducer: rootReducer,
    preloadedState:
      cart || checkout
        ? {
            cart: { ...initialCartState, ...cart },
            checkout: { ...initialCheckoutState, ...checkout },
          }
        : undefined,
    middleware: (getDefault) =>
      getDefault({ thunk: { extraArgument: { ...defaultExtra, ...extra } } }).concat(checkoutApi.middleware),
  });

export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<typeof rootReducer>;
export type AppDispatch = AppStore['dispatch'];
