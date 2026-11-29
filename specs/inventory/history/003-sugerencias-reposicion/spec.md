# Slice 003: Sugerencias de Reposición (GET /sugerencias-reposicion)

## Objetivo
Calcular por almacén y fecha de corte las necesidades de reposición de inventario utilizando la regla logística pura encapsulada en el Aggregate Root (`InventoryStock.evaluarReposicion`), devolviendo para cada producto qué pedir y su justificación detallada.

## Criterios de Aceptación
1. Recibe obligatoriamente el query param `almacenId` y opcionalmente `fechaCorte` (formato ISO-8601). Si `fechaCorte` no se especifica, toma la fecha/hora actual del sistema.
2. Calcula para cada producto del almacén:
   - Ventas históricas en la ventana de 30 días $[fechaCorte - 30\text{ días}, fechaCorte]$.
   - Demanda diaria ($ventas / 30$).
   - Posición de inventario ($stockActual + stockTransito$).
   - Punto de Reorden ($ROP = Demanda \times Plazo + Seguridad$).
   - Condición: $Posicion \le ROP$.
   - Cantidad Bruta y Cantidad Sugerida (redondeada hacia arriba a múltiplo de lote).
   - Justificación en texto legible explicando la recomendación.
3. El caso oficial de prueba del enunciado (300 unidades vendidas, plazo 7, seguridad 20, stock 50, tránsito 20, lote 24) debe arrojar exactamente:
   - ROP: 90
   - Posición: 70
   - Cantidad Bruta: 160
   - Cantidad Sugerida: **168 unidades**.
4. Valida aislamiento: si el almacén no pertenece a la empresa del `X-Empresa-Id`, retorna HTTP 404 Not Found.
5. Si falta la cabecera `X-Empresa-Id`, retorna HTTP 400 Bad Request.
