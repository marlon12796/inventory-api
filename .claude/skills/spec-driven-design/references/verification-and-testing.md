# 🧪 Verificación y Estrategia de Testing en M-SDD

Este documento define la pirámide de pruebas obligatoria y el protocolo de reporte final del agente.

---

## 1. La Pirámide de Pruebas de 3 Niveles

```text
       ▲
      / \     NIVEL 3: Integración Real con PostgreSQL (SELECT FOR UPDATE)
     /   \    pnpm run test:integration (Docker Compose activo)
    /─────\
   /       \   NIVEL 2: Tests E2E de Flujo HTTP (supertest con getHttpServer())
  /         \  pnpm run test:e2e (Validación de contratos, DTOs, filtros)
 /───────────\
/             \ NIVEL 1: Tests Unitarios Puros TDD (Dominio y Políticas)
/───────────────\ pnpm run test (Rápido, 0 I/O, sin DB ni framework)
```

### Nivel 1: Dominio Puro (Unit Tests)
* Prueba las entidades (`wallet.aggregate.spec.ts`) y políticas matemáticas (`credit-limit.policy.spec.ts`).
* 100% en memoria, ejecución en milisegundos.
* Garantiza que las invariantes no se rompan ante entradas inesperadas.

### Nivel 2: E2E de Casos de Uso (`request(app.getHttpServer())`)
* Prueba la tubería HTTP completa: Controllers ➔ DTOs con ValidationPipe ➔ Handlers CQRS ➔ AllExceptionsFilter.
* Valida:
  * Happy path (201 Created con response tipado).
  * Idempotencia en memoria (reintento retorna 201 en caché).
  * Conflicto de idempotencia (misma clave, diferente payload retorna 409).
  * Errores de dominio mapeados a HTTP (422 Unprocessable Entity, 404 Not Found).
  * Aislamiento multi-tenant (cabecera `X-Merchant-Id` ausente ➔ 400, ajena ➔ 404).

### Nivel 3: Concurrencia Real (Integration Tests)
* Corre contra la base de datos PostgreSQL real con transacciones ACID.
* Lanza 10 o más peticiones simultáneas con `Promise.all`.
* Verifica que el saldo nunca quede en negativo y que la base de datos bloquee con `SELECT FOR UPDATE`.

---

## 2. Protocolo de Reporte de Evidencia del Agente

El agente ejecuta el vertical slice de forma autónoma y **solo al finalizar** presenta este reporte:

```markdown
### 📋 Reporte de Verificación y Evidencia M-SDD

1. **Implementado:**
   - [Breve resumen de comandos, queries, agregados y migraciones creadas]

2. **Batería de Pruebas Ejecutadas:**
   - Unit Tests: XX pasados (0 fallos).
   - E2E Tests: XX pasados (0 fallos).
   - Integration / Concurrency: XX pasados contra PostgreSQL real.
   - Build: Compilación NestJS limpia sin errores.

3. **Invariantes y Evidencia Concurrente:**
   - [Confirmación de que SELECT FOR UPDATE y constraints mantuvieron el balance >= 0]

4. **Desviaciones o Supuestos:**
   - [Cualquier decisión técnica adoptada respecto a la spec original]
```
