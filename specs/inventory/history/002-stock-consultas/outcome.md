# Outcome: Slice 002 — GET /stock

## 1. Resumen de lo Implementado

- **`ConsultarStockUseCase`**: Orquesta la consulta delegando a `InventoryStockRepository.findStocks(empresaId, almacenId?, productoId?)`. Sin SQL, sin Prisma.
- **`StockController`**: `GET /stock` protegido con `TenantGuard` (`X-Empresa-Id`). Acepta query params opcionales `almacenId` y `productoId`.
- **`PrismaInventoryStockRepository.findStocks`**: Filtra por `empresaId` en la cláusula `where`, garantizando que nunca retorne datos de otra empresa.
- **`StockItemResponseDto`**: `almacenId`, `productoId`, `stockActual`, `stockTransito`, `posicion` ($stockActual + stockTransito$).

## 2. Evidencia de Pruebas

```bash
$ pnpm build  →  Exit code 0 (TypeScript strict, cero errores)

$ pnpm test:e2e

 ✓ test/app.e2e-spec.ts (1 test) 377ms
 ✓ test/stock.e2e-spec.ts (6 tests) 490ms
       ✓ debe rechazar con 400 si falta X-Empresa-Id
       ✓ debe retornar todos los stocks de empresa-alpha
       ✓ debe filtrar correctamente por almacenId
       ✓ debe filtrar correctamente por almacenId y productoId
       ✓ debe retornar [] si se consulta el almacen de otra empresa
       ✓ empresa-beta no puede ver stocks de empresa-alpha
 ✓ test/movimientos.e2e-spec.ts (6 tests) 595ms

 Test Files  3 passed (3)
      Tests  13 passed (13)
   Duration  2.91s
```

## 3. Decisiones y Supuestos
- Consultar con `almacenId` o `productoId` de otra empresa retorna `[]` vacío — no `404` — porque es una consulta de colección; la ausencia de resultados no es un error de negocio.
