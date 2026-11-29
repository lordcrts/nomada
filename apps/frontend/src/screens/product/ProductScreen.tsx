import { useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { AddToCartButton } from '../../components/AddToCartButton';
import { QuantityStepper } from '../../components/QuantityStepper';
import { cartActions } from '../../features/cart/cart-slice';
import { ANGLES, colorsOf, findVariant, productImages, sizesOf } from '../../lib/catalog';
import { formatCents } from '../../lib/money';
import type { CheckoutConfig, Product } from '../../types';
import { ColorPicker } from './ColorPicker';
import { MarqueeBand } from './MarqueeBand';
import { ProductDetails } from './ProductDetails';
import { ProductGallery } from './ProductGallery';
import { ProductHeading } from './ProductHeading';
import { ProductPerks } from './ProductPerks';
import { SizePicker } from './SizePicker';
import { TopBar } from './TopBar';
import { useAddToCart } from './use-add-to-cart';

interface ProductScreenProps {
  readonly product: Product;
  readonly config: CheckoutConfig;
}

/**
 * Página de producto. Móvil: hero arriba y una barra inferior fija con el CTA.
 * Escritorio (lg): dos columnas (galería | caja de compra) y el CTA dentro de la caja de compra.
 */
export const ProductScreen = ({ product, config }: ProductScreenProps) => {
  const dispatch = useAppDispatch();
  const { selection, item: cartItem } = useAppSelector((s) => s.cart);
  const [angle, setAngle] = useState(0);
  const [sizeNudge, setSizeNudge] = useState(0);
  const barCtaRef = useRef<HTMLButtonElement>(null);
  const inlineCtaRef = useRef<HTMLButtonElement>(null);
  const cartRef = useRef<HTMLButtonElement>(null);
  const { phase, flight, add } = useAddToCart({ sources: [inlineCtaRef, barCtaRef], target: cartRef });

  const colors = colorsOf(product);
  const color = colors.find((c) => c.colorKey === selection.colorKey) ?? colors[0];
  const sizes = sizesOf(product, color.colorKey);
  const variant = findVariant(product, color.colorKey, selection.size);
  const colorStock = sizes.reduce((sum, v) => sum + v.stock, 0);
  const maxQty = Math.max(1, Math.min(config.pricing.maxUnitsPerOrder, variant?.stock ?? 1));
  const images = productImages(color.colorKey);
  const lineTotal = formatCents(product.priceInCents * selection.quantity);
  // Aún sin talla elegida (o con el color agotado por completo): el CTA queda deshabilitado.
  // Sin talla, el CTA lo indica y lleva al selector de tallas; un color agotado lo deshabilita.
  const soldOut = colorStock === 0;
  const pendingLabel = soldOut ? 'Agotado' : 'Elige tu talla';

  const addToCart = () => {
    if (!variant) {
      setSizeNudge((n) => n + 1);
      return;
    }
    add(
      {
        productId: product.id,
        variantId: variant.id,
        colorKey: variant.colorKey,
        colorName: variant.colorName,
        size: variant.size,
        quantity: selection.quantity,
      },
      Math.min(config.pricing.maxUnitsPerOrder, variant.stock),
      images[0],
    );
  };

  return (
    <div className="nm-fade min-h-dvh pb-[120px] lg:pb-24">
      <TopBar cartCount={cartItem?.quantity ?? 0} cartRef={cartRef} />

      <main className="lg:mx-auto lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12 lg:px-8 lg:pt-24">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <ProductGallery
            productName={product.name}
            colors={colors}
            colorKey={color.colorKey}
            angle={angle}
            onAngleChange={setAngle}
          />
          <MarqueeBand />
        </div>

        <div className="flex flex-col gap-7 px-5 pt-[30px] lg:px-0 lg:pt-4">
          <ProductHeading
            priceInCents={product.priceInCents}
            colorName={color.colorName}
            colorStock={colorStock}
            variant={variant}
          />

          <div className="nm-rise nm-d3 grid grid-cols-4 gap-2.5">
            {images.map((src, i) => (
              <button
                key={src}
                type="button"
                className={`nm-thumb ${i === angle ? 'on' : ''}`}
                aria-label={`Ver vista: ${ANGLES[i]}`}
                aria-pressed={i === angle}
                onClick={() => setAngle(i)}
              >
                <img src={src} alt="" className="block h-full w-full object-cover" />
              </button>
            ))}
          </div>

          <ColorPicker
            colors={colors}
            selected={color}
            onSelect={(key) => dispatch(cartActions.selectColor(key))}
          />

          <SizePicker
            sizes={sizes}
            selected={variant}
            nudge={sizeNudge}
            onSelect={(size) => dispatch(cartActions.selectSize(size))}
          />

          <div className="nm-rise nm-d6 flex items-center justify-between">
            <span className="nm-label">Cantidad</span>
            <QuantityStepper
              value={selection.quantity}
              decrementLabel="Quitar uno"
              incrementLabel="Agregar uno"
              canDecrement={selection.quantity > 1}
              canIncrement={Boolean(variant) && selection.quantity < maxQty}
              onDecrement={() => dispatch(cartActions.setQuantity(selection.quantity - 1))}
              onIncrement={() => dispatch(cartActions.setQuantity(selection.quantity + 1))}
            />
          </div>

          {/* Escritorio: el CTA va en la caja de compra en lugar de la barra inferior fija. */}
          <AddToCartButton
            ref={inlineCtaRef}
            phase={phase}
            onClick={addToCart}
            label={variant ? `Agregar al carrito · ${lineTotal}` : pendingLabel}
            disabled={soldOut}
            addedLabel="¡Agregado al carrito!"
            className="nm-rise nm-d6 hidden !flex-none lg:flex"
          />

          <ProductPerks />
          <ProductDetails
            description={product.description}
            deliveryFeeInCents={config.pricing.deliveryFeeInCents}
          />
        </div>
      </main>

      {/* Barra inferior en móvil / tablet */}
      <div className="fixed inset-x-0 bottom-0 z-10 lg:hidden">
        <div className="nm-bar mx-auto max-w-6xl">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-medium text-muted">Total</span>
            <span className="nm-disp nm-bar-total text-lg font-bold">{lineTotal}</span>
          </div>
          <AddToCartButton
            ref={barCtaRef}
            phase={phase}
            onClick={addToCart}
            label={variant ? 'Agregar al carrito' : pendingLabel}
            disabled={soldOut}
            className="sm:ml-auto sm:max-w-[360px]"
            iconClassName="nm-cta-ico"
          />
        </div>
      </div>

      {flight ? <img src={flight.src} alt="" className="nm-fly" style={flight.style} /> : null}
    </div>
  );
};
