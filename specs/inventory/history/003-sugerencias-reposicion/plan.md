# Plan de Implementación: Slice 003 (GET /sugerencias-reposicion)

## Capas
1. **Dominio**:
   - `InventoryStock.evaluarReposicion(ventas30Dias)` ejecuta la política pura.
   - `InventoryStockRepository.getUnitsSoldIn30Days(empresaId, almacenId, productoId, cutoffDate)` consulta la suma de ventas en la ventana.
   - `InventoryStockRepository.findStocks(empresaId, almacenId)` obtiene los productos del almacén.
2. **Aplicación**:
   - `SugerirReposicionQueryDto`: Validación de `almacenId` y `fechaCorte`.
   - `SugerirReposicionUseCase`:
     - Valida existencia del almacén para la empresa (si no existe, lanza `WarehouseNotFoundError`).
     - Obtiene los stocks del almacén.
     - Para cada stock, consulta las unidades vendidas en los últimos 30 días con respecto a la fecha de corte.
     - Llama a `stock.evaluarReposicion(unidadesVendidas)`.
     - Mapea a `SugerenciasReposicionResponseDto`.
3. **Infraestructura / HTTP**:
   - `SugerenciasController` con `@Get('sugerencias-reposicion')`, protegido con `TenantGuard` y documentado en Swagger.
