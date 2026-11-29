export class IdempotencyConflictError extends Error {
  constructor(
    message = 'La clave de idempotencia ya fue utilizada con un payload o parámetros diferentes',
  ) {
    super(message);
    this.name = 'IdempotencyConflictError';
  }
}

export class IdempotencyOperationInProgressError extends Error {
  constructor(
    message = 'Una operación con esta clave de idempotencia ya está en procesamiento',
  ) {
    super(message);
    this.name = 'IdempotencyOperationInProgressError';
  }
}

export class IdempotencyOperationIndeterminateError extends Error {
  constructor(
    message = 'La operación previa finalizó en un estado indeterminado y requiere verificación manual',
  ) {
    super(message);
    this.name = 'IdempotencyOperationIndeterminateError';
  }
}

export class MissingIdempotencyKeyError extends Error {
  constructor(message = 'La clave de idempotencia es obligatoria') {
    super(message);
    this.name = 'MissingIdempotencyKeyError';
  }
}

export class AmbiguousOperationException extends Error {
  constructor(message: string, public readonly originalError?: unknown) {
    super(message);
    this.name = 'AmbiguousOperationException';
  }
}
