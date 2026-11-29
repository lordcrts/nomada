import { useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from './app/hooks';
import { Icon } from './components/Icon';
import { resumeProcessing } from './features/checkout/thunks';
import { apiErrorMessage, useGetCheckoutConfigQuery, useGetProductsQuery } from './services/api';
import { CartSheet } from './screens/CartSheet';
import { CheckoutModal } from './screens/checkout/CheckoutModal';
import { ProcessingScreen } from './screens/ProcessingScreen';
import { ProductScreen } from './screens/product/ProductScreen';
import { ResultScreen } from './screens/ResultScreen';

const LoadingState = () => (
  <div className="grid min-h-dvh place-items-center" role="status" aria-label="Cargando producto">
    <div className="flex flex-col items-center gap-4">
      <span className="nm-disp animate-pulse rounded-full bg-white px-5 py-3 font-extrabold tracking-[.08em]">
        NÓMADA
      </span>
      <span className="text-sm text-muted">Cargando…</span>
    </div>
  </div>
);

const ErrorState = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <div className="grid min-h-dvh place-items-center px-6">
    <div className="nm-rise flex max-w-sm flex-col items-center gap-4 text-center" role="alert">
      <span className="grid h-16 w-16 place-items-center rounded-full bg-white">
        <Icon name="box" size={28} />
      </span>
      <h1 className="nm-h2">No pudimos cargar la tienda</h1>
      <p className="text-sm text-muted">{message}</p>
      <button type="button" className="nm-cta nm-press w-full flex-none" onClick={onRetry}>
        Reintentar
      </button>
    </div>
  </div>
);

export const App = () => {
  const dispatch = useAppDispatch();
  const { screen, order } = useAppSelector((s) => s.checkout);
  const { open: cartOpen, selection, item: cartItem } = useAppSelector((s) => s.cart);
  const products = useGetProductsQuery();
  const config = useGetCheckoutConfigQuery();

  // Recupera un pago en curso tras una recarga (una sola vez, incluso con StrictMode).
  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current) return;
    resumed.current = true;
    void dispatch(resumeProcessing());
  }, [dispatch]);

  // Bloquea el scroll de la página mientras haya un overlay abierto.
  const overlay = cartOpen || screen !== 'product';
  useEffect(() => {
    document.body.style.overflow = overlay ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [overlay]);

  // De vuelta en la página de producto: muestra el stock actualizado.
  const { refetch } = products;
  useEffect(() => {
    if (screen === 'product') void refetch();
  }, [screen, refetch]);

  const themeKey =
    screen === 'product' ? selection.colorKey : (order?.colorKey ?? cartItem?.colorKey ?? selection.colorKey);
  const product = products.data?.[0];

  let content;
  if (products.isLoading || config.isLoading) content = <LoadingState />;
  else if (products.isError || config.isError || !config.data) {
    content = (
      <ErrorState
        message={apiErrorMessage(products.error ?? config.error)}
        onRetry={() => {
          void products.refetch();
          void config.refetch();
        }}
      />
    );
  } else if (!product) {
    content = (
      <ErrorState message="No hay productos disponibles por ahora." onRetry={() => void products.refetch()} />
    );
  } else {
    content = (
      <>
        <ProductScreen product={product} config={config.data} />
        {cartOpen && screen === 'product' ? <CartSheet product={product} config={config.data} /> : null}
        {screen === 'checkout' ? <CheckoutModal product={product} config={config.data} /> : null}
        {screen === 'processing' ? <ProcessingScreen /> : null}
        {screen === 'result' ? <ResultScreen /> : null}
      </>
    );
  }

  return <div className={`nm-root nm-c-${themeKey} min-h-dvh overflow-x-clip`}>{content}</div>;
};
