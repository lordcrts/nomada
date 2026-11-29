type Handler = (
  body: unknown,
  url: URL,
) => { status?: number; body: unknown } | Promise<{ status?: number; body: unknown }>;

export type Routes = Record<string, Handler>;

/**
 * Reemplaza el fetch global por un mini router indexado por "METHOD /path" (ruta relativa a /api/v1).
 * Las rutas desconocidas responden 404, así un mock faltante falla de forma evidente.
 */
export const mockApi = (routes: Routes) => {
  const calls: { key: string; body: unknown }[] = [];
  const fetchMock = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(String(input), init);
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const key = `${request.method} ${path}`;
    const text = await request.text();
    const body = text ? JSON.parse(text) : undefined;
    calls.push({ key, body });
    const handler = routes[key];
    const result = handler ? await handler(body, url) : { status: 404, body: { message: 'not mocked', key } };
    return new Response(JSON.stringify(result.body), {
      status: result.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  return { fetchMock, calls };
};
