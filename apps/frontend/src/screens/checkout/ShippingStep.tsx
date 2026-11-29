import { useRef } from 'react';
import { SelectField, TextField } from '../../components/Field';
import { Icon } from '../../components/Icon';
import { useShippingForm } from '../../features/checkout/use-shipping-form';
import { formatCents } from '../../lib/money';
import { REGIONS } from '../../lib/shipping';

interface ShippingStepProps {
  readonly deliveryFeeInCents: number;
  readonly totalInCents: number;
}

export const ShippingStep = ({ deliveryFeeInCents, totalInCents }: ShippingStepProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { form, errors, shake, update, fillDemo, submit } = useShippingForm(() =>
    scrollRef.current?.scrollTo?.({ top: 0, behavior: 'smooth' }),
  );

  return (
    <form className="absolute inset-0" onSubmit={submit} noValidate aria-label="Datos de envío">
      <div ref={scrollRef} className="nm-scroll px-5 pb-[132px] pt-[146px] lg:px-10">
        <div className="flex flex-col gap-3">
          <h2 className="nm-h2 nm-rise">¿A dónde lo enviamos?</h2>
          <div className="nm-rise nm-d1">
            <button type="button" className="nm-demo nm-press" onClick={fillDemo}>
              <Icon name="sparkle" size={16} />
              Autocompletar con datos de prueba
            </button>
          </div>

          <div className="nm-rise nm-d2 mt-1 flex flex-col gap-3">
            <TextField
              id="ship-name"
              label="Nombre y apellido"
              autoComplete="name"
              value={form.fullName}
              error={errors.fullName}
              onChange={(e) => update('fullName', e.target.value)}
            />
            <TextField
              id="ship-phone"
              label="Celular (+57)"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              value={form.phone}
              error={errors.phone}
              onChange={(e) => update('phone', e.target.value)}
            />
            <TextField
              id="ship-email"
              label="Correo electrónico"
              type="email"
              autoComplete="email"
              value={form.email}
              error={errors.email}
              onChange={(e) => update('email', e.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <SelectField
                id="ship-region"
                label="Departamento"
                autoComplete="address-level1"
                value={form.region}
                error={errors.region}
                onChange={(e) => update('region', e.target.value)}
              >
                <option value="">Elige…</option>
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </SelectField>
              <TextField
                id="ship-city"
                label="Ciudad"
                autoComplete="address-level2"
                value={form.city}
                error={errors.city}
                onChange={(e) => update('city', e.target.value)}
              />
            </div>
            <TextField
              id="ship-address"
              label="Dirección"
              autoComplete="street-address"
              value={form.address}
              error={errors.address}
              onChange={(e) => update('address', e.target.value)}
            />
            <TextField
              id="ship-extra"
              label="Apto, torre o indicaciones (opcional)"
              value={form.addressExtra}
              onChange={(e) => update('addressExtra', e.target.value)}
            />
          </div>

          <h3 className="nm-h3 nm-rise nm-d3 mt-[18px]">Método de envío</h3>
          <div className="nm-rise nm-d4 nm-opt" aria-label="Envío estándar seleccionado">
            <span className="nm-radio" />
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-[15px] font-bold">Estándar</span>
              <span className="text-[13px] text-muted">3 a 5 días hábiles a toda Colombia</span>
            </span>
            <span className="text-sm font-bold">{formatCents(deliveryFeeInCents)}</span>
          </div>
        </div>
      </div>

      <div className="nm-bar absolute inset-x-0 bottom-0 z-[5]">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-medium text-muted">Total</span>
          <span className="nm-disp nm-bar-total text-lg font-bold">{formatCents(totalInCents)}</span>
        </div>
        <button type="submit" className={`nm-cta nm-press ${shake}`}>
          Continuar al pago
          <Icon name="arrow" size={18} className="nm-cta-ico" />
        </button>
      </div>
    </form>
  );
};
