# Capacidad: Movimientos de Inventario y Concurrencia (Inventory Movements)

## 1. Comportamiento Esperado
Permite registrar entradas (`INGRESO`) y salidas por venta (`VENTA`) de productos en un almacén para la empresa emisora (`X-Empresa-Id`).

### Endpoint
`POST /movimientos`

### Payload
```json
{
  "almacenId": "alm-001",
  "productoId": "prod-001",
  "tipo": "VENTA", // o "INGRESO"
  "cantidad": 10,
  "idempotencyKey": "req-uuid-12345" // o por cabecera Idempotency-Key
}
```

---

## 2. Invariantes y Reglas de Negocio
1. **Tipo de Movimiento**: Únicamente `INGRESO` o `VENTA`.
2. **Cantidad**: Entero estrictamente positivo ($cantidad \ge 1$).
3. **Invariante de Stock No Negativo**:
   - Para un `INGRESO`: `stock_actual = stock_actual + cantidad`.
   - Para una `VENTA`: `stock_actual = stock_actual - cantidad`.
   - Si `stock_actual - cantidad < 0`, la operación debe abortarse con HTTP `409 Conflict` (o `422 Unprocessable Entity`), indicando mensaje claro: `"Stock insuficiente para realizar la venta"`.
4. **Protección de Concurrencia**:
   - Múltiples ventas concurrentes que compitan por el mismo producto y almacén deben serializarse mediante `SELECT ... FOR UPDATE` sobre la fila del inventario en PostgreSQL.
   - Restricción en la base de datos: `CONSTRAINT chk_stock_non_negative CHECK (stock_actual >= 0)`.
5. **Idempotencia**:
   - Si se reenvía la misma `Idempotency-Key` con el mismo payload, la API no vuelve a restar ni sumar stock; responde inmediatamente con el resultado guardado (`201 Created` idéntico).
   - Si se reenvía la misma `Idempotency-Key` con payload alterado, responde `422 Unprocessable Entity`.
