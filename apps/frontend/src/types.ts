/** Estructuras que devuelve la API de checkout (los montos son enteros en centavos). */
export interface ProductVariant {
  readonly id: string;
  readonly productId: string;
  readonly colorKey: string;
  readonly colorName: string;
  readonly colorHex: string;
  readonly size: string;
  readonly stock: number;
}

export interface Product {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly imageUrl: string;
  readonly priceInCents: number;
  readonly currency: string;
  readonly stock: number;
  readonly variants: ProductVariant[];
}

export interface CheckoutConfig {
  readonly pricing: {
    readonly baseFeeInCents: number;
    readonly deliveryFeeInCents: number;
    readonly maxUnitsPerOrder: number;
  };
  readonly payment: { readonly apiUrl: string; readonly publicKey: string };
}

export interface AcceptanceTokens {
  readonly acceptanceToken: string;
  readonly acceptancePermalink: string;
  readonly personalDataAuthToken: string;
  readonly personalDataAuthPermalink: string;
}

export type TransactionStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR';

export interface Transaction {
  readonly id: string;
  readonly reference: string;
  readonly productId: string;
  readonly variantId: string;
  readonly quantity: number;
  readonly productAmountInCents: number;
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
  readonly totalInCents: number;
  readonly currency: string;
  readonly status: TransactionStatus;
  readonly statusMessage: string | null;
  readonly cardBrand: string | null;
  readonly cardLastFour: string | null;
}

export interface CreateTransactionRequest {
  readonly productId: string;
  readonly variantId: string;
  readonly quantity: number;
  readonly customer: { email: string; fullName: string; phoneNumber: string };
  readonly delivery: {
    recipientName: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    region: string;
    phoneNumber: string;
    country: 'CO';
  };
}

export interface CreateTransactionResponse {
  readonly transaction: Transaction;
}

export interface PayTransactionRequest {
  readonly transactionId: string;
  readonly cardToken: string;
  readonly installments: number;
  readonly acceptanceToken: string;
  readonly personalDataAuthToken: string;
}

export interface TransactionDetails {
  readonly transaction: Transaction;
}

/** Cuerpo de error que produce la API (DomainError mapeado a HTTP). */
export interface ApiErrorBody {
  readonly statusCode?: number;
  readonly error?: string;
  readonly message?: string | string[];
}
