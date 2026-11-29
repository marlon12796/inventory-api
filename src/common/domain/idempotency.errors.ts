export class IdempotencyConflictError extends Error {
  constructor(message = 'La clave de idempotencia ya fue utilizada con un payload diferente') {
    super(message);
    this.name = 'IdempotencyConflictError';
  }
}

export class IdempotencyOperationInProgressError extends Error {
  constructor(message = 'Una operación con esta clave de idempotencia ya está en procesamiento') {
    super(message);
    this.name = 'IdempotencyOperationInProgressError';
  }
}

export class MissingIdempotencyKeyError extends Error {
  constructor(message = 'La cabecera o campo Idempotency-Key es obligatorio') {
    super(message);
    this.name = 'MissingIdempotencyKeyError';
  }
}
