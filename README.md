# Nómada · Monorepo de checkout

Tienda de un solo producto (la sneaker *Nómada Low 01*, 3 colores × 9 tallas) con pagos con tarjeta de crédito a través del sandbox de una pasarela de pagos.

| App | Stack | Documentación |
|---|---|---|
| `apps/backend` | NestJS 11 · Prisma 7 · PostgreSQL 17 · arquitectura hexagonal · ROP (`neverthrow`) · Jest | [apps/backend/README.md](apps/backend/README.md) |
| `apps/frontend` | React 19 · Redux Toolkit · Tailwind CSS v4 · Vite · Jest + RTL | [apps/frontend/README.md](apps/frontend/README.md) |

## Despliegue

| Qué | URL |
|---|---|
| Tienda (SPA) | https://d2i7qg4qorzq4u.cloudfront.net |
| Swagger de la API | https://d2i7qg4qorzq4u.cloudfront.net/api/v1/docs |

AWS en la capa gratuita: CloudFront + S3 (frontend), EC2 (backend NestJS) y RDS PostgreSQL. La guía completa, paso a paso, está en [DEPLOY.md](DEPLOY.md).

## Inicio rápido

```bash
npm install
npm run db:up                                        # Postgres en Docker (localhost:5433)
cp apps/backend/.env.example apps/backend/.env       # completa las llaves PAYMENT_* del sandbox
cp apps/frontend/.env.example apps/frontend/.env
cd apps/backend && npx prisma migrate dev && npx prisma db seed && cd ../..
npm run backend:dev                                  # http://localhost:3000/api/v1/docs
npm run frontend:dev                                 # http://localhost:4000
```

## Pruebas

```bash
npm test          # backend + frontend, con cobertura (umbral 80 %)
npm run format    # Prettier para todo el monorepo
```

| App | Pruebas | Sentencias | Ramas | Funciones | Líneas |
|---|---|---|---|---|---|
| Backend | 127 ✅ | 99,79 % | 88,83 % | 100 % | 99,75 % |
| Frontend | 70 ✅ | 95,56 % | 90,9 % | 91,76 % | 96,23 % |
