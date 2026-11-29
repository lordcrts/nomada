const COP = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

/** 28990000 centavos -> "$289.900" */
export const formatCents = (cents: number): string => `$${COP.format(Math.round(cents / 100))}`;
