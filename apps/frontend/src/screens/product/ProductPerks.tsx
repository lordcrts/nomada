import { Icon, type IconName } from '../../components/Icon';

const PERKS: { icon: IconName; text: string }[] = [
  { icon: 'truck', text: 'Envío a todo el país' },
  { icon: 'swap', text: 'Cambio de talla sin costo' },
  { icon: 'shield', text: 'Pago 100% seguro' },
];

/** Tres beneficios: filas apiladas en teléfonos muy pequeños, tres columnas desde 360px. */
export const ProductPerks = () => (
  <div className="nm-rise nm-d7 grid grid-cols-1 gap-2 min-[360px]:grid-cols-3">
    {PERKS.map(({ icon, text }) => (
      <div key={icon} className="nm-perk">
        <span className="nm-perk-ic">
          <Icon name={icon} size={18} />
        </span>
        {text}
      </div>
    ))}
  </div>
);
