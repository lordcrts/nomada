import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { formatCents } from '../../lib/money';

interface ProductDetailsProps {
  readonly description: string;
  readonly deliveryFeeInCents: number;
}

/** Acordeón con detalles del producto, envíos/cambios y cuidados (una sección abierta a la vez). */
export const ProductDetails = ({ description, deliveryFeeInCents }: ProductDetailsProps) => {
  const [openSection, setOpenSection] = useState('details');
  const sections = [
    { key: 'details', title: 'Detalles del producto', body: description },
    {
      key: 'shipping',
      title: 'Envíos y cambios',
      body: `Envío estándar a toda Colombia por ${formatCents(deliveryFeeInCents)}, en 3 a 5 días hábiles. Si la talla no te queda, el primer cambio es sin costo durante 30 días.`,
    },
    {
      key: 'care',
      title: 'Cuidado',
      body: 'Limpia con un paño húmedo y deja secar a la sombra. Usa un cepillo suave en las zonas de gamuza.',
    },
  ];

  return (
    <div className="nm-rise nm-d8 border-t border-line">
      {sections.map((s) => {
        const open = openSection === s.key;
        return (
          <div key={s.key} className="border-b border-line">
            <button
              type="button"
              className="nm-acc-btn"
              aria-expanded={open}
              onClick={() => setOpenSection(open ? '' : s.key)}
            >
              <span>{s.title}</span>
              <span className={`nm-chev ${open ? 'open' : ''}`}>
                <Icon name="chevron" />
              </span>
            </button>
            {open ? <p className="nm-acc-body">{s.body}</p> : null}
          </div>
        );
      })}
    </div>
  );
};
