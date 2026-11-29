import { useEffect, useRef, useState } from 'react';

/**
 * Devuelve una clase que alterna entre dos clases de keyframes idénticas cada vez que
 * cambia `value`, lo que reinicia una animación CSS (bump, shake) en cada cambio.
 */
export const useRestartingClass = (value: unknown, a: string, b: string): string => {
  const [flip, setFlip] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setFlip((f) => !f);
  }, [value]);
  return flip ? a : b;
};
