import { useAppSelector } from '../../app/hooks';
import { coverImage } from '../../lib/catalog';
import { formatCents } from '../../lib/money';
import type { CheckoutConfig, Product } from '../../types';
import { PriceBreakdown } from './PriceBreakdown';

interface OrderAsideProps {
  readonly product: Product;
  readonly config: CheckoutConfig;
}

/** Columna con el resumen del pedido junto al formulario de checkout en escritorio (oculta por debajo de `lg`). */
export const OrderAside = ({ product, config }: OrderAsideProps) => {
  const item = useAppSelector((s) => s.cart.item);
  if (!item) return null;

  return (
    <aside
      className="hidden min-w-0 flex-col gap-4 overflow-y-auto border-l border-[#E9E3DA] bg-white p-7 lg:flex"
      aria-label="Tu pedido"
    >
      <div className="flex items-baseline justify-between">
        <h2 className="nm-disp text-xl font-bold">Tu pedido</h2>
        <span className="text-sm text-muted">
          {item.quantity} {item.quantity === 1 ? 'producto' : 'productos'}
        </span>
      </div>
      <div className="flex items-center gap-3.5">
        <div className="relative flex-none">
          <img
            src={coverImage(item.colorKey)}
            alt=""
            className="block h-[76px] w-[76px] rounded-2xl object-cover"
          />
          <span className="absolute -right-2 -top-2 grid h-6 min-w-6 place-items-center rounded-full bg-ink px-1.5 text-xs font-bold text-white">
            {item.quantity}
          </span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className="font-bold">{product.name}</span>
          <span className="text-[13.5px] text-muted">
            {item.colorName} · Talla {item.size}
          </span>
        </div>
        <span className="font-bold">{formatCents(product.priceInCents * item.quantity)}</span>
      </div>
      <div className="h-px bg-[#ECE6DD]" />
      <PriceBreakdown
        unitPriceInCents={product.priceInCents}
        quantity={item.quantity}
        pricing={config.pricing}
        totalClassName="text-[28px]"
      />
      <p className="mt-auto text-center text-[12.5px] text-muted">
        Tarjetas de crédito VISA y Mastercard · Pago cifrado de punta a punta
      </p>
    </aside>
  );
};
