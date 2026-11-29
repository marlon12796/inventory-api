# Outcome: Slice 001 — POST /movimientos (Versión Final)

## 1. Resumen de lo Implementado

### Dominio (Capa Pura, Cero dependencias externas)
- **`InventoryStock` (Aggregate Root)**: Protege las invariantes de negocio en memoria.
  - `registrarIngreso(cantidad)`: Incrementa el stock validando que sea entero positivo.
  - `registrarVenta(cantidad)`: Valida stock disponible; si `stockActual - cantidad < 0`, lanza `InsufficientStockError`.
  - `evaluarReposicion(ventas30Dias)`: Delega en `ReplenishmentPolicy.calculate(...)`.
- **`ReplenishmentPolicy` (Domain Service)**: Clase pura, sin imports externos.
- **`inventory.errors.ts`**: `InsufficientStockError`, `WarehouseNotFoundError`, `ProductNotFoundError`.
- **`inventory-stock.repository.ts`**: Puerto (interface) del repositorio, definido en la capa de Dominio.

### Aplicación (Cero SQL, solo orquestación)
- **`RegistrarMovimientoUseCase`**: Orquesta limpiamente usando:
  1. `IdempotencyManager.execute(...)` con `INVENTORY_MOVEMENT` enum y Dual TTL.
  2. `InventoryStockRepository.executeMovementInTransaction(...)` pasando la operación de negocio como callback.
- **`RegistrarMovimientoDto`**: Validación estricta con `class-validator`.

### Infraestructura (Todo el SQL y Prisma)
- **`PrismaInventoryStockRepository`**: Implementa el puerto del repositorio:
  - Bloqueo pesimista `SELECT ... FOR UPDATE` en PostgreSQL.
  - Reconstitución del Aggregate Root `InventoryStock.reconstitute(...)`.
  - Ejecución de la operación de negocio en el agregado.
  - Persistencia del nuevo estado y del movimiento inmutable en una sola transacción.
- **`PrismaIdempotencyManager`**: Máquina de estados canónica (`PROCESSING → COMPLETED / INDETERMINATE`) con Dual TTL y cleanup en errores estándar.
- **`MovimientosController`**: `POST /movimientos` con `@UseGuards(TenantGuard)` y OpenAPI/Swagger.

### Schema (Prisma 7)
- `idempotency_records`: `@@unique([empresaId, operation, key])`, campo `expiresAt` para Dual TTL.

---

## 2. Evidencia de Pruebas Ejecutadas (100% Pasadas)

```bash
$ pnpm test

 ✓ src/inventory/domain/replenishment-policy.spec.ts (5 tests) 6ms
 ✓ src/inventory/domain/entities/inventory-stock.entity.spec.ts (5 tests) 8ms
 ✓ src/app.controller.spec.ts (1 test) 240ms

 Test Files  3 passed (3)
      Tests  11 passed (11)
   Duration  1.55s

$ pnpm test:e2e

 ✓ test/app.e2e-spec.ts (1 test) 299ms
 ✓ test/movimientos.e2e-spec.ts (6 tests) 501ms
       ✓ debe rechazar con 400 si falta el encabezado X-Empresa-Id
       ✓ debe registrar un INGRESO exitosamente incrementando el stock
       ✓ debe registrar una VENTA exitosamente decrementando el stock
       ✓ debe rechazar con 422 si una VENTA supera el stock actual disponible
       ✓ debe respetar la idempotencia y no duplicar el movimiento con la misma clave
       ✓ debe responder 404 si una empresa intenta operar en el almacén de otra empresa

 Test Files  2 passed (2)
      Tests  7 passed (7)
   Duration  2.42s

$ pnpm build  →  Exit code 0 (TypeScript strict, cero errores)
```

---

## 3. Decisiones y Supuestos Adoptados
1. `Idempotency-Key` es opcional. Sin ella, la operación se ejecuta directamente sin registrar en `idempotency_records`.
2. Si falta `X-Empresa-Id`, `TenantGuard` rechaza con `400 Bad Request`.
3. Si un recurso existe pero pertenece a otra empresa, se devuelve `404 Not Found` (no `403`) para evitar enumeración de IDs.
4. El repositorio define el puerto en la capa de Dominio (`inventory-stock.repository.ts`) y la implementación en Infraestructura (`PrismaInventoryStockRepository`), manteniendo la inversión de dependencias canónica de DDD.
