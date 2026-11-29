import { createHash } from 'crypto';
import { Inject, Injectable } from '@nestjs/common';
import { type IdempotencyOperation } from '../domain/idempotency.domain.js';
import {
  IDEMPOTENCY_MANAGER,
  type IdempotencyManager,
  type IdempotencyOptions,
} from './idempotency.manager.js';

@Injectable()
export class IdempotencyService {
  constructor(
    @Inject(IDEMPOTENCY_MANAGER)
    private readonly manager: IdempotencyManager,
  ) {}

  /**
   * Calcula el hash criptográfico determinista del payload
   */
  computeHash(payload: unknown): string {
    return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  }

  /**
   * Ejecuta una operación protegiéndola con idempotencia si se provee clave.
   * Si no se provee clave, ejecuta la operación directamente.
   */
  async execute<T>(
    empresaId: string,
    operationName: IdempotencyOperation,
    key: string | undefined,
    payload: unknown,
    operation: () => Promise<T>,
    options?: Partial<IdempotencyOptions>,
  ): Promise<T> {
    const trimmedKey = key?.trim();

    if (!trimmedKey) return operation();

    const requestHash = this.computeHash(payload);

    return this.manager.execute<T>(
      empresaId,
      operationName,
      trimmedKey,
      {
        lockTtlSeconds: options?.lockTtlSeconds ?? 30,
        resultTtlSeconds: options?.resultTtlSeconds ?? 86400,
        requestHash,
      },
      operation,
    );
  }
}
