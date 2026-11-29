import { createAsyncThunk } from '@reduxjs/toolkit';
import type { RootState, ThunkExtra } from '../../app/store';
import type { CardInput } from '../../lib/card';
import { CardTokenizationError } from '../../services/card-tokenizer';
import { apiErrorMessage, checkoutApi } from '../../services/api';
import type { CreateTransactionRequest, Transaction } from '../../types';
import { type Outcome, checkoutActions } from './checkout-slice';

type ThunkConfig = { state: RootState; extra: ThunkExtra; rejectValue: string };

export const POLL_ATTEMPTS = 10;
export const POLL_INTERVAL_MS = 2000;
export const CONFIRM_PAUSE_MS = 700;

export const outcomeOf = (tx: Transaction): Outcome => {
  switch (tx.status) {
    case 'APPROVED':
      return { kind: 'approved', message: null };
    case 'PENDING':
      return {
        kind: 'error',
        message: 'Tu banco aún está verificando el pago. Te avisaremos por correo cuando termine.',
      };
    default:
      return { kind: 'rejected', message: tx.statusMessage };
  }
};

/** Paso 2 -> 3: tokeniza la tarjeta con el proveedor y abre el resumen. */
export const reviewOrder = createAsyncThunk<void, { card: CardInput; installments: number }, ThunkConfig>(
  'checkout/reviewOrder',
  async ({ card, installments }, { dispatch, extra, rejectWithValue }) => {
    const request = dispatch(checkoutApi.endpoints.getCheckoutConfig.initiate());
    try {
      const config = await request.unwrap();
      const { token, brand, lastFour } = await extra.tokenize(config.payment, card);
      dispatch(
        checkoutActions.savePayment({
          token,
          brand,
          lastFour,
          holder: card.holder.trim().toUpperCase(),
          installments,
        }),
      );
      dispatch(checkoutActions.goToStep('summary'));
    } catch (error) {
      return rejectWithValue(error instanceof CardTokenizationError ? error.message : apiErrorMessage(error));
    } finally {
      request.unsubscribe();
    }
  },
);

const fetchTransaction = (id: string) =>
  checkoutApi.endpoints.getTransaction.initiate(id, { forceRefetch: true, subscribe: false });

type LoadTransaction = (id: string) => Promise<Transaction>;

/** Consulta GET /transactions/:id (que se sincroniza con el proveedor) hasta obtener un estado final. */
const waitForFinal = async (
  tx: Transaction,
  load: LoadTransaction,
  sleep: ThunkExtra['sleep'],
): Promise<Transaction> => {
  let current = tx;
  for (let attempt = 0; current.status === 'PENDING' && attempt < POLL_ATTEMPTS; attempt++) {
    await sleep(POLL_INTERVAL_MS);
    try {
      current = await load(current.id);
    } catch {
      // Conserva el último estado conocido y vuelve a intentar.
    }
  }
  return current;
};

export const toCreateRequest = (state: RootState): CreateTransactionRequest | null => {
  const cart = state.cart.item;
  const { shipping } = state.checkout;
  if (!cart) return null;
  const phoneNumber = `+57${shipping.phone}`;
  return {
    productId: cart.productId,
    variantId: cart.variantId,
    quantity: cart.quantity,
    customer: { email: shipping.email.trim(), fullName: shipping.fullName.trim(), phoneNumber },
    delivery: {
      recipientName: shipping.fullName.trim(),
      addressLine1: shipping.address.trim(),
      ...(shipping.addressExtra.trim() ? { addressLine2: shipping.addressExtra.trim() } : {}),
      city: shipping.city.trim(),
      region: shipping.region,
      phoneNumber,
      country: 'CO',
    },
  };
};

/**
 * Paso 3 -> 4: crea la transacción PENDING, la paga con el token de la tarjeta y
 * espera el estado final (APPROVED / DECLINED / ERROR).
 */
export const placeOrder = createAsyncThunk<
  void,
  { acceptanceToken: string; personalDataAuthToken: string },
  ThunkConfig
>('checkout/placeOrder', async (acceptance, { dispatch, getState, extra }) => {
  const load: LoadTransaction = async (id) => (await dispatch(fetchTransaction(id)).unwrap()).transaction;
  const state = getState();
  const body = toCreateRequest(state);
  const payment = state.checkout.payment;
  const item = state.cart.item;
  if (!body || !item || !payment?.token) {
    dispatch(checkoutActions.goToStep('payment'));
    return;
  }

  dispatch(checkoutActions.processingStarted(item));

  let tx: Transaction;
  try {
    tx = (await dispatch(checkoutApi.endpoints.createTransaction.initiate(body)).unwrap()).transaction;
    dispatch(checkoutActions.transactionUpdated(tx));
  } catch (error) {
    dispatch(checkoutActions.finished({ kind: 'error', message: apiErrorMessage(error) }));
    return;
  }

  dispatch(checkoutActions.setPhase('paying'));
  try {
    tx = await dispatch(
      checkoutApi.endpoints.payTransaction.initiate({
        transactionId: tx.id,
        cardToken: payment.token,
        installments: payment.installments,
        ...acceptance,
      }),
    ).unwrap();
  } catch (error) {
    // El cobro puede seguir en curso (p. ej. un timeout): se confía en el estado guardado.
    try {
      tx = await load(tx.id);
    } catch {
      /* se conserva tx */
    }
    if (tx.status === 'PENDING' && !tx.cardLastFour) {
      dispatch(checkoutActions.finished({ kind: 'error', message: apiErrorMessage(error) }));
      return;
    }
  }
  dispatch(checkoutActions.transactionUpdated(tx));

  tx = await waitForFinal(tx, load, extra.sleep);
  dispatch(checkoutActions.transactionUpdated(tx));
  dispatch(checkoutActions.setPhase('confirming'));
  await extra.sleep(CONFIRM_PAUSE_MS);
  dispatch(checkoutActions.finished(outcomeOf(tx)));
});

/** Tras recargar la página en medio de un pago: recupera el estado final. */
export const resumeProcessing = createAsyncThunk<void, void, ThunkConfig>(
  'checkout/resumeProcessing',
  async (_, { dispatch, getState, extra }) => {
    const load: LoadTransaction = async (id) => (await dispatch(fetchTransaction(id)).unwrap()).transaction;
    const { screen, transaction } = getState().checkout;
    if (screen !== 'processing') return;
    if (!transaction) {
      dispatch(
        checkoutActions.finished({
          kind: 'error',
          message: 'El proceso se interrumpió antes de cobrar. Intenta de nuevo.',
        }),
      );
      return;
    }
    dispatch(checkoutActions.setPhase('paying'));
    let tx = transaction;
    try {
      tx = await load(tx.id);
    } catch {
      /* se conserva el guardado */
    }
    tx = await waitForFinal(tx, load, extra.sleep);
    dispatch(checkoutActions.transactionUpdated(tx));
    dispatch(checkoutActions.finished(outcomeOf(tx)));
  },
);
