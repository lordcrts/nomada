import type { CardBrand } from '../lib/card';

interface BrandLogoProps {
  readonly brand: CardBrand | null;
  readonly className?: string;
  /** "light" para fondos oscuros (vista previa de la tarjeta). */
  readonly tone?: 'light' | 'dark';
}

/** Logos genéricos de VISA / Mastercard dibujados inline, para que la detección dé feedback visual inmediato. */
export const BrandLogo = ({ brand, className = '', tone = 'dark' }: BrandLogoProps) => {
  if (brand === 'VISA') {
    return (
      <svg
        key="visa"
        className={`nm-brand-logo ${className}`}
        viewBox="0 0 64 22"
        width="56"
        height="20"
        role="img"
        aria-label="VISA"
      >
        <text
          x="32"
          y="18"
          textAnchor="middle"
          fontFamily="Arial Black, Arial, sans-serif"
          fontStyle="italic"
          fontWeight="900"
          fontSize="21"
          letterSpacing="1"
          fill={tone === 'light' ? '#FFFFFF' : '#1A1F71'}
        >
          VISA
        </text>
      </svg>
    );
  }
  if (brand === 'MASTERCARD') {
    return (
      <svg
        key="mc"
        className={`nm-brand-logo ${className}`}
        viewBox="0 0 40 24"
        width="40"
        height="24"
        role="img"
        aria-label="Mastercard"
      >
        <circle cx="14" cy="12" r="10" fill="#EB001B" />
        <circle cx="26" cy="12" r="10" fill="#F79E1B" />
        <path d="M20 4a10 10 0 0 1 0 16a10 10 0 0 1 0-16z" fill="#FF5F00" />
      </svg>
    );
  }
  return null;
};
