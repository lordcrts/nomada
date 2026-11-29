/** Combinación comprable de color + talla. El stock se lleva por variante. */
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
  /** Total de unidades disponibles: suma del stock de todas las variantes. */
  readonly stock: number;
  readonly variants: readonly ProductVariant[];
}

export const totalStock = (variants: readonly ProductVariant[]): number =>
  variants.reduce((sum, variant) => sum + variant.stock, 0);
