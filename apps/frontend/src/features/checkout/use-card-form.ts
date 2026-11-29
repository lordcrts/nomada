import { type FormEvent, useState } from 'react';
import { useAppDispatch } from '../../app/hooks';
import { shakeClass } from '../../components/shake';
import {
  type CardErrors,
  type CardInput,
  EMPTY_CARD,
  detectBrand,
  formatCardNumber,
  formatCvc,
  formatExpiry,
  validateCard,
} from '../../lib/card';
import { reviewOrder } from './thunks';

export const INSTALLMENTS = [1, 3, 6, 12, 24, 36];

const FORMAT: Record<keyof CardInput, (raw: string) => string> = {
  number: formatCardNumber,
  expiry: formatExpiry,
  cvc: formatCvc,
  holder: (v) => v.toUpperCase(),
};

/**
 * Estado del formulario de tarjeta compartido por el checkout móvil y el de escritorio.
 * Los datos de la tarjeta viven SOLO en el estado local de este hook: nunca se escriben en Redux
 * ni en localStorage, y se envían exclusivamente al endpoint de tokenización del proveedor.
 */
export const useCardForm = (defaultHolder: string) => {
  const dispatch = useAppDispatch();
  const [card, setCard] = useState<CardInput>({ ...EMPTY_CARD, holder: defaultHolder });
  const [installments, setInstallments] = useState(1);
  const [errors, setErrors] = useState<CardErrors>({});
  const [attempts, setAttempts] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const update = (key: keyof CardInput, raw: string) => {
    setCard((c) => ({ ...c, [key]: FORMAT[key](raw) }));
    setErrors(({ [key]: _removed, ...rest }) => rest);
    setSubmitError(null);
  };

  const fillTestCard = (number: string) => {
    setCard((c) => ({ number, holder: c.holder || 'LAURA GÓMEZ', expiry: '08/29', cvc: '123' }));
    setErrors({});
    setSubmitError(null);
  };

  /** Valida, luego tokeniza con el proveedor y abre el resumen (reviewOrder). */
  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (submitting) return;
    const found = validateCard(card);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      setAttempts((n) => n + 1);
      return;
    }
    setSubmitting(true);
    const result = await dispatch(reviewOrder({ card, installments }));
    setSubmitting(false);
    if (reviewOrder.rejected.match(result)) {
      setSubmitError(result.payload ?? 'No pudimos validar tu tarjeta.');
      setAttempts((n) => n + 1);
    }
  };

  const hasErrors = Object.keys(errors).length > 0 || submitError !== null;
  const shake = shakeClass(attempts, hasErrors);

  return {
    card,
    brand: detectBrand(card.number),
    installments,
    setInstallments,
    errors,
    flipped,
    setFlipped,
    submitting,
    submitError,
    shake,
    update,
    fillTestCard,
    submit,
  };
};

export type CardForm = ReturnType<typeof useCardForm>;
