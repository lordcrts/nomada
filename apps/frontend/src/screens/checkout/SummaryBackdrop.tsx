import { useEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { BrandLogo } from '../../components/BrandLogo';
import { Icon } from '../../components/Icon';
import { shakeClass } from '../../components/shake';
import { checkoutActions } from '../../features/checkout/checkout-slice';
import { placeOrder } from '../../features/checkout/thunks';
import { coverImage } from '../../lib/catalog';
import { formatCents } from '../../lib/money';
import { prettyPhone } from '../../lib/shipping';
import { apiErrorMessage, useGetAcceptanceTokensQuery } from '../../services/api';
import type { CheckoutConfig, Product } from '../../types';
import { PriceBreakdown, checkoutTotal } from './PriceBreakdown';

interface SummaryBackdropProps {
  readonly product: Product;
  readonly config: CheckoutConfig;
}

/**
 * Capa frontal del "backdrop" de Material: se desliza sobre el formulario de checkout (que retrocede) con el
 * resumen del pago — monto del producto + tarifa base + tarifa de envío — y el botón de pagar.
 */
export const SummaryBackdrop = ({ product, config }: SummaryBackdropProps) => {
  const dispatch = useAppDispatch();
  const cart = useAppSelector((s) => s.cart.item);
  const { shipping, payment } = useAppSelector((s) => s.checkout);
  const acceptance = useGetAcceptanceTokensQuery();
  const [terms, setTerms] = useState(false);
  const [dataAuth, setDataAuth] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const consentRef = useRef<HTMLDivElement>(null);

  // "Pagar" sin ambos consentimientos: los muestra y enfoca la primera casilla sin marcar.
  useEffect(() => {
    if (attempts === 0) return;
    const box = consentRef.current;
    box?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    box
      ?.querySelector<HTMLInputElement>('input[type="checkbox"]:not(:checked)')
      ?.focus({ preventScroll: true });
  }, [attempts]);

  if (!cart || !payment) return null;

  const productAmount = product.priceInCents * cart.quantity;
  const total = checkoutTotal(product.priceInCents, cart.quantity, config.pricing);
  const missingConsent = attempts > 0 && (!terms || !dataAuth);
  const shake = shakeClass(attempts, missingConsent);

  const pay = () => {
    if (!terms || !dataAuth || !acceptance.data) {
      setAttempts((n) => n + 1);
      return;
    }
    void dispatch(
      placeOrder({
        acceptanceToken: acceptance.data.acceptanceToken,
        personalDataAuthToken: acceptance.data.personalDataAuthToken,
      }),
    );
  };

  return (
    <section className="nm-front-layer" role="dialog" aria-modal="true" aria-labelledby="summary-title">
      <div className="nm-scroll px-5 pb-[124px] pt-3 lg:px-10">
        <div className="nm-handle !mb-2" />
        <div className="mb-3 flex items-center justify-between">
          <h2 id="summary-title" className="nm-h2">
            Resumen del pago
          </h2>
          <button
            type="button"
            className="nm-icon-btn nm-press"
            aria-label="Cerrar resumen"
            onClick={() => dispatch(checkoutActions.goToStep('payment'))}
          >
            <Icon name="chevron" size={22} />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          {/* Baja el precio debajo de los detalles cuando no hay espacio (teléfonos de 320px). */}
          <div className="nm-box nm-rise nm-d1 flex flex-wrap items-center gap-x-3.5 gap-y-2">
            <img
              src={coverImage(cart.colorKey)}
              alt=""
              className="h-16 w-16 flex-none rounded-2xl object-cover min-[360px]:h-[76px] min-[360px]:w-[76px]"
            />
            <div className="flex min-w-[120px] flex-1 flex-col gap-[3px]">
              <span className="font-bold">{product.name}</span>
              <span className="text-[13px] text-muted">
                {cart.colorName} · Talla {cart.size} · Cant. {cart.quantity}
              </span>
            </div>
            <span className="nm-disp ml-auto text-sm font-bold">{formatCents(productAmount)}</span>
          </div>

          <div className="nm-box nm-rise nm-d2">
            <div className="flex items-center justify-between">
              <span className="nm-h3 flex items-center gap-2">
                <Icon name="home" size={18} />
                Envío
              </span>
              <button
                type="button"
                className="nm-edit"
                aria-label="Editar datos de envío"
                onClick={() => dispatch(checkoutActions.goToStep('shipping'))}
              >
                Editar
              </button>
            </div>
            <div className="flex flex-col gap-[3px] text-sm leading-[1.45]">
              <span className="font-semibold">{shipping.fullName}</span>
              <span className="text-muted">
                {shipping.address}
                {shipping.addressExtra ? `, ${shipping.addressExtra}` : ''}
              </span>
              <span className="text-muted">
                {shipping.city}, {shipping.region} · {prettyPhone(shipping.phone)}
              </span>
              <span className="mt-1.5 font-semibold">Estándar · 3 a 5 días hábiles</span>
            </div>
          </div>

          <div className="nm-box nm-rise nm-d3">
            <div className="flex items-center justify-between">
              <span className="nm-h3 flex items-center gap-2">
                <Icon name="card" size={18} />
                Pago
              </span>
              <button
                type="button"
                className="nm-edit"
                aria-label="Editar tarjeta"
                onClick={() => dispatch(checkoutActions.goToStep('payment'))}
              >
                Editar
              </button>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <BrandLogo brand={payment.brand} />
              <div className="flex flex-col gap-[3px]">
                <span className="font-semibold">•••• {payment.lastFour}</span>
                <span className="text-muted">
                  {payment.installments === 1 ? 'Pago en 1 cuota' : `Pago en ${payment.installments} cuotas`}
                </span>
              </div>
            </div>
          </div>

          <div className="nm-box nm-rise nm-d4">
            <PriceBreakdown
              unitPriceInCents={product.priceInCents}
              quantity={cart.quantity}
              pricing={config.pricing}
            />
          </div>

          <div ref={consentRef} className="scroll-my-6">
            {acceptance.isError ? (
              <div className="nm-note info nm-rise" role="alert">
                <span>
                  {apiErrorMessage(acceptance.error)}{' '}
                  <button type="button" className="nm-edit" onClick={() => void acceptance.refetch()}>
                    Reintentar
                  </button>
                </span>
              </div>
            ) : (
              <div className={`nm-rise nm-d5 flex flex-col gap-1 ${shake}`}>
                <label className={`nm-terms ${missingConsent && !terms ? 'err' : ''}`}>
                  <input type="checkbox" checked={terms} onChange={() => setTerms((v) => !v)} />
                  <span>
                    Acepto los{' '}
                    <a href={acceptance.data?.acceptancePermalink} target="_blank" rel="noreferrer noopener">
                      términos y condiciones
                    </a>{' '}
                    de la pasarela de pagos.
                  </span>
                </label>
                <label className={`nm-terms ${missingConsent && !dataAuth ? 'err' : ''}`}>
                  <input type="checkbox" checked={dataAuth} onChange={() => setDataAuth((v) => !v)} />
                  <span>
                    Autorizo el{' '}
                    <a
                      href={acceptance.data?.personalDataAuthPermalink}
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      tratamiento de mis datos personales
                    </a>
                    .
                  </span>
                </label>
                {missingConsent ? (
                  <p className="nm-errmsg px-1" role="alert">
                    Acepta ambas autorizaciones para completar el pago.
                  </p>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="nm-bar absolute inset-x-0 bottom-0 z-[5]">
        <button
          type="button"
          className="nm-cta nm-press"
          onClick={pay}
          disabled={acceptance.isLoading}
          aria-busy={acceptance.isLoading}
        >
          <Icon name="lock" size={18} />
          Pagar {formatCents(total)}
        </button>
      </div>
    </section>
  );
};
