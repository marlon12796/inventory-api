# Outcome: Slice 001 — POST /movimientos

## 1. Resumen de lo Implementado
Se implementó de punta a punta la funcionalidad de registro de movimientos de inventario (`POST /movimientos`) cumpliendo con las leyes de la constitución del sistema:
- **Entidad Rica de Dominio (Aggregate Root)**: `InventoryStock` encapsula el estado y las reglas de negocio (`registrarIngreso()`, `registrarVenta()`, `evaluarReposicion()`).
- **DTO y Validación**: `RegistrarMovimientoDto` con validaciones estrictas (`class-validator`) para `almacenId`, `productoId`, `tipo` (`INGRESO` | `VENTA`), y `cantidad` entero positivo $> 0$.
- **Transaccionalidad y Bloqueo Pesimista**: `RegistrarMovimientoUseCase` ejecuta `SELECT ... FOR UPDATE` sobre la fila de `product_warehouse_stocks` dentro de una transacción `prisma.$transaction`, reconstituyendo el agregado `InventoryStock` que valida sus invariantes en memoria.
- **Invariante Stock No Negativo**: Si una venta supera el stock actual disponible, la entidad arroja `InsufficientStockError` (`HTTP 422 Unprocessable Entity`).
- **Idempotencia Dual**: Control mediante clave `Idempotency-Key` y hash SHA-256 del payload. Reintentar con la misma clave devuelve la respuesta original sin duplicar el movimiento ni alterar el stock.
- **Aislamiento Multi-Tenant**: Verificación estricta de que almacén y producto pertenezcan a la empresa emisora (`X-Empresa-Id`). Si no coincide, retorna `HTTP 404 Not Found`.

---

## 2. Evidencia de Pruebas Ejecutadas (100% Pasadas)
Se ejecutó la suite completa de pruebas E2E con el servidor HTTP real de NestJS (`test/movimientos.e2e-spec.ts`):

```bash
$ vitest run --config ./vitest.config.e2e.ts

 ✓ test/app.e2e-spec.ts (1 test) 348ms
 ✓ test/movimientos.e2e-spec.ts (6 tests) 571ms
       ✓ debe rechazar con 400 si falta el encabezado X-Empresa-Id
       ✓ debe registrar un INGRESO exitosamente incrementando el stock
       ✓ debe registrar una VENTA exitosamente decrementando el stock
       ✓ debe rechazar con 422 si una VENTA supera el stock actual disponible
       ✓ debe respetar la idempotencia y no duplicar el movimiento con la misma clave
       ✓ debe responder 404 si una empresa intenta operar en el almacén de otra empresa

 Test Files  2 passed (2)
      Tests  7 passed (7)
   Duration  2.58s
```

---

## 3. Decisiones y Supuestos Adoptados
1. Si falta la cabecera `X-Empresa-Id`, `TenantGuard` rechaza con `400 Bad Request`.
2. Si la `Idempotency-Key` no se envía, la operación se ejecuta normalmente como una transacción única sin persistir en la tabla de idempotencia.
3. Si un recurso solicitado pertenece a otra empresa, se devuelve `404 Not Found` en lugar de `403 Forbidden` para evitar la enumeración maliciosa de IDs entre empresas.
