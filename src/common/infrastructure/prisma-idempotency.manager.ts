import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';
import {
  IdempotencyStatus,
  type IdempotencyManager,
  type IdempotencyOptions,
} from '../application/idempotency.manager.js';
import { IdempotencyOperation } from '../domain/idempotency.domain.js';
import {
  IdempotencyConflictError,
  IdempotencyOperationInProgressError,
  IdempotencyOperationIndeterminateError,
  AmbiguousOperationException,
  MissingIdempotencyKeyError,
} from '../domain/idempotency.errors.js';

@Injectable()
export class PrismaIdempotencyManager implements IdempotencyManager {
  constructor(private readonly prisma: PrismaService) {}

  async execute<T>(
    empresaId: string,
    operationName: IdempotencyOperation,
    key: string,
    options: IdempotencyOptions,
    operation: () => Promise<T>,
  ): Promise<T> {
    if (!key || key.trim() === '') {
      throw new MissingIdempotencyKeyError();
    }

    const now = new Date();
    const lockExpiresAt = new Date(
      now.getTime() + options.lockTtlSeconds * 1000,
    );
    const resultExpiresAt = new Date(
      now.getTime() + options.resultTtlSeconds * 1000,
    );

    // 1. Intentar registrar el lock de procesamiento (INSERT condicional seguro)
    let claimed = false;
    try {
      await this.prisma.idempotencyRecord.create({
        data: {
          empresaId,
          operation: operationName,
          key,
          requestHash: options.requestHash ?? null,
          status: IdempotencyStatus.PROCESSING,
          expiresAt: lockExpiresAt,
        },
      });
      claimed = true;
    } catch (err: any) {
      if (err.code !== 'P2002') throw err;

      claimed = false;
    }

    // 2. Si no se pudo insertar directamente, evaluar el estado actual
    if (!claimed) {
      const current = await this.prisma.idempotencyRecord.findUnique({
        where: {
          empresaId_operation_key: {
            empresaId,
            operation: operationName,
            key,
          },
        },
      });

      if (!current)
        throw new Error('Inconsistencia en el registro de idempotencia');

      // Validar si el payload fue alterado
      if (
        options.requestHash &&
        current.requestHash &&
        current.requestHash !== options.requestHash
      ) {
        throw new IdempotencyConflictError();
      }

      // Ya completado y vigente => retornar resultado en caché
      if (
        current.status === IdempotencyStatus.COMPLETED &&
        current.expiresAt &&
        current.expiresAt > now
      ) {
        return current.responseBody as T;
      }

      // Estado indeterminado
      if (current.status === IdempotencyStatus.INDETERMINATE) {
        throw new IdempotencyOperationIndeterminateError();
      }

      // En procesamiento vigente => concurrencia en curso
      if (
        current.status === IdempotencyStatus.PROCESSING &&
        current.expiresAt &&
        current.expiresAt > now
      ) {
        throw new IdempotencyOperationInProgressError();
      }

      // El procesamiento anterior expiró (lock abandonado). Reclamar el lock atómicamente:
      const updated = await this.prisma.idempotencyRecord.updateMany({
        where: {
          empresaId,
          operation: operationName,
          key,
          OR: [
            { status: IdempotencyStatus.PROCESSING },
            { status: IdempotencyStatus.COMPLETED },
          ],
          expiresAt: { lt: now },
        },
        data: {
          status: IdempotencyStatus.PROCESSING,
          requestHash: options.requestHash ?? null,
          expiresAt: lockExpiresAt,
          updatedAt: now,
        },
      });

      if (updated.count === 0) {
        throw new IdempotencyOperationInProgressError();
      }
    }

    // 3. Ejecutar la operación de negocio protegida
    try {
      const result = await operation();

      // Transición exitosa a COMPLETED con TTL largo de resultado
      await this.prisma.idempotencyRecord.update({
        where: {
          empresaId_operation_key: {
            empresaId,
            operation: operationName,
            key,
          },
        },
        data: {
          status: IdempotencyStatus.COMPLETED,
          statusCode: 201,
          responseBody: result as any,
          expiresAt: resultExpiresAt,
          updatedAt: new Date(),
        },
      });

      return result;
    } catch (err: unknown) {
      if (err instanceof AmbiguousOperationException) {
        // Fallo ambiguo -> Marcar como INDETERMINATE para evitar duplicar débitos
        await this.prisma.idempotencyRecord
          .update({
            where: {
              empresaId_operation_key: {
                empresaId,
                operation: operationName,
                key,
              },
            },
            data: {
              status: IdempotencyStatus.INDETERMINATE,
              error: err.message,
              updatedAt: new Date(),
            },
          })
          .catch(() => {});
      } else {
        // Error de negocio o validación estándar: Liberar el lock borrando el registro
        await this.prisma.idempotencyRecord
          .delete({
            where: {
              empresaId_operation_key: {
                empresaId,
                operation: operationName,
                key,
              },
            },
          })
          .catch(() => {});
      }
      throw err;
    }
  }
}
