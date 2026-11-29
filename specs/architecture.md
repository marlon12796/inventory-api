# Arquitectura del Sistema (M-SDD)

## 1. Visión General y Límites del Sistema
El sistema se implementa como un **Monolito Modular** estructurado bajo principios de **Domain-Driven Design (DDD)** y Arquitectura Hexagonal / Limpia.

```
                    ┌─────────────────────────┐
                    │   HTTP / REST Clients   │
                    └────────────┬────────────┘
                                 │ Headers: X-Empresa-Id, Idempotency-Key
                    ┌────────────▼────────────┐
                    │   NestJS Presentation   │ (Controllers, DTOs, Guards, Swagger)
                    └────────────┬────────────┘
                                 │
                    ┌────────────▼────────────┐
                    │    Application Layer    │ (Use Cases, Orchestration, Tx Management)
                    └────────────┬────────────┘
                                 │
                    ┌────────────▼────────────┐
                    │      Domain Core        │ (Pure Entities, Policies, Value Objects)
                    │  - ReplenishmentPolicy  │ (Zero framework / DB dependencies)
                    │  - Invariant Checkers   │
                    └────────────┬────────────┘
                                 │
                    ┌────────────▼────────────┐
                    │   Infrastructure / DB   │ (Prisma, PostgreSQL, SELECT FOR UPDATE,
                    │                         │  CHECK constraints, Idempotency Table)
                    └─────────────────────────┘
```

## 2. Bounded Context: `inventory`
El sistema se organiza en un único Bounded Context primario denominado **Inventory**:
- **Agregados / Entidades**:
  - `ProductWarehouseStock`: Representa el stock actual y en tránsito de un producto en un almacén específico. Es el límite transaccional donde se aplican los movimientos y bloqueos.
  - `Movement`: Registro inmutable de cada transacción de inventario (`INGRESO` o `VENTA`).
  - `ReplenishmentParameters`: Parámetros de planificación logística (plazo de entrega, stock de seguridad, lote de compra).
- **Servicios de Dominio / Políticas**:
  - `ReplenishmentPolicy`: Servicio de dominio puro que implementa la regla de cálculo de demanda, punto de reorden y cantidades sugeridas.

## 3. Shared Kernel / Infraestructura Transversal (`src/common`)
- **`TenantGuard`**: Extrae, valida y propaga `X-Empresa-Id`.
- **`IdempotencyManager`**: Mecanismo de persistencia y serialización de operaciones repetidas mediante tabla de base de datos con hash SHA-256 de la petición.
- **`AllExceptionsFilter`**: Formateador estándar de errores RFC 7807 (código, mensaje legible, timestamp, path).

## 4. Estrategia de Concurrencia
Para garantizar que el stock nunca sea negativo:
1. En cada `POST /movimientos`, la aplicación inicia una transacción Serializable o Read Committed en PostgreSQL.
2. Ejecuta un bloqueo pesimista sobre la fila del stock:
   ```sql
   SELECT id, stock_actual, stock_transito 
   FROM "ProductWarehouseStock" 
   WHERE "empresaId" = $1 AND "almacenId" = $2 AND "productoId" = $3 
   FOR UPDATE;
   ```
3. Valida en dominio si `stock_actual - cantidad >= 0`.
4. Si es válido, actualiza el stock e inserta el movimiento. Si no, aborta la transacción con `ConflictException` (o `UnprocessableEntityException`).
5. A nivel DDL, la columna cuenta con una restricción de comprobación: `CHECK (stock_actual >= 0)`.
