# Constitución del Sistema (M-SDD)

Este documento define las **leyes inviolables** que rigen el diseño y la implementación de la API de Reposición de Inventario. Ninguna decisión técnica o requerimiento funcional puede contradecir estos principios.

---

## Artículo 1: Aislamiento Multi-Tenant Estricto
1. Toda petición a la API debe identificar de manera obligatoria a la empresa emisora mediante el header `X-Empresa-Id`.
2. Si el header `X-Empresa-Id` no está presente o está vacío, la API debe rechazar la petición inmediatamente con código HTTP `400 Bad Request`.
3. Ninguna empresa puede ver, consultar, modificar o inferir la existencia de datos de otra empresa.
4. Si un recurso solicitado (almacén, producto o movimiento) pertenece a otra empresa o no existe, la API debe responder `404 Not Found` para evitar enumeración y fuga de información.

---

## Artículo 2: Invariante Absoluto de Stock No Negativo
1. El stock actual de un producto en un almacén **nunca puede ser menor que 0**, bajo ninguna circunstancia.
2. Si una venta (`VENTA`) o salida supera el stock disponible en ese instante, la transacción debe ser rechazada con error de dominio `409 Conflict` (o `422 Unprocessable Entity`), indicando stock insuficiente.
3. Este invariante debe estar garantizado por **defensa en profundidad**:
   - **Nivel de Aplicación/Dominio**: Bloqueo pesimista (`SELECT ... FOR UPDATE`) sobre la fila del stock en la base de datos para serializar ventas concurrentes.
   - **Nivel de Base de Datos**: Restricción explícita en PostgreSQL (`CHECK (stock_actual >= 0)`).

---

## Artículo 3: Idempotencia en Movimientos
1. Todo movimiento registrado (`POST /movimientos`) debe aceptar una clave de idempotencia (`Idempotency-Key` en cabecera o payload).
2. Repetir una petición con la misma clave de idempotencia y el mismo payload no duplica el movimiento ni altera el stock adicionalmente; retorna la respuesta original almacenada.
3. Si se repite una clave de idempotencia con un payload distinto, debe rechazarse con `422 Unprocessable Entity` por conflicto de idempotencia.
4. Las operaciones siguen la máquina de estados: `PROCESSING` -> `COMPLETED` / `FAILED`.

---

## Artículo 4: Pureza del Dominio de Cálculo
1. Las reglas de reposición (`ReplenishmentPolicy`) deben residir en el núcleo del Dominio y ser **100% independientes** de NestJS, Prisma, PostgreSQL o cualquier librería externa.
2. La fórmula de reposición recibe tipos de datos primitivos o Value Objects puros y retorna un resultado determinista sin efectos secundarios (I/O o acceso a base de datos).
3. Todas las operaciones de cantidades físicas se expresan en números enteros positivos (unidades indivisibles).

---

## Artículo 5: Fuente de Verdad y Evolución (Regla de Prevalencia)
1. Los archivos bajo `specs/inventory/capabilities/*.md` representan el comportamiento **vigente** del sistema.
2. Los documentos históricos en `specs/inventory/history/` guardan el registro de tareas y no prevalecen sobre las capacidades vivas.
3. El código debe guiarse estrictamente por los criterios de aceptación y los supuestos documentados en la especificación.
