# 🔒 Concurrencia e Idempotencia en M-SDD

Este documento establece el diseño estándar para blindar transacciones monetarias y operaciones críticas contra condiciones de carrera y peticiones duplicadas.

---

## 1. Idempotencia Profesional: Máquina de Estados

La idempotencia no es un simple caché de respuestas; es un mecanismo de **bloqueo y consistencia** con máquina de estados finita.

### 1.1. Enums de Dominio

```typescript
// src/common/domain/idempotency.domain.ts
export enum IdempotencyStatus {
  PROCESSING = 'PROCESSING',       // Petición en curso (lock adquirido)
  COMPLETED = 'COMPLETED',         // Finalizada con éxito (respuesta cacheada)
  INDETERMINATE = 'INDETERMINATE', // Fallo de red/externo ambiguo (revisión manual requerida)
}

/**
 * Catálogo centralizado de operaciones.
 * EVITA "MAGIC STRINGS" REGADOS: namespace estricto en BD (merchant_id, operation, key)
 */
export enum IdempotencyOperation {
  WALLET_TRANSACTION = 'WALLET_TRANSACTION',
  WALLET_TRANSFER = 'WALLET_TRANSFER',
  GENERIC = 'GENERIC',
}
```

### 1.2. Contrato de Persistencia de Idempotencia (Agnóstico de Stack)

El registro de idempotencia requiere una tabla/colección con el siguiente contrato lógico, implementable en cualquier tecnología (Drizzle, Prisma, Hibernate/Java, SQLAlchemy/Python, Go):

#### Campos Obligatorios del Contrato:
* `id`: Identificador único (UUID o autoincremental).
* `tenant_id`: Identificador del merchant, tenant o cuenta (para multi-tenancy).
* `operation`: Nombre de la operación del catálogo (`WALLET_TRANSACTION`, `PAYMENT`, etc.).
* `key`: Clave de idempotencia enviada por el cliente.
* `request_hash`: Hash criptográfico (SHA-256) del payload para validar integridad.
* `status`: Estado de la máquina (`PROCESSING`, `COMPLETED`, `INDETERMINATE`).
* `response`: Contenido serializado (JSONB / JSON / TEXT) de la respuesta exitosa.
* `error`: Mensaje o detalle del error en caso de fallo ambiguo.
* `expires_at`: Timestamp de expiración (para dual TTL de lock y resultado).
* `created_at` / `updated_at`: Marcas de tiempo de auditoría.

#### Restricciones e Índices Mandatorios (SQL Estándar):
* **Unicidad de Clave Compuesta:** `UNIQUE (tenant_id, operation, key)` — Esto garantiza el namespacing a nivel de motor de BD.
* **Índices de Búsqueda:** Índices en `expires_at` y `status` para consultas de expiración eficientes.

```sql
-- DDL Estándar (PostgreSQL / MySQL / Oracle / H2 / SQLite):
CREATE TABLE idempotency_records (
    id VARCHAR(36) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    operation VARCHAR(64) NOT NULL,
    key VARCHAR(255) NOT NULL,
    request_hash VARCHAR(64),
    status VARCHAR(20) NOT NULL DEFAULT 'PROCESSING',
    response JSONB, -- o TEXT / JSON según el motor
    error TEXT,
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_idempotency_tenant_op_key UNIQUE (tenant_id, operation, key)
);

CREATE INDEX idx_idempotency_expires_at ON idempotency_records (expires_at);
CREATE INDEX idx_idempotency_status ON idempotency_records (status);
```

### 1.3. Ciclo de Vida del `IdempotencyManager` (Dual TTL)
1. **Paso 1 (Claim Lock):** Inserta con `status = PROCESSING` y TTL de bloqueo corto (ej: 30 segundos). Si colisiona con una clave existente:
   * Si la existente está en `COMPLETED` y dentro de TTL: Comprueba el `requestHash`. Si es idéntico, retorna la respuesta cacheada. Si el hash difiere, lanza `IdempotencyConflictError` (HTTP 409).
   * Si la existente está en `PROCESSING` y vigente: Lanza `IdempotencyOperationInProgressError` (HTTP 409).
   * Si la existente expiró: Reclama la clave de forma atómica con `UPDATE ... WHERE expires_at < now()`.
2. **Paso 2 (Ejecución):** Ejecuta la lógica del caso de uso.
3. **Paso 3 (Resolve):**
   * **Éxito:** Pasa a `COMPLETED` y guarda el resultado con TTL largo (ej: 24 horas).
   * **Fallo ambiguo (`AmbiguousOperationException`):** Pasa a `INDETERMINATE` para evitar reintentos ciegos que dupliquen cargos.
   * **Fallo estándar:** Elimina el registro para liberar la clave y permitir un reintento limpio.

---

## 2. Concurrencia en Base de Datos: ¿Cuándo usar qué?

| Estrategia | Cuándo usar | Ejemplo M-SDD |
| :--- | :--- | :--- |
| **Pessimistic Locking (`SELECT ... FOR UPDATE`)** | Modificación de saldos, débitos, reservas de inventario con alta contención. | `SELECT id, balance_cents FROM wallets WHERE id = $1 FOR UPDATE` |
| **Optimistic Concurrency Control (OCC con `version`)** | Baja contención, edición colaborativa de perfiles, catálogo. | `UPDATE clients SET name = $1, version = version + 1 WHERE id = $2 AND version = $3` |
| **Atomic Updates** | Decrementos o incrementos directos sin validación intermedia en memoria. | `UPDATE wallets SET balance = balance - 100 WHERE id = $1 AND balance >= 100` |
| **Constraints en DB** | Red de seguridad final e inviolable. | `ALTER TABLE wallets ADD CONSTRAINT chk_balance_non_negative CHECK (balance_cents >= 0);` |

---

## 3. Test de Concurrencia Real Canónico

Nunca pruebes concurrencia solo con mocks en memoria. Prueba contra PostgreSQL real:

```typescript
it('10 débitos simultáneos de $100 sobre $500: exactamente 5 aprobados y 5 rechazados', async () => {
  const results = await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      request(app.getHttpServer())
        .post('/transacciones')
        .set('X-Merchant-Id', 'merchant-alpha')
        .set('Idempotency-Key', `test-concurrency-${i}`)
        .send({ clienteId: 'client-test', tipo: 'DEBITO', monto: 10000 })
    )
  );

  const approved = results.filter((r) => r.status === 201);
  const rejected = results.filter((r) => r.status === 422);

  expect(approved).toHaveLength(5);
  expect(rejected).toHaveLength(5);

  const wallet = await prisma.wallet.findFirst({ where: { clientId: 'client-test' } });
  expect(wallet.balanceCents).toBe(0); // Jamás negativo
});
```

---

## 4. Plantilla Canónica: `InMemoryIdempotencyManager` (Para Tests E2E y Walking Skeleton)

Este adaptador en memoria implementa `IdempotencyManager` para ejecutar suites de tests E2E en milisegundos sin depender de PostgreSQL y sin ensuciar la base de datos real.

```typescript
import { Injectable } from '@nestjs/common';
import {
  type IdempotencyManager,
  type IdempotencyOptions,
} from '../application/idempotency.manager.js';
import {
  IdempotencyOperation,
  IdempotencyStatus,
} from '../domain/idempotency.domain.js';
import {
  IdempotencyConflictError,
  IdempotencyOperationInProgressError,
} from '../domain/idempotency.errors.js';

@Injectable()
export class InMemoryIdempotencyManager implements IdempotencyManager {
  private store = new Map<
    string,
    { status: IdempotencyStatus; hash?: string; data?: unknown; error?: string }
  >();

  async execute<T>(
    merchantId: string,
    operationName: IdempotencyOperation,
    key: string,
    options: IdempotencyOptions,
    operation: () => Promise<T>,
  ): Promise<T> {
    const scopedKey = `${merchantId}:${operationName}:${key}`;
    const existing = this.store.get(scopedKey);

    if (existing) {
      // 1. Conflicto: misma clave con payload alterado (distinto hash)
      if (options.requestHash && existing.hash && existing.hash !== options.requestHash) {
        throw new IdempotencyConflictError();
      }

      // 2. Éxito previo: retornar respuesta cacheada sin re-ejecutar
      if (existing.status === IdempotencyStatus.COMPLETED) {
        return existing.data as T;
      }

      // 3. Concurrente: ya está en procesamiento
      if (existing.status === IdempotencyStatus.PROCESSING) {
        throw new IdempotencyOperationInProgressError();
      }
    }

    // Poner en PROCESSING (adquirir lock en memoria)
    this.store.set(scopedKey, {
      status: IdempotencyStatus.PROCESSING,
      hash: options.requestHash,
    });

    try {
      const result = await operation();
      this.store.set(scopedKey, {
        status: IdempotencyStatus.COMPLETED,
        hash: options.requestHash,
        data: result,
      });
      return result;
    } catch (error: unknown) {
      // Si falla, liberar la clave para permitir reintento limpio
      this.store.delete(scopedKey);
      throw error;
    }
  }

  clear(): void {
    this.store.clear();
  }
}
```
