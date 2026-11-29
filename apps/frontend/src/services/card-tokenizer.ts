import { type CardBrand, type CardInput, detectBrand, onlyDigits, parseExpiry } from '../lib/card';
import type { CheckoutConfig } from '../types';

export interface CardToken {
  readonly token: string;
  readonly brand: CardBrand | null;
  readonly lastFour: string;
}

interface TokenResponse {
  data?: { id?: string; brand?: string; last_four?: string };
}

export class CardTokenizationError extends Error {}

/**
 * Tokeniza la tarjeta directamente con el proveedor de pagos usando la llave PÚBLICA.
 * Los datos crudos de la tarjeta van solo navegador -> proveedor; nuestra API recibe únicamente el token.
 */
export const tokenizeCard = async (
  payment: CheckoutConfig['payment'],
  card: CardInput,
  fetchFn: typeof fetch = fetch,
): Promise<CardToken> => {
  const expiry = parseExpiry(card.expiry);
  if (!expiry) throw new CardTokenizationError('Fecha de vencimiento no válida.');

  let response: Response;
  try {
    response = await fetchFn(`${payment.apiUrl}/tokens/cards`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${payment.publicKey}`,
      },
      body: JSON.stringify({
        number: onlyDigits(card.number),
        cvc: onlyDigits(card.cvc),
        exp_month: expiry.month,
        exp_year: expiry.year,
        card_holder: card.holder.trim(),
      }),
    });
  } catch {
    throw new CardTokenizationError('No pudimos conectarnos con la pasarela. Intenta de nuevo.');
  }

  const body = (await response.json().catch(() => ({}))) as TokenResponse;
  const token = body.data?.id;
  if (!response.ok || !token) {
    throw new CardTokenizationError('No pudimos validar tu tarjeta. Revisa los datos e intenta de nuevo.');
  }

  const digits = onlyDigits(card.number);
  const brand = body.data?.brand?.toUpperCase();
  return {
    token,
    brand: brand === 'VISA' || brand === 'MASTERCARD' ? brand : detectBrand(digits),
    lastFour: body.data?.last_four ?? digits.slice(-4),
  };
};
