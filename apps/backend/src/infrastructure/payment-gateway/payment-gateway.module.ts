import { Module } from '@nestjs/common';
import { PAYMENT_GATEWAY } from '../../domain/ports/payment-gateway';
import { APP_CONFIG, AppConfig } from '../config/app-config';
import { HttpPaymentGateway } from './http-payment-gateway';

@Module({
  providers: [
    {
      provide: PAYMENT_GATEWAY,
      useFactory: (config: AppConfig) => new HttpPaymentGateway(config.payment),
      inject: [APP_CONFIG],
    },
  ],
  exports: [PAYMENT_GATEWAY],
})
export class PaymentGatewayModule {}
