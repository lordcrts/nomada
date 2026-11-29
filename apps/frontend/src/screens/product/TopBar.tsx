import { type Ref, useState } from 'react';
import { useAppDispatch } from '../../app/hooks';
import { Icon } from '../../components/Icon';
import { useRestartingClass } from '../../components/use-restarting-class';
import { cartActions } from '../../features/cart/cart-slice';

interface TopBarProps {
  readonly cartCount: number;
  /** El ícono del carrito es el punto de llegada de la animación de vuelo al carrito. */
  readonly cartRef: Ref<HTMLButtonElement>;
}

const plural = (n: number) => `${n} ${n === 1 ? 'producto' : 'productos'}`;

/** Barra superior fija: marca, favorito, carrito (con badge que rebota) y el acceso directo al carrito. */
export const TopBar = ({ cartCount, cartRef }: TopBarProps) => {
  const dispatch = useAppDispatch();
  const [fav, setFav] = useState(false);
  const badgeClass = useRestartingClass(cartCount, 'nm-bumpA', 'nm-bumpB');
  const openCart = () => dispatch(cartActions.open());

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 lg:px-8">
        <span className="nm-disp pointer-events-auto rounded-full bg-white/95 px-3 py-3 text-sm font-extrabold tracking-[.08em] shadow-[0_4px_14px_-6px_rgba(22,18,14,.35)] min-[360px]:px-4 min-[360px]:text-base">
          NÓMADA
        </span>
        <div className="pointer-events-auto flex gap-2">
          <button
            type="button"
            className={`nm-icon-btn nm-press ${fav ? 'nm-fav' : ''}`}
            aria-label="Guardar en favoritos"
            aria-pressed={fav}
            onClick={() => setFav((f) => !f)}
          >
            <Icon name="heart" size={22} />
          </button>
          <button
            ref={cartRef}
            type="button"
            className="nm-icon-btn nm-press"
            aria-label={cartCount ? `Abrir carrito, ${plural(cartCount)}` : 'Abrir carrito, vacío'}
            onClick={openCart}
          >
            <Icon name="bag" size={22} />
            {cartCount > 0 ? <span className={`nm-badge ${badgeClass}`}>{cartCount}</span> : null}
          </button>
          {cartCount > 0 ? (
            <button
              type="button"
              className="nm-cart-pill nm-press nm-pop"
              aria-label={`Ir al carrito, ${plural(cartCount)}`}
              onClick={openCart}
            >
              <Icon name="cart" size={22} />
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
};
