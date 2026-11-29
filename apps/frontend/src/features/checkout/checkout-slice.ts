import { type PayloadAction, createSlice } from '@reduxjs/toolkit';
import type { CardBrand } from '../../lib/card';
import { EMPTY_SHIPPING, type ShippingForm } from '../../lib/shipping';
import type { Transaction } from '../../types';
import type { CartItem } from '../cart/cart-slice';

/**
 * Flujo: producto -> (carrito) -> modal de checkout [envío -> pago -> backdrop de resumen]
 *        -> procesando -> resultado -> producto (con el stock actualizado).
 */
export type Screen = 'product' | 'checkout' | 'processing' | 'result';
export type CheckoutStep = 'shipping' | 'payment' | 'summary';
export type Direction = 'fwd' | 'back';
export type ProcessingPhase = 'creating' | 'paying' | 'confirming';

/** Nunca guarda el número de tarjeta ni el CVV: solo el token del proveedor y datos para mostrar. */
export interface PaymentMethod {
  readonly token: string | null;
  readonly brand: CardBrand | null;
  readonly lastFour: string;
  readonly holder: string;
  readonly installments: number;
}

export interface Outcome {
  readonly kind: 'approved' | 'rejected' | 'error';
  readonly message: string | null;
}

export interface CheckoutState {
  readonly screen: Screen;
  readonly checkoutStep: CheckoutStep;
  readonly direction: Direction;
  readonly shipping: ShippingForm;
  readonly payment: PaymentMethod | null;
  /** Copia de la línea del carrito que se está pagando (el carrito se vacía al aprobarse). */
  readonly order: CartItem | null;
  readonly transaction: Transaction | null;
  readonly phase: ProcessingPhase;
  readonly outcome: Outcome | null;
}

export const initialCheckoutState: CheckoutState = {
  screen: 'product',
  checkoutStep: 'shipping',
  direction: 'fwd',
  shipping: EMPTY_SHIPPING,
  payment: null,
  order: null,
  transaction: null,
  phase: 'creating',
  outcome: null,
};

const STEP_ORDER: CheckoutStep[] = ['shipping', 'payment', 'summary'];

const checkoutSlice = createSlice({
  name: 'checkout',
  initialState: initialCheckoutState,
  reducers: {
    startCheckout(state) {
      state.screen = 'checkout';
      state.checkoutStep = 'shipping';
      state.direction = 'fwd';
    },
    goToStep(state, action: PayloadAction<CheckoutStep>) {
      const from = STEP_ORDER.indexOf(state.checkoutStep);
      const to = STEP_ORDER.indexOf(action.payload);
      state.direction = to >= from ? 'fwd' : 'back';
      state.checkoutStep = action.payload;
    },
    stepBack(state) {
      const index = STEP_ORDER.indexOf(state.checkoutStep);
      state.direction = 'back';
      if (index === 0) state.screen = 'product';
      else state.checkoutStep = STEP_ORDER[index - 1];
    },
    saveShipping(state, action: PayloadAction<ShippingForm>) {
      state.shipping = action.payload;
    },
    savePayment(state, action: PayloadAction<PaymentMethod>) {
      state.payment = action.payload;
    },
    processingStarted(state, action: PayloadAction<CartItem>) {
      state.screen = 'processing';
      state.phase = 'creating';
      state.order = action.payload;
      state.transaction = null;
      state.outcome = null;
    },
    setPhase(state, action: PayloadAction<ProcessingPhase>) {
      state.phase = action.payload;
    },
    transactionUpdated(state, action: PayloadAction<Transaction>) {
      state.transaction = action.payload;
    },
    finished(state, action: PayloadAction<Outcome>) {
      state.outcome = action.payload;
      state.screen = 'result';
      // El token es de un solo uso: un nuevo intento necesita la tarjeta otra vez.
      if (state.payment) state.payment.token = null;
    },
    /** Vuelve al paso de pago para probar otra tarjeta (se creará una nueva transacción). */
    retryPayment(state) {
      state.screen = 'checkout';
      state.checkoutStep = 'payment';
      state.direction = 'back';
      state.payment = null;
      state.transaction = null;
      state.outcome = null;
    },
    /** Vuelve a la página de producto (el carrito ya se vació si el pago fue aprobado). */
    continueShopping(state) {
      state.screen = 'product';
      state.checkoutStep = 'shipping';
      state.direction = 'back';
      state.payment = null;
      state.order = null;
      state.transaction = null;
      state.outcome = null;
    },
  },
});

export const checkoutActions = checkoutSlice.actions;
export const checkoutReducer = checkoutSlice.reducer;
