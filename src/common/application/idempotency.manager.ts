import type { IdempotencyOperation } from '../domain/idempotency.domain.js';

export enum IdempotencyStatus {
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  INDETERMINATE = 'INDETERMINATE',
}

export interface IdempotencyOptions {
  lockTtlSeconds: number;
  resultTtlSeconds: number;
  requestHash?: string;
}

export const IDEMPOTENCY_MANAGER = Symbol('IDEMPOTENCY_MANAGER');

export interface IdempotencyManager {
  execute<T>(
    empresaId: string,
    operationName: IdempotencyOperation,
    key: string,
    options: IdempotencyOptions,
    operation: () => Promise<T>,
  ): Promise<T>;
}
