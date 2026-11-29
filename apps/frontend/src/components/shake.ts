/**
 * Clase de animación shake para un intento fallido. Alternar entre dos keyframes
 * idénticos reinicia la animación en cada nuevo intento.
 */
export const shakeClass = (attempts: number, active = true): string =>
  active && attempts > 0 ? (attempts % 2 ? 'nm-shakeA' : 'nm-shakeB') : '';
