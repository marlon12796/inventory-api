# Slice 001: Registro de Movimientos con Concurrencia e Idempotencia

## Objetivo
Permitir a una empresa registrar movimientos físicos de inventario (`INGRESO` o `VENTA`) en un almacén para un producto específico, asegurando que:
1. El stock nunca sea menor que cero ($stockActual \ge 0$).
2. Ventas concurrentes se serialicen mediante bloqueo pesimista en base de datos (`SELECT FOR UPDATE`).
3. Reintentos de peticiones con la misma clave de idempotencia retornen la respuesta original sin duplicar la operación.
4. El aislamiento multi-tenant por `X-Empresa-Id` impida alterar stock de otra empresa.

## Criterios de Aceptación
1. **`POST /movimientos` con INGRESO**:
   - Incrementa el `stockActual` en la cantidad especificada.
   - Crea un registro inmutable en la tabla `movements`.
   - Retorna HTTP 201 con los datos del movimiento y el stock resultante.
2. **`POST /movimientos` con VENTA**:
   - Si `stockActual >= cantidad`, descuenta la cantidad de `stockActual`.
   - Crea un registro inmutable en `movements`.
   - Retorna HTTP 201 con stock resultante.
3. **Invariante Stock No Negativo**:
   - Si `stockActual < cantidad`, no modifica el stock ni crea el movimiento.
   - Lanza `InsufficientStockError`, retornado como HTTP 422 Unprocessable Entity.
4. **Idempotencia**:
   - Recibe la cabecera `Idempotency-Key` (o campo en el body).
   - Si la clave ya fue procesada exitosamente con el mismo hash de petición, retorna HTTP 201 con la respuesta cacheada sin re-ejecutar.
   - Si la clave se envía con un payload diferente, responde HTTP 422 Idempotency Conflict.
5. **Aislamiento Multi-Tenant**:
   - Si el almacén o producto no existe para la empresa del header `X-Empresa-Id`, retorna HTTP 404 Not Found.
