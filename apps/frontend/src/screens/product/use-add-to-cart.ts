import { type CSSProperties, type RefObject, useEffect, useRef, useState } from 'react';
import { useAppDispatch } from '../../app/hooks';
import type { AddPhase } from '../../components/AddToCartButton';
import { cartActions, type CartItem } from '../../features/cart/cart-slice';

/** Coreografía de la animación de "agregar al carrito" (ms). */
export const FLIGHT_MS = 750;
export const OPEN_CART_MS = 1300;
export const RESET_MS = 2400;
const FLY_SIZE = 84;

export interface Flight {
  readonly src: string;
  readonly style: CSSProperties;
}

interface AddToCartOptions {
  /** Botones que pueden iniciar el vuelo: se usa el primero visible en pantalla. */
  readonly sources: RefObject<HTMLButtonElement | null>[];
  readonly target: RefObject<HTMLButtonElement | null>;
}

const visibleRect = (refs: RefObject<HTMLButtonElement | null>[]) =>
  refs.map((r) => r.current?.getBoundingClientRect()).find((rect) => rect && rect.width > 0);

/**
 * Agrega la variante seleccionada al carrito con la animación de vuelo al carrito:
 * reposo → agregando (la imagen vuela al ícono del carrito) → agregado → se abre el carrito → reposo.
 */
export const useAddToCart = ({ sources, target }: AddToCartOptions) => {
  const dispatch = useAppDispatch();
  const [phase, setPhase] = useState<AddPhase>('idle');
  const [flight, setFlight] = useState<Flight | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  /** Mide el CTA de origen y el ícono del carrito para que la imagen vuele entre ambos. */
  const launchFlight = (src: string) => {
    const from = visibleRect(sources);
    const to = target.current?.getBoundingClientRect();
    if (!from || !to) return;
    const half = FLY_SIZE / 2;
    const left = from.left + from.width / 2 - half;
    const top = from.top - half;
    setFlight({
      src,
      style: {
        left,
        top,
        ['--fly-dx' as string]: `${to.left + to.width / 2 - (left + half)}px`,
        ['--fly-dy' as string]: `${to.top + to.height / 2 - (top + half)}px`,
      },
    });
  };

  const add = (item: CartItem, maxUnits: number, image: string) => {
    if (phase !== 'idle') return;
    setPhase('adding');
    launchFlight(image);
    later(() => {
      setFlight(null);
      setPhase('added');
      dispatch(cartActions.add({ item, maxUnits }));
    }, FLIGHT_MS);
    later(() => dispatch(cartActions.open()), OPEN_CART_MS);
    later(() => setPhase('idle'), RESET_MS);
  };

  return { phase, flight, add };
};
