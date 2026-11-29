# Módulo de Inventario (Inventory Module)

## Descripción
Módulo responsable de la gestión del inventario físico y en tránsito, registro inmutable de movimientos con protección de concurrencia e idempotencia, y cálculo logístico de reposición de stock.

## Capacidades Vigentes (Capabilities)
1. [Regla de Cálculo de Reposición](capabilities/replenishment-policy.md)
   - Demanda diaria calculada sobre ventana de 30 días.
   - Posición de stock ($P = StockActual + Transito$).
   - Punto de Reorden ($ROP$).
   - Cantidad sugerida redondeada a múltiplos de lote de compra.
2. [Movimientos e Invariante de Stock](capabilities/inventory-movements.md)
   - Registro de ingresos (`INGRESO`) y ventas (`VENTA`).
   - Bloqueo pesimista `SELECT FOR UPDATE` para concurrencia.
   - Idempotencia de peticiones duplicadas.
   - Invariante de stock no negativo ($\ge 0$).
3. [Consultas de Stock](capabilities/stock-queries.md)
   - Consulta de stock actual y stock en tránsito por almacén y producto.
   - Filtrado estricto por empresa (`X-Empresa-Id`).

## Historial de Implementación (History)
- `history/001-calculo-reposicion/`: Implementación de la política pura de reposición.
- `history/002-movimientos-concurrencia/`: Implementación de movimientos transaccionales y bloqueo.
- `history/003-stock-consultas/`: Implementación de endpoints de consulta y Swagger.
