import { Icon } from './Icon';

interface QuantityStepperProps {
  readonly value: number;
  readonly onDecrement: () => void;
  readonly onIncrement: () => void;
  readonly canDecrement?: boolean;
  readonly canIncrement?: boolean;
  readonly decrementLabel: string;
  readonly incrementLabel: string;
  /** Variante más pequeña que se usa dentro del carrito. */
  readonly compact?: boolean;
}

/** Control − valor + compartido por la página de producto y el carrito. */
export const QuantityStepper = ({
  value,
  onDecrement,
  onIncrement,
  canDecrement = true,
  canIncrement = true,
  decrementLabel,
  incrementLabel,
  compact = false,
}: QuantityStepperProps) => {
  const iconSize = compact ? 16 : 18;
  return (
    <div className={`nm-stepper ${compact ? '!p-0' : ''}`}>
      <button
        type="button"
        className="nm-step-btn nm-press"
        aria-label={decrementLabel}
        disabled={!canDecrement}
        onClick={onDecrement}
      >
        <Icon name="minus" size={iconSize} />
      </button>
      <span
        aria-live="polite"
        className={`text-center font-bold ${compact ? 'min-w-5' : 'min-w-7 text-base'}`}
      >
        {value}
      </span>
      <button
        type="button"
        className="nm-step-btn nm-press"
        aria-label={incrementLabel}
        disabled={!canIncrement}
        onClick={onIncrement}
      >
        <Icon name="plus" size={iconSize} />
      </button>
    </div>
  );
};
