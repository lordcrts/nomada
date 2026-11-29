# SPA de checkout (frontend)

React 19 · TypeScript · Redux Toolkit (+ RTK Query) · Tailwind CSS v4 · Vite · Jest + React Testing Library. Mobile first (referencia: iPhone SE 375×667), responsive hasta escritorio.

## Flujo

```
1. Página de producto ──► bottom sheet del carrito ──► "Pagar con tarjeta de crédito"
2. Modal de checkout: Envío ──► Tarjeta (tarjeta 3D, detección VISA/Mastercard, Luhn)
3. Backdrop de resumen: producto + tarifa base + tarifa de envío ──► Pagar
4. Procesando (pasos reales) ──► Aprobado / Rechazado
5. De vuelta a la página de producto con el stock actualizado
```

| Paso | Qué ocurre contra la API |
|---|---|
| Carga | `GET /products` (variantes + stock), `GET /checkout/config` (tarifas, límite de unidades, llave pública) |
| Tarjeta → "Revisar pedido" | El navegador tokeniza la tarjeta **directamente con el proveedor de pagos** (`POST {provider}/tokens/cards`, llave pública). Los datos crudos de la tarjeta nunca llegan a nuestra API, a Redux ni a localStorage |
| Resumen | `GET /payments/acceptance-tokens` → dos consentimientos con enlaces a los documentos del proveedor |
| Pagar | `POST /transactions` (PENDING) → `POST /transactions/:id/payment` (token) → consulta `GET /transactions/:id` mientras siga en PENDING |
| Volver al producto | RTK Query invalida `Product` → se vuelve a pedir el stock |

## Estructura

```
src/
├── app/                store (Redux Toolkit + middleware de RTK Query), hooks tipados, persistencia segura
├── features/
│   ├── cart/           slice del carrito: selección de producto (color, talla, cantidad), línea del carrito, drawer
│   └── checkout/       slice del checkout (pantallas, pasos, envío, pago, pedido, resultado),
│                       thunks (tokenizar, pagar, reanudar) y hooks de formulario (use-card-form, use-shipping-form)
├── services/           api.ts (endpoints de RTK Query) · card-tokenizer.ts (tokenización con el proveedor)
├── lib/                helpers puros: card (franquicia, Luhn, formato, validación), shipping, money, catalog
├── components/         UI compartida: Icon, BrandLogo, Field, QuantityStepper, AddToCartButton, shake, hooks
├── screens/
│   ├── product/        ProductScreen + TopBar, ProductGallery, MarqueeBand, ProductHeading,
│   │                   ColorPicker, SizePicker, ProductPerks, ProductDetails, use-add-to-cart
│   ├── checkout/       CheckoutModal, CheckoutHeader, ShippingStep, PaymentStep, SummaryBackdrop,
│   │                   PriceBreakdown, OrderAside (escritorio)
│   ├── CartSheet, ProcessingScreen, ResultScreen
├── styles/             tokens del tema de Tailwind v4 + estilos de componentes + todas las animaciones con keyframes
└── test/               setup de Jest, mock del router de fetch, fixtures, helper de render
```

**Estado (Flux).** Dos slices, cada uno con una sola responsabilidad: `cart` (lo que el cliente está comprando) y `checkout` (en qué punto del flujo de pago está y su resultado). El checkout guarda una copia de la línea que se está pagando (`order`), para poder vaciar el carrito apenas se aprueba el pago. Los datos del servidor (productos, configuración, acceptance tokens, transacciones) viven en la caché de RTK Query. Los efectos secundarios corren en thunks con dependencias inyectadas (`sleep`, `tokenize`) para que los tests las reemplacen.

**Resiliencia ante recargas.** Ambos slices se guardan en `localStorage` en cada cambio y se restauran al cargar. **Nunca se guarda el número de tarjeta, el CVV ni el token** (el token es de un solo uso). Una recarga en el resumen vuelve al paso de la tarjeta. Una recarga durante el procesamiento se reanuda consultando la transacción guardada.

**Layout.** Todo el layout usa las utilidades de flexbox / grid de Tailwind (tallas con `grid-cols-5`, miniaturas con `grid-cols-4`, página de producto a dos columnas con `lg:grid`, filas flex en todas partes). Los estilos de los componentes y las ~30 animaciones están escritos a mano en CSS. Ejemplos: colores del tema animables con `@property` (cambiar de colorway cambia el tema de la UI), giro 3D de la tarjeta, vuelo al carrito calculado a partir de rects del DOM, backdrop de Material, confeti, dibujo de trazos SVG y entradas escalonadas. Se respeta `prefers-reduced-motion`.

## Ejecución

```bash
cp apps/frontend/.env.example apps/frontend/.env   # VITE_API_URL=http://localhost:3000/api/v1
npm run frontend:dev                                # http://localhost:4000 (el backend debe estar corriendo)
npm run frontend:test                               # Jest + cobertura
npm run frontend:build
npm run format                                      # Prettier (configuración compartida en la raíz del repo)
```

## Tests

**Resultado: 70 tests en 7 suites, todos pasan.** Jest falla la ejecución por debajo del 80 % (umbral global).

| Métrica | Cobertura |
|---|---|
| Sentencias | **95,56 %** (949/993) |
| Ramas | **90,9 %** (450/495) |
| Funciones | **91,76 %** (223/243) |
| Líneas | **96,23 %** (793/824) |

Qué se cubre: helpers puros (franquicia de la tarjeta, Luhn, vencimiento, formato, validación del envío), ambos slices, persistencia (el token de la tarjeta nunca se escribe), tokenización de la tarjeta contra un proveedor mockeado, todos los caminos de los thunks (aprobado, rechazado, sin stock, proveedor caído, pago que falla después del cobro, polling, reanudación tras recarga) y flujos completos de UI con React Testing Library: producto → carrito → envío → tarjeta → resumen → resultado, reintento con otra tarjeta, errores de validación y estados de carga/error.

Tarjetas de sandbox (botones en el paso de la tarjeta): `4242 4242 4242 4242` → aprobada · `4111 1111 1111 1111` → rechazada.
