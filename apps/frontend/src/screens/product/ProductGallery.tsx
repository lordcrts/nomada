import { type MouseEvent, type PointerEvent, useRef } from 'react';
import { Icon } from '../../components/Icon';
import { ANGLES, type ColorOption, productImages } from '../../lib/catalog';

interface ProductGalleryProps {
  readonly productName: string;
  readonly colors: ColorOption[];
  readonly colorKey: string;
  readonly angle: number;
  readonly onAngleChange: (angle: number) => void;
}

const SWIPE_THRESHOLD = 40;

/**
 * Galería principal. Móvil: swipe + puntos. Escritorio (lg): zoom al pasar el cursor que lo sigue,
 * flechas y la etiqueta del ángulo actual. Todas las imágenes están montadas para que los cambios de color/ángulo hagan crossfade.
 */
export const ProductGallery = ({
  productName,
  colors,
  colorKey,
  angle,
  onAngleChange,
}: ProductGalleryProps) => {
  const pointerX = useRef<number | null>(null);
  const zoomRef = useRef<HTMLDivElement>(null);
  const step = (delta: number) => onAngleChange((angle + delta + ANGLES.length) % ANGLES.length);

  const onPointerDown = (e: PointerEvent) => {
    pointerX.current = e.clientX;
  };
  const onPointerUp = (e: PointerEvent) => {
    if (pointerX.current === null) return;
    const dx = e.clientX - pointerX.current;
    pointerX.current = null;
    if (Math.abs(dx) > SWIPE_THRESHOLD) step(dx < 0 ? 1 : -1);
  };
  /** El zoom en sí es CSS (≥1024px + hover); aquí solo se mueve su origen. */
  const onMouseMove = (e: MouseEvent<HTMLElement>) => {
    const zoom = zoomRef.current;
    if (!zoom) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100;
    const y = ((e.clientY - r.top) / r.height) * 100;
    zoom.style.transformOrigin = `${x.toFixed(1)}% ${y.toFixed(1)}%`;
  };

  return (
    <section
      aria-label="Galería del producto"
      className="nm-gallery relative h-[456px] touch-pan-y overflow-hidden rounded-b-[32px] bg-[var(--acc)] sm:h-[560px] lg:aspect-square lg:h-auto lg:rounded-[36px]"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onMouseMove={onMouseMove}
    >
      <div ref={zoomRef} className="nm-zoom absolute inset-0">
        <div className="nm-float absolute inset-0">
          {colors.flatMap((c) =>
            productImages(c.colorKey).map((src, i) => {
              const on = c.colorKey === colorKey && i === angle;
              return (
                <img
                  key={src}
                  src={src}
                  alt={on ? `${productName} color ${c.colorName}, vista ${ANGLES[i].toLowerCase()}` : ''}
                  className={`nm-hero-img ${on ? 'on' : ''}`}
                  draggable={false}
                />
              );
            }),
          )}
        </div>
      </div>
      <div className="nm-rise nm-d2 absolute left-4 top-[74px] flex items-center gap-2 rounded-full bg-white/95 px-3 py-2 text-[11.5px] font-bold uppercase tracking-[.08em] lg:left-[22px] lg:top-[22px]">
        <span className="nm-pulse" />
        Nuevo drop
      </div>
      <div aria-hidden="true" className="absolute inset-x-0 bottom-9 flex justify-center gap-1.5 lg:hidden">
        {ANGLES.map((name, i) => (
          <span key={name} className={`nm-dot-i ${i === angle ? 'on' : ''}`} />
        ))}
      </div>
      {/* Escritorio: etiqueta del ángulo + flechas en lugar de los puntos del swipe. */}
      <div
        aria-hidden="true"
        className="absolute bottom-[22px] left-[22px] hidden rounded-full bg-ink/80 px-3.5 py-[9px] text-[13px] font-bold tracking-[.06em] text-white lg:block"
      >
        {ANGLES[angle]}
      </div>
      <div className="absolute bottom-[22px] right-[22px] hidden gap-2.5 lg:flex">
        <button
          type="button"
          className="nm-arrow nm-press"
          aria-label="Vista anterior"
          onClick={() => step(-1)}
        >
          <Icon name="back" size={22} />
        </button>
        <button
          type="button"
          className="nm-arrow nm-press"
          aria-label="Vista siguiente"
          onClick={() => step(1)}
        >
          <Icon name="back" size={22} className="rotate-180" />
        </button>
      </div>
    </section>
  );
};
