import { Icon } from '../../components/Icon';
import type { CheckoutStep } from '../../features/checkout/checkout-slice';

const STEPS: { key: CheckoutStep; label: string }[] = [
  { key: 'shipping', label: 'Envío' },
  { key: 'payment', label: 'Pago' },
  { key: 'summary', label: 'Resumen' },
];

interface CheckoutHeaderProps {
  readonly step: CheckoutStep;
  readonly onBack: () => void;
}

export const CheckoutHeader = ({ step, onBack }: CheckoutHeaderProps) => {
  const current = STEPS.findIndex((s) => s.key === step);
  return (
    <div className="absolute inset-x-0 top-0 z-[6] border-b border-[#E9E3DA] bg-paper/95 px-4 pb-3.5 pt-3 backdrop-blur-md">
      <div className="flex items-center justify-between">
        <button type="button" className="nm-icon-btn nm-press" aria-label="Volver" onClick={onBack}>
          <Icon name="back" size={22} />
        </button>
        <span className="nm-disp text-base font-bold">Checkout</span>
        <span className="flex items-center gap-1.5 rounded-full bg-ok-soft px-2.5 py-2 text-xs font-bold text-ok-ink">
          <Icon name="lock" size={14} />
          Seguro
        </span>
      </div>
      <ol className="mt-3.5 grid grid-cols-3 gap-2" aria-label="Progreso del checkout">
        {STEPS.map((s, i) => (
          <li key={s.key} className="flex flex-col gap-2" aria-current={i === current ? 'step' : undefined}>
            <div className="nm-track">
              <div className={`nm-fill ${i < current ? 'done' : i === current ? 'cur' : ''}`} />
            </div>
            <span className={`nm-steplbl ${i <= current ? 'on' : ''}`}>
              {i + 1}. {s.label}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};
