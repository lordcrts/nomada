import { formatCents } from '../../lib/money';
import type { CheckoutConfig } from '../../types';

interface PriceBreakdownProps {
  readonly unitPriceInCents: number;
  readonly quantity: number;
  readonly pricing: CheckoutConfig['pricing'];
  readonly totalClassName?: string;
}

/** Regla de la prueba: monto del producto + tarifa base (siempre) + tarifa de envío = total. */
export const checkoutTotal = (
  unitPriceInCents: number,
  quantity: number,
  pricing: CheckoutConfig['pricing'],
) => unitPriceInCents * quantity + pricing.baseFeeInCents + pricing.deliveryFeeInCents;

/** Montos que se muestran en el backdrop de resumen y en la columna del pedido en escritorio. */
export const PriceBreakdown = ({
  unitPriceInCents,
  quantity,
  pricing,
  totalClassName = 'text-2xl',
}: PriceBreakdownProps) => (
  <div data-testid="breakdown">
    <div className="nm-row">
      <span className="text-muted">
        Producto ({quantity} × {formatCents(unitPriceInCents)})
      </span>
      <span>{formatCents(unitPriceInCents * quantity)}</span>
    </div>
    <div className="nm-row">
      <span className="text-muted">Tarifa base</span>
      <span>{formatCents(pricing.baseFeeInCents)}</span>
    </div>
    <div className="nm-row">
      <span className="text-muted">Envío</span>
      <span>{formatCents(pricing.deliveryFeeInCents)}</span>
    </div>
    <div className="my-2.5 h-px bg-[#ECE6DD]" />
    <div className="flex items-baseline justify-between">
      <span className="font-bold">Total</span>
      <span className={`nm-disp inline-block font-extrabold ${totalClassName}`}>
        {formatCents(checkoutTotal(unitPriceInCents, quantity, pricing))}
      </span>
    </div>
  </div>
);
