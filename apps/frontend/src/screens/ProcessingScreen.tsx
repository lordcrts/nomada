import { useAppSelector } from '../app/hooks';
import { Icon } from '../components/Icon';
import type { ProcessingPhase } from '../features/checkout/checkout-slice';
import { coverImage } from '../lib/catalog';

const STEPS: { phase: ProcessingPhase; label: string }[] = [
  { phase: 'creating', label: 'Reservando tu pedido' },
  { phase: 'paying', label: 'Procesando el pago con tu banco' },
  { phase: 'confirming', label: 'Confirmando tu pedido' },
];

const PROGRESS: Record<ProcessingPhase, string> = { creating: '22%', paying: '68%', confirming: '100%' };

/** Cada paso avanza con un evento real: transacción creada, pago resuelto, listo. */
export const ProcessingScreen = () => {
  const { phase, order } = useAppSelector((s) => s.checkout);
  const selection = useAppSelector((s) => s.cart.selection);
  const current = STEPS.findIndex((s) => s.phase === phase);

  return (
    <div
      className="nm-fade fixed inset-0 z-50 flex flex-col items-center justify-center gap-[30px] bg-[var(--acc)] px-7 py-8 text-[var(--on-acc)]"
      role="status"
      aria-live="polite"
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-[30px]">
        <div className="relative h-[184px] w-[184px]">
          <svg className="nm-proc-ring" viewBox="0 0 184 184" aria-hidden="true">
            <circle cx="92" cy="92" r="86" />
          </svg>
          <img
            src={coverImage(order?.colorKey ?? selection.colorKey)}
            alt=""
            className="nm-bob absolute left-[22px] top-[22px] h-[140px] w-[140px] rounded-full object-cover shadow-[0_16px_30px_-12px_rgba(0,0,0,.45)]"
          />
        </div>
        <div className="flex flex-col gap-2 text-center">
          <h2 className="nm-disp text-[26px] leading-[1.1] font-extrabold">
            Procesando
            <br />
            tu pago
          </h2>
          <p className="text-sm opacity-85">No cierres ni recargues esta pantalla.</p>
        </div>
        <ul className="flex w-full flex-col gap-3.5">
          {STEPS.map((s, i) => (
            <li key={s.phase} className={`nm-pstep ${i > current ? 'pending' : ''}`}>
              <span className={`nm-pic ${i < current ? 'done' : ''}`}>
                {i < current ? <Icon name="check" size={14} strokeWidth={3} className="nm-pop" /> : null}
                {i === current ? <span className="nm-pic-spin" /> : null}
              </span>
              <span>{s.label}</span>
            </li>
          ))}
        </ul>
        <div className="nm-pbar" aria-hidden="true">
          <i style={{ width: PROGRESS[phase] }} />
        </div>
      </div>
    </div>
  );
};
