import type { Ref } from 'react';
import { Icon } from './Icon';

export type AddPhase = 'idle' | 'adding' | 'added';

interface AddToCartButtonProps {
  readonly phase: AddPhase;
  readonly onClick: () => void;
  /** Texto en reposo, p. ej. "Agregar al carrito" o "Agregar al carrito · $289.900". */
  readonly label: string;
  readonly addedLabel?: string;
  readonly className?: string;
  readonly iconClassName?: string;
  /** P. ej. cuando el color seleccionado está agotado en todas las tallas. */
  readonly disabled?: boolean;
  readonly ref?: Ref<HTMLButtonElement>;
}

const PHASE_CLASS: Record<AddPhase, string> = { idle: '', adding: 'wait', added: 'ok' };

/** CTA principal con sus tres estados: reposo → agregando (spinner) → agregado (check verde). */
export const AddToCartButton = ({
  phase,
  onClick,
  label,
  addedLabel = '¡Agregado!',
  className = '',
  iconClassName = '',
  disabled = false,
  ref,
}: AddToCartButtonProps) => (
  <button
    ref={ref}
    type="button"
    className={`nm-cta nm-press ${PHASE_CLASS[phase]} ${className}`}
    onClick={onClick}
    disabled={disabled}
    aria-live="polite"
  >
    {phase === 'idle' ? (
      <>
        <Icon name="bag" className={iconClassName} />
        <span>{label}</span>
      </>
    ) : null}
    {phase === 'adding' ? (
      <>
        <span className="nm-spin" />
        <span>Agregando…</span>
      </>
    ) : null}
    {phase === 'added' ? (
      <>
        <Icon name="check" className="nm-pop" />
        <span>{addedLabel}</span>
      </>
    ) : null}
  </button>
);
