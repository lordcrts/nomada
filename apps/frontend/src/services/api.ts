import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { env } from '../config/env';
import type {
  AcceptanceTokens,
  ApiErrorBody,
  CheckoutConfig,
  CreateTransactionRequest,
  CreateTransactionResponse,
  PayTransactionRequest,
  Product,
  Transaction,
  TransactionDetails,
} from '../types';

/** Cliente RTK Query para la API de checkout: caché, flags de carga y re-fetching sin esfuerzo. */
export const checkoutApi = createApi({
  reducerPath: 'checkoutApi',
  baseQuery: fetchBaseQuery({ baseUrl: env.apiUrl }),
  tagTypes: ['Product'],
  endpoints: (build) => ({
    getProducts: build.query<Product[], void>({
      query: () => 'products',
      providesTags: ['Product'],
    }),
    getCheckoutConfig: build.query<CheckoutConfig, void>({
      query: () => 'checkout/config',
    }),
    getAcceptanceTokens: build.query<AcceptanceTokens, void>({
      query: () => 'payments/acceptance-tokens',
      // Los tokens duran poco: siempre se piden nuevos.
      keepUnusedDataFor: 0,
    }),
    createTransaction: build.mutation<CreateTransactionResponse, CreateTransactionRequest>({
      query: (body) => ({ url: 'transactions', method: 'POST', body }),
    }),
    payTransaction: build.mutation<Transaction, PayTransactionRequest>({
      query: ({ transactionId, ...body }) => ({
        url: `transactions/${transactionId}/payment`,
        method: 'POST',
        body,
      }),
      // El stock cambia después de un pago: se refresca el producto.
      invalidatesTags: ['Product'],
    }),
    getTransaction: build.query<TransactionDetails, string>({
      query: (id) => `transactions/${id}`,
      keepUnusedDataFor: 0,
    }),
  }),
});

export const { useGetProductsQuery, useGetCheckoutConfigQuery, useGetAcceptanceTokensQuery } = checkoutApi;

const MESSAGES_BY_CODE: Record<string, string> = {
  INSUFFICIENT_STOCK: 'Ya no quedan suficientes unidades de esta talla.',
  NOT_FOUND: 'No encontramos el producto o la transacción.',
  INVALID_STATE: 'Esta transacción ya fue procesada.',
  PAYMENT_GATEWAY_ERROR: 'La pasarela de pagos no responde. Intenta de nuevo en un momento.',
  VALIDATION_ERROR: 'Revisa los datos ingresados.',
};

/** Convierte cualquier error de RTK Query / fetch en un mensaje corto para el usuario. */
export const apiErrorMessage = (error: unknown): string => {
  if (typeof error === 'object' && error !== null && 'data' in error) {
    const body = (error as { data?: ApiErrorBody }).data;
    if (body?.error && MESSAGES_BY_CODE[body.error]) return MESSAGES_BY_CODE[body.error];
    if (body?.statusCode === 429) return 'Demasiados intentos. Espera un minuto e intenta de nuevo.';
  }
  if (error instanceof Error && error.message) return error.message;
  return 'No pudimos conectarnos. Revisa tu conexión e intenta de nuevo.';
};
