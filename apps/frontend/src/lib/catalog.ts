import type { Product, ProductVariant } from '../types';

export const ANGLES = ['Perfil', 'Tres cuartos', 'Par', 'Suela'] as const;

/** La SPA sirve las fotos del producto: /images/nomada/<color>-<1..4>.jpg */
export const productImages = (colorKey: string): string[] =>
  ANGLES.map((_, i) => `/images/nomada/${colorKey}-${i + 1}.jpg`);

export const coverImage = (colorKey: string): string => productImages(colorKey)[0];

/** Largo del pie (cm) por talla EU, para la guía de tallas. */
export const SIZE_GUIDE: Record<string, string> = {
  '36': '22,5',
  '37': '23,5',
  '38': '24',
  '39': '25',
  '40': '25,5',
  '41': '26,5',
  '42': '27',
  '43': '28',
  '44': '28,5',
};

export interface ColorOption {
  readonly colorKey: string;
  readonly colorName: string;
  readonly colorHex: string;
}

/** Colores distintos en el orden en que los devuelve la API. */
export const colorsOf = (product: Product): ColorOption[] => {
  const seen = new Map<string, ColorOption>();
  for (const { colorKey, colorName, colorHex } of product.variants) {
    if (!seen.has(colorKey)) seen.set(colorKey, { colorKey, colorName, colorHex });
  }
  return [...seen.values()];
};

export const sizesOf = (product: Product, colorKey: string): ProductVariant[] =>
  product.variants.filter((v) => v.colorKey === colorKey).sort((a, b) => Number(a.size) - Number(b.size));

export const findVariant = (
  product: Product | undefined,
  colorKey: string,
  size: string | null,
): ProductVariant | undefined =>
  product && size !== null
    ? product.variants.find((v) => v.colorKey === colorKey && v.size === size)
    : undefined;

export const findVariantById = (product: Product | undefined, id: string | undefined) =>
  product && id ? product.variants.find((v) => v.id === id) : undefined;

/** Una talla con este stock o menos muestra el aviso de "últimas unidades". */
export const LOW_STOCK = 3;
