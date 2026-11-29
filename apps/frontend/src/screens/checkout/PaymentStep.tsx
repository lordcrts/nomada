import { BrandLogo } from '../../components/BrandLogo';
import { SelectField, TextField } from '../../components/Field';
import { Icon } from '../../components/Icon';
import { INSTALLMENTS, useCardForm } from '../../features/checkout/use-card-form';
import { TEST_CARDS, previewNumber } from '../../lib/card';
import { formatCents } from '../../lib/money';

interface PaymentStepProps {
  readonly totalInCents: number;
  readonly defaultHolder: string;
}

/** Paso de tarjeta en móvil. Los datos de la tarjeta viven solo en el estado local de useCardForm (nunca en Redux/localStorage). */
export const PaymentStep = ({ totalInCents, defaultHolder }: PaymentStepProps) => {
  const {
    card,
    brand,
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
  } = useCardForm(defaultHolder);

  return (
    <form
      className="absolute inset-0"
      onSubmit={(e) => void submit(e)}
      noValidate
      aria-label="Datos de la tarjeta"
    >
      <div className="nm-scroll px-5 pb-[132px] pt-[146px] lg:px-10">
        <div className="flex flex-col gap-4">
          <h2 className="nm-h2 nm-rise">Paga con tarjeta de crédito</h2>

          <div className="nm-card-wrap" aria-hidden="true">
            <div className={`nm-card ${flipped ? 'flip' : ''}`} data-testid="card-preview">
              <div className="nm-face nm-face-f">
                <span className="nm-orb" />
                <span className="nm-orb2" />
                <div className="relative flex items-start justify-between">
                  <span className="nm-chip" />
                  <span className="flex min-h-6 items-center">
                    <BrandLogo brand={brand} tone="light" />
                  </span>
                </div>
                <div className="nm-cnum relative">{previewNumber(card.number)}</div>
                <div className="relative flex justify-between gap-3 text-[13px]">
                  <div className="flex min-w-0 flex-col gap-[3px]">
                    <span className="text-[10px] tracking-[.1em] opacity-70">TITULAR</span>
                    <span className="truncate font-semibold">{card.holder || 'NOMBRE APELLIDO'}</span>
                  </div>
                  <div className="flex flex-none flex-col gap-[3px]">
                    <span className="text-[10px] tracking-[.1em] opacity-70">VENCE</span>
                    <span className="font-semibold">{card.expiry || 'MM/AA'}</span>
                  </div>
                </div>
              </div>
              <div className="nm-face nm-face-b">
                <div className="mt-[26px] h-11 bg-black" />
                <div className="mx-[22px] mt-[18px] flex items-center gap-2.5">
                  <div className="h-10 flex-1 rounded-md bg-[repeating-linear-gradient(-45deg,#E9E3DA_0_6px,#F5F2ED_6px_12px)]" />
                  <div className="grid h-10 w-16 place-items-center rounded-md bg-white font-bold tracking-[.18em] text-ink">
                    {card.cvc ? card.cvc.replace(/./g, '•') : '•••'}
                  </div>
                </div>
                <p className="mx-[22px] mt-[18px] text-[11px] opacity-65">
                  Código de seguridad · 3 dígitos al respaldo
                </p>
              </div>
            </div>
          </div>

          <TextField
            id="card-number"
            label="Número de tarjeta"
            inputMode="numeric"
            autoComplete="cc-number"
            value={card.number}
            error={errors.number}
            end={<BrandLogo brand={brand} />}
            onChange={(e) => update('number', e.target.value)}
          />
          <TextField
            id="card-holder"
            label="Nombre en la tarjeta"
            autoComplete="cc-name"
            value={card.holder}
            error={errors.holder}
            onChange={(e) => update('holder', e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <TextField
              id="card-expiry"
              label="Vence (MM/AA)"
              inputMode="numeric"
              autoComplete="cc-exp"
              value={card.expiry}
              error={errors.expiry}
              onChange={(e) => update('expiry', e.target.value)}
            />
            <TextField
              id="card-cvc"
              label="CVV"
              inputMode="numeric"
              autoComplete="cc-csc"
              value={card.cvc}
              error={errors.cvc}
              onChange={(e) => update('cvc', e.target.value)}
              onFocus={() => setFlipped(true)}
              onBlur={() => setFlipped(false)}
            />
          </div>
          <SelectField
            id="card-installments"
            label="Cuotas"
            value={String(installments)}
            onChange={(e) => setInstallments(Number(e.target.value))}
          >
            {INSTALLMENTS.map((n) => (
              <option key={n} value={n}>
                {n === 1 ? '1 cuota' : `${n} cuotas`}
              </option>
            ))}
          </SelectField>

          <div className="nm-hint">
            <span>
              <strong>Modo sandbox.</strong> Usa una tarjeta de prueba para ver cada resultado:
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="nm-chipbtn nm-press"
                onClick={() => fillTestCard(TEST_CARDS.approved)}
              >
                Tarjeta aprobada ·· 4242
              </button>
              <button
                type="button"
                className="nm-chipbtn nm-press"
                onClick={() => fillTestCard(TEST_CARDS.declined)}
              >
                Tarjeta rechazada ·· 1111
              </button>
            </div>
          </div>

          {submitError ? (
            <p className="nm-errmsg" role="alert">
              {submitError}
            </p>
          ) : null}

          <div className="nm-rise nm-d3 mt-1 flex items-center gap-2.5 text-[13px] text-body">
            <Icon name="shield" size={18} className="text-ok" />
            Tus datos viajan cifrados directo a la pasarela. No guardamos tu tarjeta.
          </div>
        </div>
      </div>

      <div className="nm-bar absolute inset-x-0 bottom-0 z-[5]">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-medium text-muted">Total</span>
          <span className="nm-disp nm-bar-total text-lg font-bold">{formatCents(totalInCents)}</span>
        </div>
        <button
          type="submit"
          className={`nm-cta nm-press ${submitting ? 'wait' : ''} ${shake}`}
          aria-busy={submitting}
        >
          {submitting ? (
            <>
              <span className="nm-spin" />
              Validando tarjeta…
            </>
          ) : (
            <>
              Revisar pedido
              <Icon name="arrow" size={18} className="nm-cta-ico" />
            </>
          )}
        </button>
      </div>
    </form>
  );
};
