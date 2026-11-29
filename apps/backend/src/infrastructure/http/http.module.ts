import { Module, Provider } from '@nestjs/common';
import { TransactionSettlementService } from '../../application/services/transaction-settlement.service';
import { GetCustomerUseCase } from '../../application/use-cases/customers/get-customer.use-case';
import { GetDeliveryUseCase } from '../../application/use-cases/deliveries/get-delivery.use-case';
import { GetAcceptanceTokensUseCase } from '../../application/use-cases/payments/get-acceptance-tokens.use-case';
import { GetProductUseCase } from '../../application/use-cases/products/get-product.use-case';
import { ListProductsUseCase } from '../../application/use-cases/products/list-products.use-case';
import { CreateTransactionUseCase } from '../../application/use-cases/transactions/create-transaction.use-case';
import { GetTransactionUseCase } from '../../application/use-cases/transactions/get-transaction.use-case';
import {
  PayTransactionUseCase,
  defaultSleep,
} from '../../application/use-cases/transactions/pay-transaction.use-case';
import { CUSTOMER_REPOSITORY } from '../../domain/ports/customer.repository';
import { DELIVERY_REPOSITORY } from '../../domain/ports/delivery.repository';
import { PAYMENT_GATEWAY } from '../../domain/ports/payment-gateway';
import { PRODUCT_REPOSITORY } from '../../domain/ports/product.repository';
import { TRANSACTION_REPOSITORY } from '../../domain/ports/transaction.repository';
import { APP_CONFIG, AppConfig } from '../config/app-config';
import { PaymentGatewayModule } from '../payment-gateway/payment-gateway.module';
import { PersistenceModule } from '../persistence/persistence.module';
import { CheckoutController } from './controllers/checkout.controller';
import { CustomersController } from './controllers/customers.controller';
import { DeliveriesController } from './controllers/deliveries.controller';
import { HealthController } from './controllers/health.controller';
import { PaymentsController } from './controllers/payments.controller';
import { ProductsController } from './controllers/products.controller';
import { TransactionsController } from './controllers/transactions.controller';

/**
 * Composition root. Las clases de aplicación y dominio no dependen del framework, así que
 * se conectan aquí con factories, inyectando los adaptadores asociados al token de cada puerto.
 */
const useCases: Provider[] = [
  {
    provide: ListProductsUseCase,
    useFactory: (products) => new ListProductsUseCase(products),
    inject: [PRODUCT_REPOSITORY],
  },
  {
    provide: GetProductUseCase,
    useFactory: (products) => new GetProductUseCase(products),
    inject: [PRODUCT_REPOSITORY],
  },
  {
    provide: GetCustomerUseCase,
    useFactory: (customers) => new GetCustomerUseCase(customers),
    inject: [CUSTOMER_REPOSITORY],
  },
  {
    provide: GetDeliveryUseCase,
    useFactory: (deliveries) => new GetDeliveryUseCase(deliveries),
    inject: [DELIVERY_REPOSITORY],
  },
  {
    provide: GetAcceptanceTokensUseCase,
    useFactory: (gateway) => new GetAcceptanceTokensUseCase(gateway),
    inject: [PAYMENT_GATEWAY],
  },
  {
    provide: TransactionSettlementService,
    useFactory: (transactions) => new TransactionSettlementService(transactions),
    inject: [TRANSACTION_REPOSITORY],
  },
  {
    provide: CreateTransactionUseCase,
    useFactory: (products, customers, transactions, config: AppConfig) =>
      new CreateTransactionUseCase(products, customers, transactions, config.pricing),
    inject: [PRODUCT_REPOSITORY, CUSTOMER_REPOSITORY, TRANSACTION_REPOSITORY, APP_CONFIG],
  },
  {
    provide: PayTransactionUseCase,
    useFactory: (transactions, products, customers, gateway, settlement, config: AppConfig) =>
      new PayTransactionUseCase(transactions, products, customers, gateway, settlement, {
        ...config.polling,
        sleep: defaultSleep,
      }),
    inject: [
      TRANSACTION_REPOSITORY,
      PRODUCT_REPOSITORY,
      CUSTOMER_REPOSITORY,
      PAYMENT_GATEWAY,
      TransactionSettlementService,
      APP_CONFIG,
    ],
  },
  {
    provide: GetTransactionUseCase,
    useFactory: (transactions, deliveries, gateway, settlement) =>
      new GetTransactionUseCase(transactions, deliveries, gateway, settlement),
    inject: [TRANSACTION_REPOSITORY, DELIVERY_REPOSITORY, PAYMENT_GATEWAY, TransactionSettlementService],
  },
];

@Module({
  imports: [PersistenceModule, PaymentGatewayModule],
  controllers: [
    HealthController,
    ProductsController,
    CheckoutController,
    TransactionsController,
    PaymentsController,
    CustomersController,
    DeliveriesController,
  ],
  providers: useCases,
})
export class HttpModule {}
