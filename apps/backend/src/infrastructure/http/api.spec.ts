import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { errAsync, okAsync } from 'neverthrow';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../app.module';
import { configureApp } from '../../bootstrap';
import { DomainErrors } from '../../domain/errors/domain-error';
import { CUSTOMER_REPOSITORY } from '../../domain/ports/customer.repository';
import { DELIVERY_REPOSITORY } from '../../domain/ports/delivery.repository';
import { PAYMENT_GATEWAY } from '../../domain/ports/payment-gateway';
import { PRODUCT_REPOSITORY } from '../../domain/ports/product.repository';
import { TRANSACTION_REPOSITORY } from '../../domain/ports/transaction.repository';
import { IDS, makeProduct, makeTransaction, makeVariant } from '../../test-utils/fixtures';
import {
  Mocked,
  mockCustomerRepository,
  mockDeliveryRepository,
  mockPaymentGateway,
  mockProductRepository,
  mockTransactionRepository,
} from '../../test-utils/mocks';
import { APP_CONFIG, AppConfig, loadConfig } from '../config/app-config';
import { PrismaService } from '../persistence/prisma/prisma.service';
import { PaymentGateway } from '../../domain/ports/payment-gateway';
import { TransactionRepository } from '../../domain/ports/transaction.repository';
import { ProductRepository } from '../../domain/ports/product.repository';

/**
 * Tests a nivel HTTP: app Nest real (validación, cabeceras de seguridad, enrutamiento, mapeo de
 * errores, composition root) con los adaptadores secundarios reemplazados por mocks en memoria.
 */
describe('Checkout API (HTTP)', () => {
  let app: INestApplication<App>;
  let products: Mocked<ProductRepository>;
  let transactions: Mocked<TransactionRepository>;
  let gateway: Mocked<PaymentGateway>;

  const config: AppConfig = {
    ...loadConfig({
      DATABASE_URL: 'postgresql://test',
      PAYMENT_API_URL: 'https://sandbox.example.com/v1',
      PAYMENT_PUBLIC_KEY: 'pub',
      PAYMENT_PRIVATE_KEY: 'prv',
      PAYMENT_INTEGRITY_SECRET: 'int',
      CORS_ORIGINS: 'http://localhost:4000',
    }),
    polling: { attempts: 0, intervalMs: 0 },
  };

  const validBody = {
    productId: IDS.product,
    variantId: IDS.variant,
    quantity: 1,
    customer: { email: 'jane@example.com', fullName: 'Jane Doe', phoneNumber: '+573001234567' },
    delivery: {
      addressLine1: 'Calle 10 # 43A-30',
      city: 'Medellín',
      region: 'Antioquia',
      phoneNumber: '+573001234567',
    },
  };

  const payBody = {
    cardToken: 'tok_stagtest_12345',
    installments: 1,
    acceptanceToken: 'acceptance-token-123',
    personalDataAuthToken: 'personal-data-token-123',
  };

  beforeEach(async () => {
    products = mockProductRepository();
    transactions = mockTransactionRepository();
    gateway = mockPaymentGateway();

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(APP_CONFIG)
      .useValue(config)
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(PRODUCT_REPOSITORY)
      .useValue(products)
      .overrideProvider(CUSTOMER_REPOSITORY)
      .useValue(mockCustomerRepository())
      .overrideProvider(TRANSACTION_REPOSITORY)
      .useValue(transactions)
      .overrideProvider(DELIVERY_REPOSITORY)
      .useValue(mockDeliveryRepository())
      .overrideProvider(PAYMENT_GATEWAY)
      .useValue(gateway)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app, config);
    await app.init();
  });

  afterEach(() => app.close());

  it('GET /api/v1/health responds with security headers', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['strict-transport-security']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('only allows configured CORS origins', async () => {
    const allowed = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:4000');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:4000');

    const denied = await request(app.getHttpServer()).get('/api/v1/health').set('Origin', 'http://evil.com');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('GET /api/v1/products lists products', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/products').expect(200);
    expect(res.body[0]).toMatchObject({ id: IDS.product, stock: 10 });
    expect(res.body[0].variants[0]).toMatchObject({ id: IDS.variant, colorKey: 'sunset', size: '41' });
  });

  it('GET /api/v1/products/:id validates the UUID and maps NOT_FOUND to 404', async () => {
    await request(app.getHttpServer()).get('/api/v1/products/not-a-uuid').expect(400);
    products.findById.mockReturnValue(okAsync(null));
    const res = await request(app.getHttpServer()).get(`/api/v1/products/${IDS.product}`).expect(404);
    expect(res.body).toMatchObject({ error: 'NOT_FOUND' });
  });

  it('GET customers and deliveries by id', async () => {
    await request(app.getHttpServer()).get(`/api/v1/customers/${IDS.customer}`).expect(200);
    await request(app.getHttpServer()).get(`/api/v1/deliveries/${IDS.delivery}`).expect(200);
  });

  it('GET /api/v1/checkout/config exposes fees and only the public key', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/checkout/config').expect(200);
    expect(res.body).toEqual({
      pricing: { baseFeeInCents: 300000, deliveryFeeInCents: 1000000, maxUnitsPerOrder: 5 },
      payment: { apiUrl: 'https://sandbox.example.com/v1', publicKey: 'pub' },
    });
    expect(JSON.stringify(res.body)).not.toContain('prv');
  });

  it('GET /api/v1/payments/acceptance-tokens', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/payments/acceptance-tokens').expect(200);
    expect(res.body.acceptanceToken).toBe('acc-token');
  });

  it('POST /api/v1/transactions creates a PENDING transaction', async () => {
    const res = await request(app.getHttpServer()).post('/api/v1/transactions').send(validBody).expect(201);
    expect(res.body.transaction).toMatchObject({ status: 'PENDING', totalInCents: 11300000 });
    expect(res.body.delivery).toMatchObject({ status: 'PENDING' });
  });

  it('POST /api/v1/transactions rejects invalid and unknown fields', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/transactions')
      .send({
        ...validBody,
        variantId: 'nope',
        quantity: 0,
        customer: { ...validBody.customer, email: 'nope' },
        isAdmin: true,
      })
      .expect(400);
    const messages: string[] = res.body.message;
    expect(messages).toEqual(
      expect.arrayContaining([
        'property isAdmin should not exist',
        'quantity must not be less than 1',
        'customer.email must be an email',
        'variantId must be a UUID',
      ]),
    );
  });

  it('POST /api/v1/transactions maps INSUFFICIENT_STOCK to 409', async () => {
    products.findById.mockReturnValue(okAsync(makeProduct({ variants: [makeVariant({ stock: 0 })] })));
    const res = await request(app.getHttpServer()).post('/api/v1/transactions').send(validBody).expect(409);
    expect(res.body.error).toBe('INSUFFICIENT_STOCK');
  });

  it('POST /api/v1/transactions/:id/payment pays and returns the settled transaction', async () => {
    gateway.createCardPayment.mockReturnValue(
      okAsync({
        providerTransactionId: 'prov-123',
        status: 'APPROVED',
        statusMessage: null,
        cardBrand: 'VISA',
        cardLastFour: '4242',
      }),
    );
    const res = await request(app.getHttpServer())
      .post(`/api/v1/transactions/${IDS.transaction}/payment`)
      .send(payBody)
      .expect(200);
    expect(res.body.status).toBe('APPROVED');
  });

  it('POST payment validates the card token format', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/transactions/${IDS.transaction}/payment`)
      .send({ ...payBody, cardToken: '4242424242424242' })
      .expect(400);
  });

  it('POST payment maps provider outages to 502', async () => {
    gateway.createCardPayment.mockReturnValue(errAsync(DomainErrors.paymentGateway('down')));
    await request(app.getHttpServer())
      .post(`/api/v1/transactions/${IDS.transaction}/payment`)
      .send(payBody)
      .expect(502);
  });

  it('GET /api/v1/transactions/:id returns the transaction and its delivery', async () => {
    transactions.findById.mockReturnValue(okAsync(makeTransaction({ status: 'APPROVED' })));
    const res = await request(app.getHttpServer()).get(`/api/v1/transactions/${IDS.transaction}`).expect(200);
    expect(res.body.transaction.status).toBe('APPROVED');
    expect(res.body.delivery.id).toBe(IDS.delivery);
  });

  it('serves the OpenAPI document', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/docs-json').expect(200);
    expect(Object.keys(res.body.paths)).toEqual(
      expect.arrayContaining(['/api/v1/products', '/api/v1/transactions/{id}/payment']),
    );
  });
});
