# Capacidad: Regla de Cálculo de Reposición (Replenishment Policy)

## 1. Definición del Problema y Fórmula Logística
Cada producto en un almacén cuenta con los siguientes parámetros logísticos:
- **Plazo de entrega ($L$, en días)**: Tiempo que tarda el proveedor en entregar el pedido.
- **Stock de seguridad ($SS$)**: Nivel mínimo para amortiguar variaciones de demanda.
- **Lote de compra ($Q_{lote}$)**: Tamaño del paquete o múltiplo mínimo de compra ($\ge 1$).
- **Stock actual ($S$)**: Unidades físicas disponibles en el almacén.
- **Stock en tránsito ($T$)**: Unidades ya pedidas en camino.
- **Días de cobertura ($C$)**: Días que se busca cubrir con la reposición (14 días por defecto).
- **Fecha de corte ($t_{corte}$)**: Fecha límite para la ventana de cálculo de demanda.

### Pasos de Cálculo:
1. **Demanda diaria ($D_d$)**:
   $$D_d = \frac{\text{Unidades vendidas en los 30 días previos a la fecha de corte (inclusive)}}{30}$$
2. **Posición de stock ($P$)**:
   $$P = S + T$$
3. **Punto de Reorden ($ROP$)**:
   $$ROP = D_d \times L + SS$$
4. **Condición de Disparo**:
   Se evalúa reponer si y solo si:
   $$P \le ROP$$
5. **Cantidad Bruta ($Q_{bruta}$)**:
   $$Q_{bruta} = D_d \times (L + C) + SS - P$$
6. **Cantidad Sugerida ($Q_{sug}$)**:
   Si $P \le ROP$ y $Q_{bruta} > 0$:
   $$Q_{sug} = \left\lceil \frac{Q_{bruta}}{Q_{lote}} \right\rceil \times Q_{lote}$$
   Si $P > ROP$ o $Q_{bruta} \le 0$:
   $$Q_{sug} = 0 \quad (\text{No requiere reposición})$$

---

## 2. Caso de Prueba Oficial (Benchmark)
- **Ventas en 30 días**: $300$ unidades.
- **Demanda diaria ($D_d$)**: $300 / 30 = 10$ unidades/día.
- **Plazo de entrega ($L$)**: $7$ días.
- **Stock de seguridad ($SS$)**: $20$ unidades.
- **Stock actual ($S$)**: $50$ unidades.
- **Stock en tránsito ($T$)**: $20$ unidades.
- **Lote de compra ($Q_{lote}$)**: $24$ unidades.
- **Cobertura ($C$)**: $14$ días.

### Evaluación:
- **Punto de Reorden ($ROP$)**: $10 \times 7 + 20 = 70 + 20 = \mathbf{90}$
- **Posición ($P$)**: $50 + 20 = \mathbf{70}$
- **Condición**: $70 \le 90$ $\implies$ **Requiere reposición (Verdadero)**.
- **Cantidad Bruta**: $10 \times (7 + 14) + 20 - 70 = 210 + 20 - 70 = \mathbf{160}$ unidades.
- **Cantidad Sugerida**: $\lceil 160 / 24 \rceil \times 24 = 7 \times 24 = \mathbf{168}$ unidades.

---

## 3. Supuestos y Casos Borde Identificados
El enunciado deja algunos casos sin definir. Se documentan aquí las decisiones técnicas tomadas:

1. **Demanda diaria decimal**: Si las ventas no son múltiplo de 30 (ej. 35 unidades en 30 días $\implies D_d = 1.166...$), los cálculos intermedios de ROP y Cantidad Bruta preservan precisión en coma flotante. El redondeo al múltiplo del lote final absorbe la fracción convirtiéndola en unidades enteras.
2. **Cero ventas en 30 días**: $D_d = 0$. En ese caso, $ROP = SS$. Si la posición actual es menor que el stock de seguridad ($P < SS$), se sugiere reponer para alcanzar el stock de seguridad, redondeando a múltiplo de lote. Si $P \ge SS$, sugerencia = 0.
3. **Posición superior a ROP**: Si $P > ROP$, no se sugiere pedido ($Q_{sug} = 0$). El reporte de la API incluye la justificación `"Posición de stock (P) supera el punto de reorden (ROP)"`.
4. **Fecha de corte no proporcionada**: Si el usuario no envía `fechaCorte` en el query string, se asume por defecto la fecha y hora actual del servidor (`NOW()`).
5. **Ventana temporal implementada**: La consulta considera movimientos con `createdAt >= fechaCorte - 30 días` y `createdAt <= fechaCorte`. Es una ventana móvil de 30 × 24 horas, con ambos límites inclusivos. Esta decisión reproduce el benchmark de 300 unidades. Si el negocio requiere días calendario, deberá definirse además una zona horaria de negocio y calcular el inicio y fin del día en esa zona antes de convertirlos a UTC.
6. **Zona horaria**: Los timestamps se almacenan y comparan como instantes UTC. La API acepta fechas ISO-8601 y los consumidores deben enviar un offset explícito cuando la fecha represente una hora local, por ejemplo `2026-11-29T23:59:59-05:00` para Lima.
7. **Venta con cantidad decimal**: No se permiten cantidades decimales en movimientos físicos; todas las unidades físicas de inventario son enteros estrictos $\ge 1$.
8. **Lote de compra inválido**: El lote debe ser un entero estrictamente $\ge 1$. Un valor $\le 0$ lanza una excepción de dominio (`DomainValidationException`).
