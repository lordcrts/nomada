import { Controller, Get } from '@nestjs/common';
import { ApiBadGatewayResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { GetAcceptanceTokensUseCase } from '../../../application/use-cases/payments/get-acceptance-tokens.use-case';
import { AcceptanceTokens } from '../../../domain/ports/payment-gateway';
import { resolveOrThrow } from '../shared/result-to-http';

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly getAcceptanceTokens: GetAcceptanceTokensUseCase) {}

  @Get('acceptance-tokens')
  @ApiOkResponse({ description: 'Terms and personal data authorization tokens + permalinks' })
  @ApiBadGatewayResponse()
  acceptanceTokens(): Promise<AcceptanceTokens> {
    return resolveOrThrow(this.getAcceptanceTokens.execute());
  }
}
