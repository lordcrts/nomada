import { useEffect, useRef, useState } from 'react';
import { shakeClass } from '../../components/shake';
import { SIZE_GUIDE } from '../../lib/catalog';
import type { ProductVariant } from '../../types';

interface SizePickerProps {
  readonly sizes: ProductVariant[];
  readonly selected: ProductVariant | undefined;
  readonly onSelect: (size: string) => void;
  /**
   * Se incrementa cuando el cliente toca "Elige tu talla": el selector se desplaza a la vista,
   * se sacude para llamar la atención y enfoca la primera talla disponible.
   */
  readonly nudge?: number;
}

/** Grilla de tallas (las agotadas, deshabilitadas) con la guía de tallas desplegable. */
export const SizePicker = ({ sizes, selected, onSelect, nudge = 0 }: SizePickerProps) => {
  const [guideOpen, setGuideOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (nudge === 0) return;
    const root = rootRef.current;
    root?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    root?.querySelector<HTMLButtonElement>('.nm-size:not(:disabled)')?.focus({ preventScroll: true });
  }, [nudge]);

  return (
    <div ref={rootRef} className="nm-rise nm-d5 flex scroll-mt-24 flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <span className="nm-label">Talla (EU)</span>
        <button
          type="button"
          className="nm-link"
          aria-expanded={guideOpen}
          onClick={() => setGuideOpen((o) => !o)}
        >
          Guía de tallas
        </button>
      </div>
      <div className={`grid grid-cols-5 gap-2 ${shakeClass(nudge, !selected)}`}>
        {sizes.map((v) => {
          const on = v.id === selected?.id;
          return (
            <button
              key={v.id}
              type="button"
              className={`nm-size nm-press ${on ? 'on' : ''}`}
              disabled={v.stock === 0}
              aria-pressed={on}
              aria-label={v.stock === 0 ? `Talla ${v.size}, agotada` : `Talla ${v.size}`}
              onClick={() => onSelect(v.size)}
            >
              {v.size}
            </button>
          );
        })}
      </div>
      {selected ? (
        <p key={selected.id} className="nm-rise text-[13px] text-muted">
          Talla {selected.size} · para pies de {SIZE_GUIDE[selected.size] ?? '—'} cm
        </p>
      ) : null}
      {guideOpen ? (
        <div className="nm-rise grid grid-cols-3 gap-x-3 gap-y-2 rounded-2xl bg-white p-3.5 text-[13px]">
          {Object.entries(SIZE_GUIDE).map(([eu, cm]) => (
            <div key={eu} className="flex justify-between">
              <span className="font-bold">{eu}</span>
              <span className="text-muted">{cm} cm</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
};
