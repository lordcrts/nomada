import { LOW_STOCK } from '../../lib/catalog';
import { formatCents } from '../../lib/money';
import type { ProductVariant } from '../../types';

interface ProductHeadingProps {
  readonly priceInCents: number;
  readonly colorName: string;
  /** Unidades restantes sumando todas las tallas del color seleccionado. */
  readonly colorStock: number;
  readonly variant: ProductVariant | undefined;
}

const stockLine = ({ colorName, colorStock, variant }: Omit<ProductHeadingProps, 'priceInCents'>): string => {
  if (!variant) {
    return colorStock > 0 ? `${colorStock} unidades disponibles en ${colorName}` : `Agotado en ${colorName}`;
  }
  return variant.stock <= LOW_STOCK
    ? `¡Solo quedan ${variant.stock} en talla ${variant.size}!`
    : `Quedan ${variant.stock} unidades en talla ${variant.size}`;
};

/** Categoría, nombre, precio y la línea de stock en vivo. */
export const ProductHeading = ({ priceInCents, colorName, colorStock, variant }: ProductHeadingProps) => (
  <div className="flex flex-col gap-2.5">
    <div className="nm-rise nm-d1 flex items-center justify-between">
      <span className="text-[12.5px] font-semibold uppercase tracking-[.06em] text-muted">
        Sneaker urbana · Unisex
      </span>
      <span className="rounded-full bg-[var(--acc-soft)] px-2.5 py-1.5 text-xs font-bold">Edición 01</span>
    </div>
    <h1 className="nm-rise nm-d2 nm-disp text-4xl leading-[1.02] font-extrabold tracking-[-.025em] lg:text-[clamp(42px,4.6vw,68px)] lg:leading-[.98]">
      Nómada
      <br />
      Low 01
    </h1>
    <div className="nm-rise nm-d3 flex items-baseline gap-2.5">
      <span className="nm-disp text-2xl font-bold lg:text-[30px]">{formatCents(priceInCents)}</span>
      <span className="text-[13px] text-muted">IVA incluido</span>
    </div>
    <p
      className={`nm-rise nm-d3 nm-stock ${variant && variant.stock <= LOW_STOCK ? 'low' : ''}`}
      aria-live="polite"
      data-testid="stock"
    >
      <span className="nm-pulse" />
      {stockLine({ colorName, colorStock, variant })}
    </p>
  </div>
);
