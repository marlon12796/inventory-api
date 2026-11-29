import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import {
  InsufficientStockError,
  WarehouseNotFoundError,
  ProductNotFoundError,
  DomainError,
} from '../../inventory/domain/inventory.errors.js';
import {
  IdempotencyConflictError,
  IdempotencyOperationInProgressError,
  MissingIdempotencyKeyError,
} from '../domain/idempotency.errors.js';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | object = 'Error interno del servidor';
    let errorName = 'InternalServerError';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      message =
        typeof res === 'object' && res !== null && 'message' in res
          ? (res as any).message
          : res;
      errorName = exception.name;
    } else if (
      exception instanceof WarehouseNotFoundError ||
      exception instanceof ProductNotFoundError
    ) {
      status = HttpStatus.NOT_FOUND;
      message = exception.message;
      errorName = exception.name;
    } else if (exception instanceof InsufficientStockError) {
      status = HttpStatus.UNPROCESSABLE_ENTITY;
      message = exception.message;
      errorName = exception.name;
    } else if (exception instanceof IdempotencyConflictError) {
      status = HttpStatus.UNPROCESSABLE_ENTITY;
      message = exception.message;
      errorName = exception.name;
    } else if (exception instanceof IdempotencyOperationInProgressError) {
      status = HttpStatus.CONFLICT;
      message = exception.message;
      errorName = exception.name;
    } else if (exception instanceof MissingIdempotencyKeyError) {
      status = HttpStatus.BAD_REQUEST;
      message = exception.message;
      errorName = exception.name;
    } else if (exception instanceof DomainError) {
      status = HttpStatus.UNPROCESSABLE_ENTITY;
      message = exception.message;
      errorName = exception.name;
    } else if (exception instanceof Error) {
      this.logger.error(`Error no controlado: ${exception.message}`, exception.stack);
      message = exception.message;
    }

    response.status(status).json({
      statusCode: status,
      error: errorName,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
