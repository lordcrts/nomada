import { useMemo } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { Icon } from '../components/Icon';
import { checkoutActions } from '../features/checkout/checkout-slice';
import { coverImage } from '../lib/catalog';
import { formatCents } from '../lib/money';

const CONFETTI_COLORS = ['var(--acc)', '#16120E', '#F2C230', '#2A93D8', '#E5484D', '#18804A'];

/** Confeti pseudoaleatorio determinista (la misma disposición en cada render). */
const makeConfetti = () => {
  let seed = 7;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  return Array.from({ length: 34 }, (_, i) => ({
    cls: `nm-conf ${i % 2 ? 'nm-confA' : 'nm-confB'}`,
    left: `${(rand() * 100).toFixed(1)}%`,
    width: 6 + Math.round(rand() * 6),
    height: 9 + Math.round(rand() * 9),
    background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    animationDelay: `${Math.round(rand() * 900)}ms`,
    animationDuration: `${2000 + Math.round(rand() * 1800)}ms`,
  }));
};

const brandLabel = (brand: string | null | undefined) =>
  brand === 'MASTERCARD' ? 'Mastercard' : brand === 'VISA' ? 'VISA' : 'Tarjeta';

export const ResultScreen = () => {
  const dispatch = useAppDispatch();
  const { outcome, transaction, order, shipping, payment } = useAppSelector((s) => s.checkout);
  const confetti = useMemo(makeConfetti, []);
  if (!outcome) return null;

  const total = transaction?.totalInCents;
  const lastFour = transaction?.cardLastFour ?? payment?.lastFour;
  const payText = lastFour ? `${brandLabel(transaction?.cardBrand ?? payment?.brand)} •••• ${lastFour}` : '—';
  const approved = outcome.kind === 'approved';

  const orderBox = order ? (
    <div className="nm-box nm-rise nm-d5 w-full text-left">
      <div className="mb-2 flex items-center gap-3 border-b border-[#ECE6DD] pb-3">
        <img src={coverImage(order.colorKey)} alt="" className="h-14 w-14 rounded-[14px] object-cover" />
        <div className="flex flex-col gap-0.5">
          {approved && transaction ? (
            <>
              <span className="text-xs font-semibold tracking-[.06em] text-muted">PEDIDO</span>
              <span className="nm-disp text-[17px] font-bold">{transaction.reference}</span>
            </>
          ) : (
            <>
              <span className="font-bold">Nómada Low 01</span>
              <span className="text-[13px] text-muted">
                {order.colorName} · Talla {order.size} · Cant. {order.quantity}
              </span>
            </>
          )}
        </div>
      </div>
      {total !== undefined ? (
        <div className="nm-row">
          <span className="text-muted">{approved ? 'Total pagado' : 'Total'}</span>
          <span className="font-bold">{formatCents(total)}</span>
        </div>
      ) : null}
      <div className="nm-row">
        <span className="text-muted">{approved ? 'Medio de pago' : 'Intentaste con'}</span>
        <span>{payText}</span>
      </div>
      {approved ? (
        <>
          <div className="nm-row">
            <span className="text-muted">Entrega en</span>
            <span>{shipping.city || 'tu dirección'}</span>
          </div>
          <div className="nm-row">
            <span className="text-muted">Llega en</span>
            <span className="font-semibold">3 a 5 días hábiles</span>
          </div>
        </>
      ) : null}
    </div>
  ) : null;

  if (approved) {
    const timeline = [
      { title: 'Pedido confirmado', sub: 'Pago recibido', state: 'done' },
      { title: 'Preparando tu pedido', sub: 'Lo empacamos en las próximas horas', state: 'cur' },
      { title: 'En camino', sub: 'Te enviaremos la guía de rastreo', state: '' },
      { title: 'Entregado', sub: 'Llega en 3 a 5 días hábiles', state: '' },
    ];
    return (
      <div className="nm-fade fixed inset-0 z-50 bg-paper">
        <div className="nm-confetti" aria-hidden="true">
          {confetti.map(({ cls, ...style }, i) => (
            <i key={i} className={cls} style={style} />
          ))}
        </div>
        <div className="nm-scroll px-5 pb-9 pt-16">
          <div className="mx-auto flex max-w-[480px] flex-col items-center gap-[22px] text-center">
            <div className="nm-ok-badge" role="img" aria-label="Pago aprobado">
              <svg width="52" height="52" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </div>
            <div className="nm-rise nm-d4 flex flex-col gap-2.5">
              <h1 className="nm-disp text-[30px] leading-[1.05] font-extrabold tracking-[-.02em]">
                ¡Pago aprobado!
              </h1>
              <p className="text-[15px] leading-normal text-body">
                Tus Nómada Low 01 ya van en camino. Enviamos la confirmación a{' '}
                <strong>{shipping.email || 'tu correo'}</strong>.
              </p>
            </div>
            {orderBox}
            <div className="nm-box nm-rise nm-d6 w-full text-left">
              <h3 className="nm-h3 mb-3.5">Estado del pedido</h3>
              {timeline.map((t, i) => (
                <div key={t.title} className="nm-tl">
                  <span className="nm-tl-line" />
                  <span className={`nm-tl-dot ${t.state}`}>
                    {t.state === 'done' ? <Icon name="check" size={14} strokeWidth={3} /> : i + 1}
                  </span>
                  <div className="flex flex-col gap-0.5 pt-1">
                    <span className="text-[14.5px] font-semibold">{t.title}</span>
                    <span className="text-[13px] text-muted">{t.sub}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="nm-rise nm-d7 flex w-full flex-col gap-2.5">
              <button
                type="button"
                className="nm-cta nm-press w-full flex-none"
                onClick={() => dispatch(checkoutActions.continueShopping())}
              >
                Seguir comprando
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const rejected = outcome.kind === 'rejected';
  return (
    <div className="nm-fade fixed inset-0 z-50 bg-paper">
      <div className="nm-scroll px-5 pb-9 pt-16">
        <div className="mx-auto flex max-w-[480px] flex-col items-center gap-[22px] text-center">
          <div
            className="nm-err-badge"
            role="img"
            aria-label={rejected ? 'Pago rechazado' : 'Pago no completado'}
          >
            <svg width="48" height="48" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 7l10 10M17 7L7 17" />
            </svg>
          </div>
          <div className="nm-rise nm-d3 flex flex-col gap-2.5">
            <h1 className="nm-disp text-[30px] leading-[1.05] font-extrabold tracking-[-.02em]">
              {rejected ? 'Pago rechazado' : 'No pudimos completar el pago'}
            </h1>
            <p className="text-[15px] leading-normal text-body">
              {rejected
                ? 'Tu banco no autorizó la transacción. Suele pasar por fondos insuficientes, un límite de compras en línea o un dato mal escrito.'
                : outcome.message}
            </p>
            {rejected && outcome.message ? (
              <p className="text-[13px] text-muted">Detalle: {outcome.message}</p>
            ) : null}
          </div>
          {rejected ? (
            <div className="nm-note ok nm-rise nm-d4 w-full">
              <Icon name="shield" />
              <span>
                <strong>No se hizo ningún cobro.</strong> Tu carrito y tus datos de envío siguen guardados.
              </span>
            </div>
          ) : null}
          {orderBox}
          <div className="nm-box nm-rise nm-d6 w-full text-left">
            <h3 className="nm-h3 mb-2.5">Qué puedes hacer</h3>
            <ul className="flex list-disc flex-col gap-2 pl-[18px] text-sm leading-[1.45] text-body">
              <li>Revisa el número, la fecha y el CVV de tu tarjeta.</li>
              <li>Intenta con otra tarjeta de crédito.</li>
              <li>Si el problema sigue, comunícate con tu banco.</li>
            </ul>
          </div>
          <div className="nm-rise nm-d7 flex w-full flex-col gap-2.5">
            <button
              type="button"
              className="nm-cta nm-press w-full flex-none"
              onClick={() => dispatch(checkoutActions.retryPayment())}
            >
              <Icon name="swap" size={18} />
              Reintentar con otra tarjeta
            </button>
            <button
              type="button"
              className="nm-cta2 nm-press"
              onClick={() => dispatch(checkoutActions.continueShopping())}
            >
              Volver al producto
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
