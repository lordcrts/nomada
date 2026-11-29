import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { checkoutActions } from '../../features/checkout/checkout-slice';
import type { CheckoutConfig, Product } from '../../types';
import { CheckoutHeader } from './CheckoutHeader';
import { OrderAside } from './OrderAside';
import { PaymentStep } from './PaymentStep';
import { ShippingStep } from './ShippingStep';
import { SummaryBackdrop } from './SummaryBackdrop';

interface CheckoutModalProps {
  readonly product: Product;
  readonly config: CheckoutConfig;
}

/**
 * Modal de pantalla completa (panel centrado en escritorio) con los pasos de tarjeta + entrega.
 * El paso de pago sigue montado bajo el backdrop de resumen, así "Editar" conserva los datos de la tarjeta.
 */
export const CheckoutModal = ({ product, config }: CheckoutModalProps) => {
  const dispatch = useAppDispatch();
  const cart = useAppSelector((s) => s.cart.item);
  const { checkoutStep, direction, shipping } = useAppSelector((s) => s.checkout);
  if (!cart) return null;

  const total =
    product.priceInCents * cart.quantity + config.pricing.baseFeeInCents + config.pricing.deliveryFeeInCents;
  const summaryOpen = checkoutStep === 'summary';
  const backStep = checkoutStep === 'shipping' ? 'shipping' : 'payment';

  return (
    <div
      className="nm-fade fixed inset-0 z-30 sm:bg-ink/50"
      role="dialog"
      aria-modal="true"
      aria-label="Checkout"
    >
      <div className="relative mx-auto h-full w-full max-w-[520px] overflow-hidden bg-paper sm:my-6 sm:h-[calc(100%-48px)] sm:rounded-[32px] sm:shadow-2xl lg:grid lg:max-w-[1180px] lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="relative h-full min-w-0">
          <div
            className={`nm-back-layer absolute inset-0 ${summaryOpen ? 'concealed' : ''}`}
            aria-hidden={summaryOpen}
          >
            <CheckoutHeader step={checkoutStep} onBack={() => dispatch(checkoutActions.stepBack())} />
            <div key={backStep} className={`absolute inset-0 ${direction === 'fwd' ? 'nm-fwd' : 'nm-back'}`}>
              {backStep === 'shipping' ? (
                <ShippingStep deliveryFeeInCents={config.pricing.deliveryFeeInCents} totalInCents={total} />
              ) : (
                <PaymentStep totalInCents={total} defaultHolder={shipping.fullName.toUpperCase()} />
              )}
            </div>
          </div>
          {summaryOpen ? <SummaryBackdrop product={product} config={config} /> : null}
        </div>
        {/* Solo escritorio: el pedido queda visible junto al formulario. */}
        <OrderAside product={product} config={config} />
      </div>
    </div>
  );
};
