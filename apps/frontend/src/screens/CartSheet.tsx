import { useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { Icon } from '../components/Icon';
import { QuantityStepper } from '../components/QuantityStepper';
import { cartActions } from '../features/cart/cart-slice';
import { checkoutActions } from '../features/checkout/checkout-slice';
import { coverImage, findVariantById } from '../lib/catalog';
import { formatCents } from '../lib/money';
import type { CheckoutConfig, Product } from '../types';

interface CartSheetProps {
  readonly product: Product;
  readonly config: CheckoutConfig;
}

export const CartSheet = ({ product, config }: CartSheetProps) => {
  const dispatch = useAppDispatch();
  const cart = useAppSelector((s) => s.cart.item);
  const closeRef = useRef<HTMLButtonElement>(null);
  const close = () => dispatch(cartActions.close());

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dispatch(cartActions.close());
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [dispatch]);

  const variant = findVariantById(product, cart?.variantId);
  const maxUnits = Math.min(config.pricing.maxUnitsPerOrder, variant?.stock ?? 0);
  const subtotal = product.priceInCents * (cart?.quantity ?? 0);

  return (
    <div className="fixed inset-0 z-40">
      <button type="button" className="nm-scrim" aria-label="Cerrar carrito" onClick={close} />
      <div className="nm-cart absolute inset-x-0 bottom-0 mx-auto max-w-[520px]">
        <div className="nm-sheet" role="dialog" aria-modal="true" aria-label="Tu carrito">
          <div className="nm-handle" />
          <div className="mb-3.5 flex items-center justify-between">
            <h2 className="nm-h2">Tu carrito</h2>
            <button
              ref={closeRef}
              type="button"
              className="nm-icon-btn nm-press !bg-[#F1ECE5] !shadow-none"
              aria-label="Cerrar"
              onClick={close}
            >
              <Icon name="close" />
            </button>
          </div>

          {cart ? (
            <div className="flex flex-col gap-4">
              <div className="nm-rise flex items-center gap-3.5">
                <img
                  src={coverImage(cart.colorKey)}
                  alt=""
                  className="h-16 w-16 flex-none rounded-[18px] object-cover min-[360px]:h-[84px] min-[360px]:w-[84px]"
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-[15px] font-bold">{product.name}</span>
                  <span className="text-[13px] text-muted">
                    {cart.colorName} · Talla {cart.size}
                  </span>
                  {/* En teléfonos de 320px el precio baja debajo del stepper en lugar de desbordarse. */}
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                    <QuantityStepper
                      compact
                      value={cart.quantity}
                      decrementLabel="Quitar uno del carrito"
                      incrementLabel="Agregar uno al carrito"
                      canIncrement={cart.quantity < maxUnits}
                      onDecrement={() => dispatch(cartActions.setItemQuantity(cart.quantity - 1))}
                      onIncrement={() => dispatch(cartActions.setItemQuantity(cart.quantity + 1))}
                    />
                    <span className="nm-disp ml-auto text-[15px] font-bold">{formatCents(subtotal)}</span>
                  </div>
                </div>
              </div>

              <div className="nm-rise nm-d2 flex flex-col gap-2 rounded-2xl bg-[#F3FAF6] p-3.5">
                <div className="flex items-center gap-2 text-[13.5px] font-semibold text-ok-ink">
                  <Icon name="truck" size={18} />
                  Envío a toda Colombia · llega en 3 a 5 días hábiles
                </div>
                <div className="nm-shipbar">
                  <i />
                </div>
              </div>

              <div className="nm-rise nm-d3 flex items-baseline justify-between">
                <span className="font-semibold">Subtotal</span>
                <span className="nm-disp text-xl font-bold">{formatCents(subtotal)}</span>
              </div>

              <div className="nm-rise nm-d4 flex flex-col gap-2.5">
                <button
                  type="button"
                  className="nm-cta nm-press w-full flex-none"
                  onClick={() => dispatch(checkoutActions.startCheckout())}
                >
                  <Icon name="card" size={18} />
                  Pagar con tarjeta de crédito
                </button>
                <button type="button" className="nm-cta2 nm-press" onClick={close}>
                  Seguir comprando
                </button>
              </div>
            </div>
          ) : (
            <div className="nm-rise flex flex-col items-center gap-3 pb-2 pt-5 text-center">
              <span className="grid h-[72px] w-[72px] place-items-center rounded-full bg-[var(--acc-soft)]">
                <Icon name="bag" size={30} />
              </span>
              <p className="text-base font-bold">Tu carrito está vacío</p>
              <p className="text-sm text-muted">Elige tu talla y agrega tus {product.name}.</p>
              <button type="button" className="nm-cta nm-press mt-2 w-full flex-none" onClick={close}>
                Elegir talla
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
