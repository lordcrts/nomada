import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { GetCustomerUseCase } from '../../../application/use-cases/customers/get-customer.use-case';
import { Customer } from '../../../domain/models/customer';
import { resolveOrThrow } from '../shared/result-to-http';

@ApiTags('customers')
@Controller('customers')
export class CustomersController {
  constructor(private readonly getCustomer: GetCustomerUseCase) {}

  @Get(':id')
  @ApiOkResponse()
  @ApiNotFoundResponse()
  findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<Customer> {
    return resolveOrThrow(this.getCustomer.execute(id));
  }
}
