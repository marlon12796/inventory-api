# Inventory API — Prueba técnica Bluepoint AI

API de reposición de inventario multiempresa construida con TypeScript estricto, NestJS, Prisma y PostgreSQL.

## 1. Resultado y alcance

La solución implementa los cuatro comportamientos solicitados:

- `POST /movimientos`: registra ingresos y ventas.
- `GET /stock`: consulta stock actual, stock en tránsito y posición.
- `GET /sugerencias-reposicion`: calcula sugerencias por almacén y fecha de corte.
- Aislamiento estricto por `X-Empresa-Id`, sin autenticación, como permite el enunciado.

También incluye migraciones Prisma, seed con dos empresas ficticias, Docker Compose, Swagger y pruebas unitarias, E2E y de concurrencia contra PostgreSQL.

## 2. Flujo de trabajo utilizado

Trabajé con un flujo Spec-Driven DDD pragmático, ajustado al tiempo estimado de la prueba:

```text
Enunciado
   ↓
Descubrimiento y supuestos
   ↓
Especificación viva + criterios de aceptación
   ↓
Walking skeleton: NestJS + Prisma + PostgreSQL
   ↓
Entregas verticales por funcionalidad: dominio → DB → aplicación → HTTP
   ↓
Pruebas reales y revisión de evidencia
   ↓
Actualización de specs y documentación final
```

### Etapa 1: descubrimiento

Identifiqué un único bounded context, `inventory`. Separar cada endpoint en un contexto diferente habría añadido complejidad sin una diferencia de lenguaje, ciclo de vida o consistencia que lo justificara.

Las invariantes críticas fueron:

1. El stock actual nunca puede ser negativo.
2. Dos ventas simultáneas deben serializarse correctamente.
3. Una clave de idempotencia no puede duplicar un movimiento.
4. Una empresa nunca puede consultar ni modificar datos de otra.
5. La política de reposición debe ser independiente de NestJS y Prisma.

### Etapa 2: especificación y supuestos

El enunciado deja abiertos varios detalles. Los convertí en decisiones verificables: cantidades enteras positivas, ventana de 30 días inclusiva, fecha de corte por defecto igual a `now`, `404` para recursos de otro tenant, conflicto de idempotencia con payload diferente y stock en tránsito incluido únicamente en la posición.

### Etapa 3: walking skeleton

Preparé un backend mínimo ejecutable con:

- NestJS modular.
- Prisma conectado a PostgreSQL.
- Migraciones y datos ficticios.
- Header obligatorio de tenant.
- Endpoint HTTP real.
- Swagger en `/docs`.

### Etapa 4: entregas verticales por funcionalidad

Una entrega vertical es una funcionalidad pequeña terminada de punta a punta. No es una capa aislada ni una cohorte de usuarios: cada entrega atraviesa dominio, base de datos, aplicación, HTTP y pruebas, de modo que deja un comportamiento usable y verificable.

Implementé 3 entregas principales, que corresponden con las 3 specs históricas del módulo:

1. **Movimientos e idempotencia** (`history/001-movimientos-concurrencia/`): movimiento transaccional con `SELECT ... FOR UPDATE`, constraint de base de datos, stock no negativo e idempotencia.
2. **Consultas de stock** (`history/002-stock-consultas/`): consulta de stock actual y en tránsito filtrada por empresa.
3. **Sugerencias de reposición** (`history/003-sugerencias-reposicion/`): política pura de reposición, prueba del caso oficial de 168 unidades y justificación por producto.

Las pruebas E2E, el aislamiento multiempresa y las ventas simultáneas no son un cuarto o quinto slice: son verificaciones transversales que comprueban los tres slices y sus invariantes.

### Etapa 5: endurecimiento

Probé entradas inválidas, ventas superiores al stock, repetición de claves, payloads incompatibles, recursos de otra empresa y diez ventas concurrentes sobre un stock de 50 unidades.

## 3. Mapa de archivos

### Especificación y decisiones

| Archivo | Propósito |
| --- | --- |
| `specs/constitution.md` | Reglas globales: tenant, stock no negativo, idempotencia, pureza del dominio y prevalencia de la spec viva. |
| `specs/architecture.md` | Bounded context, capas, agregados y estrategia de concurrencia. |
| `specs/inventory/spec.md` | Índice de capacidades vigentes del módulo. |
| `specs/inventory/capabilities/inventory-movements.md` | Contrato de movimientos, invariantes e idempotencia. |
| `specs/inventory/capabilities/stock-queries.md` | Comportamiento de `GET /stock` y aislamiento. |
| `specs/inventory/capabilities/replenishment-policy.md` | Fórmulas, benchmark, supuestos y casos borde. |
| `specs/inventory/history/` | Planes, tareas y resultados históricos de cada slice; no sustituye a las capacidades vigentes. |

### Dominio

| Archivo | Propósito |
| --- | --- |
| `src/inventory/domain/entities/inventory-stock.entity.ts` | Protege la invariación de stock no negativo y aplica ingresos/ventas. |
| `src/inventory/domain/replenishment-policy.ts` | Calcula demanda, posición, punto de reorden y cantidad sugerida sin framework ni DB. |
| `src/inventory/domain/inventory.errors.ts` | Errores de negocio del inventario. |
| `src/inventory/domain/*.spec.ts` | Pruebas rápidas de reglas de dominio. |

### Aplicación e infraestructura

| Archivo o carpeta | Propósito |
| --- | --- |
| `src/inventory/application/commands/` | Caso de uso para registrar movimientos. |
| `src/inventory/application/queries/` | Casos de uso de stock y sugerencias. |
| `src/inventory/infrastructure/controllers/` | Adaptadores HTTP y documentación Swagger. |
| `src/inventory/infrastructure/http/dto/` | Validación y forma de entrada/salida HTTP. |
| `src/inventory/infrastructure/persistence/` | Repositorio Prisma y transacciones PostgreSQL. |
| `src/common/infrastructure/tenant.guard.ts` | Exige `X-Empresa-Id` antes de ejecutar los controladores. |
| `src/common/infrastructure/prisma-idempotency.manager.ts` | Persistencia de claves, hash, estados y respuestas idempotentes. |
| `src/common/infrastructure/all-exceptions.filter.ts` | Formato consistente de errores. |
| `src/main.ts` | Pipes globales, filtro global y Swagger. |
| `src/app.module.ts` | Composición de módulos. |

### Base de datos y ejecución

| Archivo | Propósito |
| --- | --- |
| `prisma/schema.prisma` | Modelos, relaciones, índices y claves únicas multiempresa. |
| `prisma/migrations/` | Evolución reproducible del esquema. |
| `prisma/seed.ts` | Dos empresas ficticias y el benchmark de reposición. |
| `docker-compose.yml` | PostgreSQL local con healthcheck y volumen persistente. |
| `test/*.e2e-spec.ts` | Verificación HTTP contra la aplicación real y PostgreSQL. |

## 4. Criterios de aceptación y trazabilidad

| Criterio | Implementación | Evidencia |
| --- | --- | --- |
| Registrar ingreso/venta | `RegisterMovementHandler` + repositorio transaccional | `test/movimientos.e2e-spec.ts` |
| Stock nunca negativo | Entidad, `SELECT FOR UPDATE` y `CHECK` en DB | `test/concurrencia.e2e-spec.ts` |
| Idempotencia | `IdempotencyService`/`PrismaIdempotencyManager` + unique key por empresa | `test/movimientos.e2e-spec.ts` |
| Consultar stock y tránsito | `GetStockQueryHandler` + filtro por tenant | `test/stock.e2e-spec.ts` |
| Sugerir reposición | `ReplenishmentPolicy` | `src/inventory/domain/replenishment-policy.spec.ts` y `test/sugerencias.e2e-spec.ts` |
| Aislamiento entre empresas | `TenantGuard` y queries siempre acotadas por `empresaId` | `test/movimientos.e2e-spec.ts`, `test/stock.e2e-spec.ts` |
| Validar entradas y errores | DTOs, `ValidationPipe`, errores de dominio y filtro global | tests E2E de errores |
| Documentar API | Decoradores Swagger en controladores y DTOs | `http://localhost:3000/docs` |

## 5. Cómo la especificación guió el código

La spec obligó a mantener la fórmula en `src/inventory/domain/replenishment-policy.ts`, sin importar NestJS, Prisma ni PostgreSQL. También evitó resolver concurrencia con una lectura y escritura separadas: la regla se implementó dentro de una transacción con bloqueo de fila.

La separación multiempresa se reflejó en el modelo de datos mediante `empresaId`, claves únicas compuestas y relaciones compuestas. Así el aislamiento no depende únicamente de recordar un filtro en el controlador.

Cada criterio de aceptación terminó en una prueba o en una restricción de base de datos. Esto permitió que la spec funcionara como contrato y no solamente como documentación descriptiva.

## 6. Qué cambió durante el desarrollo

- La primera versión del flujo de idempotencia estaba concentrada en el handler. Se extrajo a `IdempotencyService` para separar la política de idempotencia del caso de uso de inventario y hacer explícitos los estados y el hash del payload.
- Se añadió una prueba específica de concurrencia con `Promise.all`, porque una prueba unitaria en memoria no demuestra el comportamiento real de PostgreSQL.
- Se mantuvo un único bounded context: el tamaño del reto no justificaba microservicios ni múltiples contextos.
- Se agregaron constraints e índices en Prisma después de revisar que las invariantes no podían depender solo del código de aplicación.

## 7. Verificación realizada

Con PostgreSQL disponible, ejecuté:

```bash
pnpm test
pnpm run build
pnpm run lint
pnpm run test:e2e
pnpm run test:concurrency
```

Resultado observado:

- Tests unitarios: 3 archivos, 11 tests exitosos.
- Tests E2E: 5 archivos, 18 tests exitosos.
- Build de NestJS: exitoso.
- Lint type-aware: exitoso.
- Concurrencia: 10 ventas simultáneas de 10 unidades sobre stock 50; 5 aprobadas, 5 rechazadas y stock final 0.

El test oficial de reposición verifica exactamente: 300 ventas, demanda 10, ROP 90, posición 70, cantidad bruta 160 y sugerencia 168.

## 8. Uso de IA y revisión humana

Se utilizó IA como asistente para explorar el enunciado, proponer estructura, revisar riesgos y acelerar la implementación. La IA no se trató como fuente de verdad: las decisiones finales se contrastaron con el enunciado, la spec, el código y las pruebas.

Dos ejemplos concretos de corrección o rechazo:

1. **Concurrencia:** se rechazó la idea de resolver ventas simultáneas leyendo el stock y guardándolo después. Esa solución puede perder actualizaciones bajo PostgreSQL. Se corrigió usando transacción y `SELECT FOR UPDATE`, y se añadió una prueba real con diez peticiones concurrentes.
2. **Arquitectura:** se descartó separar cada endpoint en un bounded context o microservicio. Para cuatro endpoints y un único modelo de inventario habría aumentado la complejidad sin mejorar la consistencia. Se mantuvo un monolito modular.
3. **Idempotencia:** se corrigió una primera aproximación que solo devolvía el resultado para una repetición secuencial. La solución final persiste la clave por empresa y operación, compara el hash del payload y coordina solicitudes concurrentes.

El código final fue revisado, compilado y probado en el repositorio. No se reutilizó código de terceros fuera de las dependencias declaradas —NestJS, Prisma, PostgreSQL driver, Swagger, class-validator, Supertest y Vitest— ni se utilizaron datos o credenciales reales.

## 9. Ejecución local

Requisitos: Node.js, pnpm y Docker.

```bash
pnpm install
docker compose up -d postgres
pnpm exec prisma migrate deploy
pnpm exec prisma db seed
pnpm run start:dev
```

La API queda en `http://localhost:3000` y Swagger en `http://localhost:3000/docs`.

### Desarrollo con Docker

El `Dockerfile` usa targets multistage (`development`, `build` y `production`). El archivo `docker-compose.override.yml` agrega la API, monta el código fuente y ejecuta `pnpm run start:dev` con watch:

```bash
docker compose up -d postgres
docker compose run --rm api pnpm exec prisma migrate deploy
docker compose run --rm api pnpm exec prisma db seed
docker compose up --build api
```

El override conecta la aplicación al hostname interno `postgres` y conserva `node_modules` en un volumen anónimo para que el montaje del código en Windows no lo oculte.
Antes de ejecutar estos comandos, copia `.env.example` a `.env` y cambia los valores locales. `.env` está excluido de Git; en producción, inyecta estos valores desde el gestor de secretos de la plataforma.

## 10. Diseño AWS (sin desplegar)

La propuesta de arquitectura, la decisión entre EC2/Lambda, la gestión de PostgreSQL y el criterio para separar el cálculo de reposición están documentados en [`docs/aws.md`](docs/aws.md).
