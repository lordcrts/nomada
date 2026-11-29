import { HttpException, HttpStatus } from '@nestjs/common';
import { ResultAsync } from 'neverthrow';
import { DomainError, DomainErrorCode } from '../../../domain/errors/domain-error';

const STATUS_BY_CODE: Record<DomainErrorCode, HttpStatus> = {
  NOT_FOUND: HttpStatus.NOT_FOUND,
  VALIDATION_ERROR: HttpStatus.UNPROCESSABLE_ENTITY,
  INSUFFICIENT_STOCK: HttpStatus.CONFLICT,
  INVALID_STATE: HttpStatus.CONFLICT,
  PAYMENT_GATEWAY_ERROR: HttpStatus.BAD_GATEWAY,
  PERSISTENCE_ERROR: HttpStatus.INTERNAL_SERVER_ERROR,
};

export const toHttpException = (error: DomainError): HttpException => {
  const status = STATUS_BY_CODE[error.code];
  return new HttpException(
    {
      statusCode: status,
      error: error.code,
      message: error.message,
      ...(error.details && status < 500 ? { details: error.details } : {}),
    },
    status,
  );
};

/** Fin del railway en el adaptador primario: éxito -> body, fallo -> error HTTP. */
export const resolveOrThrow = async <T>(result: ResultAsync<T, DomainError>): Promise<T> =>
  (await result).match(
    (value) => value,
    (error) => {
      throw toHttpException(error);
    },
  );
