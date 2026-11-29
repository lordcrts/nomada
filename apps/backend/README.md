# Checkout API (backend)

NestJS 11 · TypeScript · PostgreSQL 17 · Prisma 7 · Jest · Arquitectura hexagonal (Ports & Adapters) · Railway Oriented Programming (`neverthrow`).

## Arquitectura

```
src/
├── domain/                     # Núcleo de negocio puro (sin imports del framework)
│   ├── models/                 # Product, Customer, Transaction, Delivery + reglas de estado
│   ├── services/pricing.ts     # Validación de cantidad + montos (producto + tarifa base + envío)
│   ├── errors/                 # DomainError (carril de fallo tipado)
│   └── ports/                  # Interfaces que necesita el núcleo: repositorios + PaymentGateway
├── application/                # Casos de uso (solo orquestación, sin framework)
│   ├── use-cases/              # products, transactions (create / pay / get), customers, deliveries, payments
│   ├── services/               # TransactionSettlementService (aprobar / rechazar / idempotencia)
│   └── shared/
├── infrastructure/             # Adaptadores
│   ├── http/                   # Adaptador primario: controllers, validación de DTO, DomainError -> HTTP
│   │   └── http.module.ts      # Composition root: conecta casos de uso con puertos mediante factories
│   ├── persistence/            # Adaptador secundario: repositorios Prisma (liquidación atómica)
│   ├── payment-gateway/        # Adaptador secundario: cliente REST del proveedor de pagos
│   └── config/                 # Validación del entorno (falla de inmediato al arrancar)
├── bootstrap.ts                # Cabeceras de seguridad, CORS, validation pipe, Swagger
└── main.ts
```

**Regla de dependencias:** `infrastructure → application → domain`. Las capas de dominio y aplicación nunca importan NestJS ni Prisma, así que se prueban con mocks simples de los puertos.

**ROP:** cada puerto devuelve `ResultAsync<T, DomainError>`. Los casos de uso encadenan pasos con `andThen` / `map` / `orElse`; el primer fallo cambia al carril de error y omite el resto. Solo el adaptador HTTP sale del railway (`resolveOrThrow`) y mapea `DomainError.code` a un código de estado:

| DomainError | HTTP |
|---|---|
| `NOT_FOUND` | 404 |
| `VALIDATION_ERROR` | 422 |
| `INSUFFICIENT_STOCK`, `INVALID_STATE` | 409 |
| `PAYMENT_GATEWAY_ERROR` | 502 |
| `PERSISTENCE_ERROR` | 500 |

## Flujo de pago

1. `POST /transactions` → valida el producto, la **variante seleccionada (color + talla)** y su stock, hace upsert del cliente, calcula los montos y guarda la transacción en **PENDING** con su entrega (PENDING).
2. La SPA tokeniza la tarjeta **directamente con el proveedor** usando la llave pública; la API solo recibe `tok_...` (los datos de la tarjeta nunca llegan al backend).
3. `POST /transactions/:id/payment` → vuelve a verificar el stock, crea la transacción en el proveedor (con firma de integridad), la vincula (lock optimista: sin cobro doble), consulta periódicamente hasta obtener un estado final y liquida:
   - **APPROVED** → en una sola transacción de BD: estado APPROVED, `stock = stock - qty` de la variante solo si `stock >= qty`, entrega **ASSIGNED**.
   - **DECLINED / VOIDED / ERROR** → estado actualizado, entrega **CANCELLED**, stock intacto.
   - Aprobada pero la talla se agotó mientras tanto → **ERROR** con un mensaje que indica que se requiere reembolso.
4. `GET /transactions/:id` → si sigue en PENDING, primero sincroniza con el proveedor. La SPA lo usa para recuperarse tras recargar la página.

## Modelo de datos

```
products (id PK, name, description, image_url, price_in_cents, currency)
product_variants (id PK, product_id FK, color_key, color_name, color_hex, size, stock,
                  UNIQUE(product_id, color_key, size))
customers (id PK, email UNIQUE, full_name, phone_number)
transactions (id PK, reference UNIQUE, product_id FK, variant_id FK, customer_id FK, quantity,
              product_amount_in_cents, base_fee_in_cents, delivery_fee_in_cents, total_in_cents,
              currency, status[PENDING|APPROVED|DECLINED|VOIDED|ERROR], status_message,
              provider_transaction_id UNIQUE, card_brand, card_last_four)
deliveries (id PK, transaction_id FK UNIQUE, customer_id FK, product_id FK, variant_id FK, quantity,
            recipient_name, address_line_1, address_line_2, city, region, postal_code, country,
            phone_number, status[PENDING|ASSIGNED|CANCELLED])
```

Product 1─N ProductVariant, ProductVariant 1─N Transaction, Customer 1─N Transaction, Transaction 1─1 Delivery. Los montos son enteros en centavos.

**El stock vive en cada variante** (p. ej. *Océano / 41*): la API expone `product.stock` como la suma de sus variantes, y el `stock` propio de cada variante determina las tallas agotadas en la UI. El seed carga *Nómada Low 01* ($289.900) en 3 colores × 9 tallas (la talla 44 arranca agotada).

## Endpoints (`/api/v1`, Swagger UI en `/api/v1/docs`)

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/health` | Liveness |
| GET | `/products` | Productos con sus variantes y stock |
| GET | `/products/:id` | Detalle del producto (con variantes) |
| GET | `/checkout/config` | Tarifa base, tarifa de envío, límite de unidades y la llave **pública** del proveedor |
| GET | `/payments/acceptance-tokens` | Tokens y enlaces de términos + datos personales |
| POST | `/transactions` | Crea la transacción PENDING + entrega para un `variantId` |
| POST | `/transactions/:id/payment` | Paga con el token de la tarjeta (rate limit: 10/min) |
| GET | `/transactions/:id` | Transacción + entrega (sincroniza mientras está pendiente) |
| GET | `/customers/:id` | Cliente |
| GET | `/deliveries/:id` | Entrega |

## Seguridad

Cabeceras de seguridad con Helmet (HSTS, nosniff, frame-ancestors…), lista de orígenes permitidos para CORS, rate limit global, validación estricta de DTO (`whitelist` + `forbidNonWhitelisted`), límite de 10 kb para el body JSON, validación de parámetros UUID, tarjeta tokenizada en el cliente, secretos solo desde variables de entorno, sin detalles internos en respuestas 5xx y errores del proveedor registrados sin payloads.

## Ejecución local

```bash
# desde la raíz del repo
docker compose up -d postgres          # Postgres en localhost:5433
cp apps/backend/.env.example apps/backend/.env   # completar los valores PAYMENT_*
npm install
cd apps/backend
npx prisma migrate dev                 # crea el esquema
npx prisma db seed                     # productos de prueba
npm run start:dev                      # http://localhost:3000/api/v1/docs
```

## Tests

```bash
npm run test:cov
```

**Resultado: 127 tests en 15 suites, todos pasan.** Jest hace fallar la ejecución por debajo del 80 % (umbral global).

| Métrica | Cobertura |
|---|---|
| Sentencias | **99,79 %** (492/493) |
| Ramas | **88,83 %** (191/215) |
| Funciones | **100 %** (149/149) |
| Líneas | **99,75 %** (415/416) |

Qué está cubierto: reglas de dominio (precios, estados, pertenencia de variantes), cada caso de uso con puertos mockeados (cada rama del railway: no encontrado, sin stock, pago doble, proveedor caído, consultas agotadas), los repositorios Prisma con un cliente mockeado (queries atómicas exactas, lock optimista, rollback cuando se agota una talla), la pasarela de pagos con un `fetch` mockeado (firma, cabeceras, mapeo de errores) y la capa HTTP de punta a punta con supertest (validación, cabeceras de seguridad, CORS, mapeo de error → estado).

Tarjetas de prueba del sandbox: `4242 4242 4242 4242` → APPROVED, `4111 1111 1111 1111` → DECLINED.
