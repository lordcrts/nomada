# Despliegue en AWS (capa gratuita)

Guía para desplegar el ambiente completo desde cero: **PostgreSQL (RDS)**, **backend NestJS (EC2)** y **frontend React (S3 + CloudFront)**, sin salir de la capa gratuita de AWS.

**Ambiente desplegado**

| Qué | URL |
|---|---|
| Tienda (SPA) | https://d2i7qg4qorzq4u.cloudfront.net |
| API | https://d2i7qg4qorzq4u.cloudfront.net/api/v1 |
| Swagger | https://d2i7qg4qorzq4u.cloudfront.net/api/v1/docs |

## Arquitectura

```
                 https://dxxxx.cloudfront.net  (HTTPS gratis, un solo dominio)
                              │
                     ┌────────┴─────────┐
                     │    CloudFront    │
                     └───┬──────────┬───┘
            /* (estático) │          │ /api/*  (sin caché)
                     ┌────┴───┐  ┌───┴────────────────┐      ┌──────────────────────┐
                     │   S3   │  │ EC2 t3.micro        │─────▶│ RDS PostgreSQL 17    │
                     │ (SPA)  │  │ NestJS + PM2 :3000  │ 5432 │ db.t4g.micro, privada│
                     └────────┘  └─────────────────────┘      └──────────────────────┘
```

| Pieza | Servicio | Tamaño | Por qué |
|---|---|---|---|
| Base de datos | RDS PostgreSQL 17 | `db.t4g.micro`, 20 GB, Single-AZ, **sin acceso público** | Elegible para la capa gratuita; al ser privada no paga IP pública |
| Backend | EC2 + PM2 | `t3.micro`, Amazon Linux 2023, 8 GB | Elegible para la capa gratuita |
| Frontend | S3 privado | ~2 MB de archivos estáticos | La SPA compilada por Vite |
| Entrada única | CloudFront | dominio `*.cloudfront.net` | HTTPS gratis; sirve la SPA y reenvía `/api/*` a la EC2, así no hay problemas de CORS |

El navegador solo conoce el dominio de CloudFront; la EC2 solo acepta tráfico de CloudFront y RDS solo de la EC2.

**No se usan a propósito** (cobran aunque no se usen): balanceador de carga, NAT Gateway, Elastic Beanstalk con balanceador, RDS Multi-AZ y WAF.

## Paso 0: cuenta y protección de costos

La capa gratuita depende de la fecha de la cuenta:

| Cuenta creada | Programa | Qué cubre |
|---|---|---|
| Antes del 15/07/2025 | Free Tier clásico (12 meses) | 750 h/mes de EC2 y RDS micro, 20 GB de RDS, 5 GB de S3, 750 h/mes de IPv4 pública en EC2 |
| Desde el 15/07/2025 | Free Plan con créditos | 100 USD de créditos (ampliables a 200); RDS PostgreSQL `db.t4g.micro` es elegible |

En ambos casos CloudFront incluye 1 TB y 10 millones de peticiones al mes sin costo.

1. **Billing → Budgets → Create budget → "Zero spend budget"** con tu correo.
2. **Billing → Billing preferences → activar "Free Tier usage alerts"**.
3. Trabajar en **una sola región**: `us-east-1`.
4. No usar la cuenta raíz: crear un usuario IAM con acceso administrativo y MFA.

## Paso 1: infraestructura base

Todo en la **VPC por defecto** de `us-east-1`.

### 1.1 Grupos de seguridad (EC2 → Security Groups)

| Grupo | Regla de entrada | Para qué |
|---|---|---|
| `sg-backend` | TCP **3000** desde el prefix list `com.amazonaws.global.cloudfront.origin-facing` | Solo CloudFront llega a la API |
| `sg-backend` | TCP **22** desde *My IP* | SSH solo desde tu equipo |
| `sg-db` | TCP **5432** desde el grupo `sg-backend` | Solo el backend llega a PostgreSQL |

### 1.2 PostgreSQL (RDS → Create database → Standard create)

- PostgreSQL **17**, plantilla **Free tier** (o **Free plan**), instancia **`db.t4g.micro`**, **Single-AZ**.
- **20 GB** gp3, sin *storage autoscaling*.
- Usuario `checkout` y una contraseña fuerte.
- **Public access: No**, security group **`sg-db`**.
- *Initial database name*: `checkout`; backups de 1 día; Performance Insights y Enhanced monitoring desactivados.

Copiar el **endpoint** cuando quede *Available*.

### 1.3 Servidor del backend (EC2 → Launch instance)

- **Amazon Linux 2023**, **`t3.micro`**, key pair `nomada.pem`, security group **`sg-backend`**, disco 8 GB gp3.
- **Elastic IPs → Allocate → Associate** con la instancia (la IP no cambia al reiniciar).

Copiar el **Public IPv4 DNS** (`ec2-x-x-x-x.compute-1.amazonaws.com`).

### 1.4 Bucket del frontend (S3 → Create bucket)

- Nombre único en `us-east-1`, **Block all public access activado** (el bucket es privado; solo CloudFront lo lee).

### 1.5 CloudFront (Create distribution)

1. **Origen 1:** el bucket de S3 con **Origin access control (OAC)**. Copiar la política que propone CloudFront en **S3 → Permissions → Bucket policy**.
2. **Default root object: `index.html`** (sin esto, la raíz `/` responde `AccessDenied`).
3. **Price class:** North America and Europe. **WAF:** desactivado.
4. **Origen 2 (backend):** el Public IPv4 DNS de la EC2, **HTTP only**, **puerto 3000**.
5. **Behavior `/api/*`** → origen EC2, *Redirect HTTP to HTTPS*, métodos GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE, cache policy **CachingDisabled**, origin request policy **AllViewerExceptHostHeader**.

Copiar el **dominio** (`dxxxx.cloudfront.net`) y el **ID** de la distribución.

## Paso 2: preparar la EC2 y desplegar el backend

Conectarse: `ssh -i nomada.pem ec2-user@<ELASTIC-IP>`.

### 2.1 Instalar lo necesario

```bash
# swap de 2 GB: con 1 GB de RAM, compilar puede quedarse sin memoria
sudo dd if=/dev/zero of=/swapfile bs=1M count=2048 && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile swap swap defaults 0 0' | sudo tee -a /etc/fstab

# Node 24, git y PM2
curl -fsSL https://rpm.nodesource.com/setup_24.x | sudo bash -
sudo dnf install -y nodejs git
sudo npm i -g pm2

# certificado de RDS (la conexión a PostgreSQL va cifrada)
curl -o ~/rds-ca.pem https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem

# código
git clone https://github.com/lordcrts/nomada.git && cd nomada
npm ci
```

### 2.2 Variables de entorno

Crear `~/nomada/apps/backend/.env` (no está en el repositorio) y protegerlo con `chmod 600`:

```bash
NODE_ENV=production
PORT=3000
CORS_ORIGINS=https://dxxxx.cloudfront.net
DATABASE_URL=postgresql://checkout:<PASSWORD>@<ENDPOINT-RDS>:5432/checkout?sslmode=verify-full&sslrootcert=/home/ec2-user/rds-ca.pem
BASE_FEE_IN_CENTS=300000
DELIVERY_FEE_IN_CENTS=1000000
MAX_UNITS_PER_ORDER=5
PAYMENT_API_URL=<URL del sandbox de la pasarela>
PAYMENT_PUBLIC_KEY=<llave pública>
PAYMENT_PRIVATE_KEY=<llave privada>
PAYMENT_INTEGRITY_SECRET=<secreto de integridad>
PAYMENT_EVENTS_SECRET=<secreto de eventos>
```

### 2.3 Base de datos, build y arranque

```bash
cd ~/nomada/apps/backend
npx prisma migrate deploy      # crea las tablas en RDS
npx prisma db seed             # carga Nómada Low 01 y sus 27 variantes
npm run build
pm2 start dist/main.js --name api
pm2 save
pm2 startup                    # ejecutar el comando que imprime
curl localhost:3000/api/v1/health   # {"status":"ok"}
```

PM2 reinicia la API si se cae y la levanta cuando la EC2 se reinicia. Logs: `pm2 logs api`.

## Paso 3: permisos de la EC2 para publicar el frontend

El frontend se compila y se sube desde la EC2. En lugar de guardar llaves de AWS en el servidor (`aws configure`), la instancia recibe credenciales temporales de un **rol IAM** con privilegio mínimo.

1. **IAM → Roles → Create role** → *AWS service* → **EC2** → sin políticas → nombre `nomada-ec2-deploy`.
2. En el rol: **Add permissions → Create inline policy → JSON** (nombre `nomada-front-deploy`):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:ListBucket"],
      "Resource": "arn:aws:s3:::<BUCKET>"
    },
    {
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:DeleteObject", "s3:GetObject"],
      "Resource": "arn:aws:s3:::<BUCKET>/*"
    },
    {
      "Effect": "Allow",
      "Action": ["cloudfront:CreateInvalidation"],
      "Resource": "arn:aws:cloudfront::<ID-CUENTA>:distribution/<ID-DISTRIBUCION>"
    }
  ]
}
```

3. **EC2 → Instances → Actions → Security → Modify IAM role** → `nomada-ec2-deploy`.
4. Verificar en la EC2: `aws sts get-caller-identity` debe mostrar `assumed-role/nomada-ec2-deploy`.

## Paso 4: desplegar el frontend

`VITE_API_URL=/api/v1` hace que la SPA llame a la API por el mismo dominio de CloudFront.

```bash
cd ~/nomada/apps/frontend
VITE_API_URL=/api/v1 npm run build

# archivos con hash: caché de un año; index.html: siempre fresco
aws s3 sync dist s3://<BUCKET> --delete --exclude index.html --cache-control "public,max-age=31536000,immutable"
aws s3 cp dist/index.html s3://<BUCKET>/index.html --cache-control "no-cache"
aws cloudfront create-invalidation --distribution-id <ID-DISTRIBUCION> --paths "/index.html"
```

Vite le pone un hash al nombre de cada archivo de `assets/`, así que pueden cachearse un año; `index.html` se pide siempre de nuevo para que el navegador descubra los archivos nuevos.

## Paso 5: verificación

| Qué | Cómo | Esperado |
|---|---|---|
| API | `curl https://dxxxx.cloudfront.net/api/v1/health` | `{"status":"ok"}` |
| Datos y stock | `curl https://dxxxx.cloudfront.net/api/v1/products` | Nómada Low 01 con 27 variantes |
| Swagger | `https://dxxxx.cloudfront.net/api/v1/docs` | Documentación interactiva |
| Frontend | `https://dxxxx.cloudfront.net` | La tienda carga con fotos y stock |
| Compra aprobada | Talla → carrito → envío (autocompletar) → tarjeta 4242 → pagar | "¡Pago aprobado!" y el stock de esa talla baja |
| Compra rechazada | Igual con la tarjeta 4111 | "Pago rechazado" y el stock no cambia |
| Recarga | Recargar a mitad del checkout | Retoma el paso donde estaba |

## Actualizar después de cada cambio

En la EC2:

```bash
cd ~/nomada && git pull && npm ci

# backend
cd apps/backend
npx prisma migrate deploy      # solo aplica migraciones nuevas
npm run build
pm2 restart api

# frontend: repetir el paso 4
```

Un cambio solo en el `.env` del backend no requiere build: `pm2 restart api --update-env`.

## Problemas comunes

| Síntoma | Causa | Solución |
|---|---|---|
| `AccessDenied` (XML) al abrir la raíz `/` | Falta el *Default root object* | CloudFront → General → Edit → Default root object: `index.html`; luego invalidar `/*` |
| `AccessDenied` en cualquier archivo | Falta la política del bucket para OAC | Pegar en S3 la política que propone CloudFront |
| `Unable to locate credentials` en la EC2 | La instancia no tiene rol IAM | Paso 3 |
| `502` o `504` en `/api/*` | La API no corre o el security group bloquea a CloudFront | `pm2 status`, `curl localhost:3000/api/v1/health` y revisar `sg-backend` |
| La página carga sin productos | `VITE_API_URL` mal puesto en el build | Recompilar con `VITE_API_URL=/api/v1` |
| `P1001` o timeout en `prisma migrate deploy` | La EC2 no llega a RDS | `sg-db` debe permitir 5432 desde `sg-backend` |
| Error de certificado al conectar a RDS | Falta `rds-ca.pem` o la ruta es incorrecta | Paso 2.1 y `sslrootcert` en `DATABASE_URL` |
| `npm run build` se detiene sin mensaje | Sin memoria en la `t3.micro` | Activar el swap del paso 2.1 (`free -h`) |
| Se ve la versión anterior del frontend | `index.html` en caché | Invalidar `/index.html` y recargar con Ctrl+Shift+R |

## Costos y cómo apagar todo

Costo esperado: **0 USD** dentro de la capa gratuita (o descontado de los créditos del Free Plan).

| Recurso | Lo gratuito | Dónde podría cobrar |
|---|---|---|
| EC2 `t3.micro` | 750 h/mes | Una segunda instancia o un tipo mayor |
| IPv4 pública / Elastic IP | 750 h/mes en EC2 | Una Elastic IP **sin asociar** o una IP pública en RDS |
| RDS `db.t4g.micro` + 20 GB | 750 h/mes y 20 GB | Multi-AZ, otra instancia o más almacenamiento |
| S3 | 5 GB | — |
| CloudFront | 1 TB y 10 M de peticiones al mes | — |

Al terminar la evaluación, borrar en este orden: distribución de CloudFront (*Disable* y luego *Delete*), bucket de S3 (vaciar y borrar), instancia EC2 (*Terminate*) y **Release** de la Elastic IP, base de RDS, grupos de seguridad y el rol IAM.

## Mejora futura: CI/CD con GitHub Actions

Automatizar el despliegue no tiene costo (el repositorio es público, así que los minutos de GitHub Actions son gratis):

- **CI en cada PR:** Prettier, typecheck, pruebas con cobertura de backend y frontend, y build; *branch protection* para que `main` solo acepte PRs en verde.
- **Despliegue al mergear a `main`:** subir el frontend a S3 con invalidación de CloudFront y actualizar el backend en la EC2 con **SSM Run Command** (sin abrir SSH a internet).
- **Sin llaves en el repositorio:** GitHub se autentica en AWS con **OIDC** y un rol IAM limitado al bucket, la distribución y la instancia.
