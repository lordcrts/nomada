import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { APP_CONFIG, type AppConfig } from '../../config/app-config';

export interface CheckoutConfig {
  readonly pricing: {
    readonly baseFeeInCents: number;
    readonly deliveryFeeInCents: number;
    readonly maxUnitsPerOrder: number;
  };
  /** Solo valores PÚBLICOS: la SPA tokeniza la tarjeta directamente con el proveedor. */
  readonly payment: {
    readonly apiUrl: string;
    readonly publicKey: string;
  };
}

/**
 * Configuración pública del checkout para la SPA, de modo que las reglas de negocio (tarifas,
 * límite de unidades) y la llave pública del proveedor vivan en un solo lugar: la configuración del backend.
 */
@ApiTags('checkout')
@Controller('checkout')
export class CheckoutController {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  @Get('config')
  @ApiOkResponse({ description: 'Fees, unit limit and the payment provider public key' })
  getConfig(): CheckoutConfig {
    const { pricing, payment } = this.config;
    return {
      pricing: {
        baseFeeInCents: pricing.baseFeeInCents,
        deliveryFeeInCents: pricing.deliveryFeeInCents,
        maxUnitsPerOrder: pricing.maxUnitsPerOrder,
      },
      payment: { apiUrl: payment.apiUrl, publicKey: payment.publicKey },
    };
  }
}
