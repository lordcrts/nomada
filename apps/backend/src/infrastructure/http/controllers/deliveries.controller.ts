import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { GetDeliveryUseCase } from '../../../application/use-cases/deliveries/get-delivery.use-case';
import { Delivery } from '../../../domain/models/delivery';
import { resolveOrThrow } from '../shared/result-to-http';

@ApiTags('deliveries')
@Controller('deliveries')
export class DeliveriesController {
  constructor(private readonly getDelivery: GetDeliveryUseCase) {}

  @Get(':id')
  @ApiOkResponse()
  @ApiNotFoundResponse()
  findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<Delivery> {
    return resolveOrThrow(this.getDelivery.execute(id));
  }
}
