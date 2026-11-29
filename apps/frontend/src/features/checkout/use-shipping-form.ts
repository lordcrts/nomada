import { type FormEvent, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { shakeClass } from '../../components/shake';
import {
  DEMO_SHIPPING,
  type ShippingErrors,
  type ShippingForm,
  formatPhone,
  validateShipping,
} from '../../lib/shipping';
import { checkoutActions } from './checkout-slice';

/** Estado del formulario de envío compartido por el checkout móvil y el de escritorio. */
export const useShippingForm = (onInvalid?: () => void) => {
  const dispatch = useAppDispatch();
  const saved = useAppSelector((s) => s.checkout.shipping);
  const [form, setForm] = useState<ShippingForm>(saved);
  const [errors, setErrors] = useState<ShippingErrors>({});
  const [attempts, setAttempts] = useState(0);

  const update = (key: keyof ShippingForm, raw: string) => {
    const value = key === 'phone' ? formatPhone(raw) : raw;
    setForm((f) => ({ ...f, [key]: value }));
    setErrors(({ [key]: _removed, ...rest }) => rest);
  };

  const fillDemo = () => {
    setForm(DEMO_SHIPPING);
    setErrors({});
  };

  /** Valida, guarda los datos y avanza al paso de la tarjeta. */
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const found = validateShipping(form);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      setAttempts((n) => n + 1);
      onInvalid?.();
      return;
    }
    dispatch(checkoutActions.saveShipping(form));
    dispatch(checkoutActions.goToStep('payment'));
  };

  const hasErrors = Object.keys(errors).length > 0;
  const shake = shakeClass(attempts, hasErrors);

  return { form, errors, shake, update, fillDemo, submit };
};

export type ShippingFormState = ReturnType<typeof useShippingForm>;
