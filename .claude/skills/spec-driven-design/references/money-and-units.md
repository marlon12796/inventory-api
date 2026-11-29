# 💰 Manejo de Dinero y Unidades en M-SDD (The Money Pattern)

Este documento contiene las reglas de oro para modelar, almacenar y operar dinero sin errores de redondeo IEEE 754 ni inconsistencias de unidades.

---

## 1. La Ley Fundamental: Todo en Centavos Enteros

* **Prohibido usar `Float` o `Double`:** `0.1 + 0.2 = 0.30000000000000004`. En un sistema financiero, los errores de redondeo de punto flotante provocan pérdidas de dinero y fallos de balance.
* **Todo se almacena en la unidad mínima indivisible de la moneda (centavos):**
  * `$100.00 USD` se representa como `10000`.
  * `$1.50 USD` se representa como `150`.
  * `$0.01 USD` se representa como `1`.

---

## 2. Tipos de Datos en PostgreSQL y Prisma

### ¿`INTEGER` o `BIGINT`?
* **`Int` (32 bits con signo):**
  * Rango: hasta `2,147,483,647` centavos = **~$21.4 Millones de USD**.
  * Adecuado para: billeteras individuales o apps retail con límites controlados.
* **`BigInt` (64 bits con signo) — RECOMENDADO PARA ESCALA:**
  * Rango: hasta `9,223,372,036,854,775,807` centavos = **~$92 Trillones de USD**.
  * Evita el desbordamiento (Overflow) en cuentas recaudadoras, balances corporativos o monedas muy devaluadas (Pesos colombianos, Guaraníes, Yenes).

---

## 3. Homogeneidad de Unidades (La Regla del Seed y Parámetros)

Un error crítico común es guardar el saldo en centavos pero los parámetros de ajuste en dólares:

```typescript
// ❌ ERROR GRAVE: Mezcla de unidades
balanceCents: 100000,       // 100,000 centavos ($1,000.00)
adjustmentMultiple: 50,     // 50 dólares (¡debería ser 5,000 centavos!)
// Si redondeas 123,000 centavos con múltiplo 50, da 123,000 en vez de 125,000.

// ✅ CORRECTO: 100% homogéneo en centavos
balanceCents: 100000,       // $1,000.00
creditLimitCents: 100000,   // $1,000.00
amountCents: 3000,          // $30.00
adjustmentMultiple: 5000,   // $50.00 (múltiplo en centavos)
```

**Regla mnemotécnica:** Si un atributo lleva el sufijo `Cents` o se compara contra montos monetarios, sus parámetros de ajuste y cálculos intermedios **también deben estar en centavos**.
