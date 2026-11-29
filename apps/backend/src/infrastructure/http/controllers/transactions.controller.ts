import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  CreateTransactionOutput,
  CreateTransactionUseCase,
} from '../../../application/use-cases/transactions/create-transaction.use-case';
import {
  GetTransactionUseCase,
  TransactionDetails,
} from '../../../application/use-cases/transactions/get-transaction.use-case';
import { PayTransactionUseCase } from '../../../application/use-cases/transactions/pay-transaction.use-case';
import { Transaction } from '../../../domain/models/transaction';
import { CreateTransactionDto } from '../dto/create-transaction.dto';
import { PayTransactionDto } from '../dto/pay-transaction.dto';
import { resolveOrThrow } from '../shared/result-to-http';

const UUID = new ParseUUIDPipe({ version: '4' });

@ApiTags('transactions')
@Controller('transactions')
export class TransactionsController {
  constructor(
    private readonly createTransaction: CreateTransactionUseCase,
    private readonly payTransaction: PayTransactionUseCase,
    private readonly getTransaction: GetTransactionUseCase,
  ) {}

  @Post()
  @ApiCreatedResponse({ description: 'Transaction created in PENDING with its delivery data' })
  @ApiNotFoundResponse({ description: 'Product not found' })
  @ApiConflictResponse({ description: 'Not enough stock' })
  @ApiUnprocessableEntityResponse({ description: 'Invalid quantity' })
  create(@Body() dto: CreateTransactionDto): Promise<CreateTransactionOutput> {
    return resolveOrThrow(this.createTransaction.execute(dto));
  }

  @Post(':id/payment')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOkResponse({ description: 'Payment processed; returns the settled (or still pending) transaction' })
  @ApiConflictResponse({ description: 'Transaction already paid/in progress or out of stock' })
  @ApiUnprocessableEntityResponse({ description: 'Card token rejected by the provider' })
  @ApiBadGatewayResponse({ description: 'Payment provider unavailable' })
  pay(@Param('id', UUID) id: string, @Body() dto: PayTransactionDto): Promise<Transaction> {
    return resolveOrThrow(this.payTransaction.execute({ transactionId: id, ...dto }));
  }

  @Get(':id')
  @ApiOkResponse({ description: 'Transaction (status synced with the provider while pending) and delivery' })
  @ApiNotFoundResponse()
  findOne(@Param('id', UUID) id: string): Promise<TransactionDetails> {
    return resolveOrThrow(this.getTransaction.execute(id));
  }
}
