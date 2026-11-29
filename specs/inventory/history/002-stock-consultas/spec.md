# Slice 002: Consulta de Stock Actual y en Tránsito (GET /stock)

## Objetivo
Permitir a una empresa consultar el stock físico disponible y en tránsito por producto y almacén, garantizando aislamiento estricto multi-tenant por `X-Empresa-Id`.

## Criterios de Aceptación
1. `GET /stock` sin filtros retorna todo el inventario de la empresa con `stockActual`, `stockTransito` y `posicion` ($stockActual + stockTransito$).
2. Acepta filtros opcionales: `?almacenId=...` y/o `?productoId=...`.
3. Nunca retorna datos de otra empresa aunque se envíe un `almacenId` o `productoId` ajeno. Retorna `[]`.
4. Si falta la cabecera `X-Empresa-Id`, retorna `400 Bad Request`.
