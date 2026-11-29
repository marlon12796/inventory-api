# Plan de Implementación: Slice 002 (GET /stock)

## Capas
1. **Dominio**: `InventoryStockRepository.findStocks(empresaId, almacenId?, productoId?)` — ya definido y implementado en Slice 001.
2. **Aplicación**: `ConsultarStockUseCase` — orquesta la consulta delegando al repositorio.
3. **Infraestructura / HTTP**: `StockController` con `@Get('stock')`, `TenantGuard` y Swagger. DTOs de respuesta.
