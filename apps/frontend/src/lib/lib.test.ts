import { makeProduct } from '../test/fixtures';
import {
  detectBrand,
  formatCardNumber,
  formatCvc,
  formatExpiry,
  isExpiryValid,
  parseExpiry,
  passesLuhn,
  previewNumber,
  validateCard,
} from './card';
import { colorsOf, findVariant, findVariantById, productImages, sizesOf } from './catalog';
import { formatCents } from './money';
import { DEMO_SHIPPING, EMPTY_SHIPPING, formatPhone, prettyPhone, validateShipping } from './shipping';

const NOW = new Date('2026-11-29T12:00:00Z');

describe('card', () => {
  it.each([
    ['4242424242424242', 'VISA'],
    ['5555555555554444', 'MASTERCARD'],
    ['2223003122003222', 'MASTERCARD'],
    ['2720990000000000', 'MASTERCARD'],
    ['378282246310005', null],
    ['6011111111111117', null],
    ['', null],
  ])('detects the brand of %s', (number, brand) => {
    expect(detectBrand(number)).toBe(brand);
  });

  it('validates the Luhn checksum', () => {
    expect(passesLuhn('4242 4242 4242 4242')).toBe(true);
    expect(passesLuhn('4111111111111111')).toBe(true);
    expect(passesLuhn('4242424242424241')).toBe(false);
    expect(passesLuhn('4242')).toBe(false);
  });

  it('formats number, expiry and cvc while typing', () => {
    expect(formatCardNumber('4242abc42424242424299')).toBe('4242 4242 4242 4242');
    expect(formatExpiry('0')).toBe('0');
    expect(formatExpiry('0829')).toBe('08/29');
    expect(formatCvc('12a345')).toBe('1234');
  });

  it('parses and validates expiry dates', () => {
    expect(parseExpiry('08/29')).toEqual({ month: '08', year: '29' });
    expect(parseExpiry('829')).toBeNull();
    expect(isExpiryValid('08/29', NOW)).toBe(true);
    expect(isExpiryValid('11/26', NOW)).toBe(true);
    expect(isExpiryValid('10/26', NOW)).toBe(false);
    expect(isExpiryValid('13/30', NOW)).toBe(false);
    expect(isExpiryValid('', NOW)).toBe(false);
  });

  it('renders a card preview with bullets', () => {
    expect(previewNumber('4242 42')).toBe('4242 42•• •••• ••••');
  });

  it('returns field errors for an invalid card', () => {
    expect(validateCard({ number: '4242', holder: 'AB', expiry: '01/20', cvc: '1' }, NOW)).toEqual({
      number: 'El número de tarjeta está incompleto.',
      holder: 'Escribe el nombre como aparece en la tarjeta.',
      expiry: 'Fecha no válida.',
      cvc: 'CVV incompleto.',
    });
    expect(
      validateCard({ number: '6011111111111117', holder: 'LAURA G', expiry: '08/29', cvc: '123' }, NOW)
        .number,
    ).toBe('Aceptamos tarjetas VISA y Mastercard.');
    expect(
      validateCard({ number: '4242424242424241', holder: 'LAURA G', expiry: '08/29', cvc: '123' }, NOW)
        .number,
    ).toBe('Revisa el número, parece mal escrito.');
    expect(
      validateCard({ number: '4242424242424242', holder: 'LAURA G', expiry: '08/29', cvc: '123' }, NOW),
    ).toEqual({});
  });
});

describe('shipping', () => {
  it('requires every mandatory field', () => {
    expect(Object.keys(validateShipping(EMPTY_SHIPPING))).toEqual([
      'fullName',
      'phone',
      'email',
      'region',
      'city',
      'address',
    ]);
    expect(validateShipping(DEMO_SHIPPING)).toEqual({});
    expect(validateShipping({ ...DEMO_SHIPPING, fullName: '123 Laura' }).fullName).toBeDefined();
    expect(validateShipping({ ...DEMO_SHIPPING, phone: '2001234567' }).phone).toBeDefined();
  });

  it('formats phones', () => {
    expect(formatPhone('300-123-45678')).toBe('3001234567');
    expect(prettyPhone('3001234567')).toBe('300 123 4567');
  });
});

describe('money', () => {
  it('formats cents as COP', () => {
    expect(formatCents(28990000)).toBe('$289.900');
    expect(formatCents(0)).toBe('$0');
  });
});

describe('catalog', () => {
  const product = makeProduct();

  it('lists distinct colors and sorted sizes', () => {
    expect(colorsOf(product).map((c) => c.colorKey)).toEqual(['sunset', 'ocean']);
    expect(sizesOf(product, 'sunset').map((v) => v.size)).toEqual(['40', '41', '44']);
  });

  it('finds variants', () => {
    expect(findVariant(product, 'ocean', '41')?.stock).toBe(7);
    expect(findVariant(product, 'ocean', null)).toBeUndefined();
    expect(findVariant(undefined, 'ocean', '41')).toBeUndefined();
    expect(findVariantById(product, 'sunset-40')?.size).toBe('40');
    expect(findVariantById(product, undefined)).toBeUndefined();
  });

  it('builds image paths per color', () => {
    expect(productImages('grape')).toEqual([
      '/images/nomada/grape-1.jpg',
      '/images/nomada/grape-2.jpg',
      '/images/nomada/grape-3.jpg',
      '/images/nomada/grape-4.jpg',
    ]);
  });
});
