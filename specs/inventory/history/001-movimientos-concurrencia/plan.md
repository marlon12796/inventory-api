# Plan de Implementación: Slice 001 (POST /movimientos)

## Arquitectura y Capas
1. **Dominio**:
   - `inventory.errors.ts`: `InsufficientStockError`, `WarehouseNotFoundError`, `ProductNotFoundError`.
   - Invariante puro: `validarStockDisponible(stockActual, cantidad, tipo)`.
2. **Aplicación**:
   - `RegistrarMovimientoDto`: Validación de campos con `class-validator` (`almacenId`, `productoId`, `tipo`, `cantidad > 0`).
   - `RegistrarMovimientoUseCase`: Orquestador de la transacción:
     - Cálculo de SHA-256 del payload.
     - Verificación / reserva en `idempotency_records`.
     - `prisma.$transaction` con `SELECT ... FOR UPDATE` sobre `product_warehouse_stocks`.
     - Invariante de stock no negativo.
     - Inserción en `movements` y actualización de `product_warehouse_stocks`.
     - Marcado de idempotencia a `COMPLETED` con el body de respuesta.
3. **Infraestructura / HTTP**:
   - `MovimientosController`: Endpoint `POST /movimientos` decorado con `@UseGuards(TenantGuard)` y OpenAPI Swagger.
   - Headers: `X-Empresa-Id` (obligatorio), `Idempotency-Key` (opcional en header, fallback al body).
4. **Pruebas**:
   - Unit tests del Use Case.
   - E2E tests con `supertest` verificando ingreso, venta, rechazo de stock negativo, idempotencia y 404 multi-tenant.
