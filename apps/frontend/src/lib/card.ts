export type CardBrand = 'VISA' | 'MASTERCARD';

export interface CardInput {
  readonly number: string;
  readonly holder: string;
  readonly expiry: string;
  readonly cvc: string;
}

export type CardErrors = Partial<Record<keyof CardInput, string>>;

export const EMPTY_CARD: CardInput = { number: '', holder: '', expiry: '', cvc: '' };

export const onlyDigits = (value: string): string => value.replace(/\D/g, '');

/** VISA empieza por 4; Mastercard por 51-55 o 2221-2720. */
export const detectBrand = (number: string): CardBrand | null => {
  const digits = onlyDigits(number);
  if (/^4/.test(digits)) return 'VISA';
  if (/^5[1-5]/.test(digits)) return 'MASTERCARD';
  const prefix = Number(digits.slice(0, 4));
  if (digits.length >= 4 && prefix >= 2221 && prefix <= 2720) return 'MASTERCARD';
  return null;
};

/** Checksum de Luhn: detecta errores de digitación en números de tarjeta. */
export const passesLuhn = (number: string): boolean => {
  const digits = onlyDigits(number);
  if (digits.length < 12) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let digit = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
};

export const formatCardNumber = (raw: string): string =>
  onlyDigits(raw)
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, '$1 ');

export const formatExpiry = (raw: string): string => {
  const digits = onlyDigits(raw).slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
};

export const formatCvc = (raw: string): string => onlyDigits(raw).slice(0, 4);

export const parseExpiry = (expiry: string): { month: string; year: string } | null => {
  const match = /^(\d{2})\/(\d{2})$/.exec(expiry);
  return match ? { month: match[1], year: match[2] } : null;
};

export const isExpiryValid = (expiry: string, now: Date = new Date()): boolean => {
  const parsed = parseExpiry(expiry);
  if (!parsed) return false;
  const month = Number(parsed.month);
  const year = Number(parsed.year);
  if (month < 1 || month > 12) return false;
  const currentYear = now.getFullYear() % 100;
  const currentMonth = now.getMonth() + 1;
  return year > currentYear || (year === currentYear && month >= currentMonth);
};

/** Número para la vista previa de la tarjeta: dígitos escritos + puntos, agrupados de a 4. */
export const previewNumber = (number: string): string => {
  const digits = onlyDigits(number);
  let out = '';
  for (let i = 0; i < 16; i++) {
    out += digits[i] ?? '•';
    if (i % 4 === 3 && i < 15) out += ' ';
  }
  return out;
};

export const validateCard = (card: CardInput, now: Date = new Date()): CardErrors => {
  const errors: CardErrors = {};
  const digits = onlyDigits(card.number);
  if (digits.length < 16) errors.number = 'El número de tarjeta está incompleto.';
  else if (!detectBrand(digits)) errors.number = 'Aceptamos tarjetas VISA y Mastercard.';
  else if (!passesLuhn(digits)) errors.number = 'Revisa el número, parece mal escrito.';
  if (card.holder.trim().length < 5) errors.holder = 'Escribe el nombre como aparece en la tarjeta.';
  if (!isExpiryValid(card.expiry, now)) errors.expiry = 'Fecha no válida.';
  if (onlyDigits(card.cvc).length < 3) errors.cvc = 'CVV incompleto.';
  return errors;
};

/** Tarjetas de sandbox: 4242… se aprueba, 4111… se rechaza. */
export const TEST_CARDS = {
  approved: '4242 4242 4242 4242',
  declined: '4111 1111 1111 1111',
} as const;
