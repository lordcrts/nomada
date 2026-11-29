/** Acceso (solo Vite) a las variables de entorno de build. Los tests mapean este módulo a test/env.mock.ts. */
export const env = {
  apiUrl: (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3000/api/v1',
};
