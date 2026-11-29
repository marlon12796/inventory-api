# 🏛️ Fronteras por Capas en M-SDD (Clean Architecture & DDD)

Este documento define la regla inmutable de qué artefacto pertenece a qué capa para evitar fugas de abstracción y dependencias circulares.

```text
┌────────────────────────────────────────────────────────┐
│                   INFRASTRUCTURE                       │
│  Controllers, DTOs HTTP/Swagger, Prisma, Guards,       │
│  AllExceptionsFilter, Repositorios Concretos           │
└───────────────────────────┬────────────────────────────┘
                            │  depende de
                            ▼
┌────────────────────────────────────────────────────────┐
│                     APPLICATION                        │
│  Commands, Queries, Handlers, Puertos / Interfaces:    │
│  IdempotencyManager, WalletRepository, Service         │
└───────────────────────────┬────────────────────────────┘
                            │  depende de
                            ▼
┌────────────────────────────────────────────────────────┐
│                       DOMAIN                           │
│  Entidades, Agregados, Value Objects, Políticas puras, │
│  Enums (IdempotencyOperation), Domain Errors           │
└────────────────────────────────────────────────────────┘
```

---

## 1. Capa DOMAIN (`src/[context]/domain/` o `src/common/domain/`)

### ¿Qué vive aquí?
* **Entidades y Agregados:** Clases con métodos de mutación que protegen invariantes (`wallet.aggregate.ts`).
* **Value Objects:** Objetos inmutables sin identidad (`transaction-type.vo.ts`).
* **Políticas de Dominio (Domain Policies / Strategies):** Fórmulas matemáticas y reglas de negocio puras (`credit-limit.policy.ts`).
* **Enums del Dominio:** Catálogos oficiales tipados (`IdempotencyOperation.ts`, `IdempotencyStatus.ts`, `TransactionType.ts`).
* **Errores de Dominio (`*.errors.ts`):** Clases que extienden `Error` (`InsufficientFundsError`, `IdempotencyConflictError`).

### 🚫 Reglas Prohibitivas:
* Cero imports de `@nestjs/*` (salvo decoradores de metadata si es estrictamente necesario, pero preferible 100% agnóstico).
* Cero imports de `@prisma/*`, ORMs, o drivers de base de datos.
* Cero referencias a HTTP (Status codes como 404, 409, 500 están prohibidos en el dominio).

---

## 2. Capa APPLICATION (`src/[context]/application/` o `src/common/application/`)

### ¿Qué vive aquí?
* **Commands y Queries (CQRS):** Objetos de transferencia interna (`register-transaction.command.ts`, `get-wallet.query.ts`).
* **Command & Query Handlers:** Orquestan la llamada al repositorio, invocan al agregado y persisten los cambios.
* **Puertos de Salida (Output Ports / Interfaces):**
  * `WalletRepository` (interface y Symbol token `WALLET_REPOSITORY`).
  * `IdempotencyManager` (interface y Symbol token `IDEMPOTENCY_MANAGER`).
* **Servicios de Aplicación:** Orquestadores transversales como `IdempotencyService` (calcula el hash SHA-256 y delega al manager).
* **DTOs de Respuesta de Aplicación:** Clases que encapsulan la respuesta del caso de uso.

### 🚫 Reglas Prohibitivas:
* No contiene lógica SQL, consultas directas a Prisma ni llamadas de red.
* Depende únicamente del Dominio y expone contratos para que Infraestructura los implemente.

---

## 3. Capa INFRASTRUCTURE (`src/[context]/infrastructure/` o `src/common/infrastructure/`)

### ¿Qué vive aquí?
* **Persistencia:** Implementaciones de los puertos (`PrismaWalletRepository`, `PrismaIdempotencyManager`, `PrismaService`).
* **Controladores HTTP:** `@Controller()`, `@Post()`, `@Get()`.
* **DTOs de Entrada HTTP:** Con decoradores de validación (`class-validator`) y documentación OpenAPI (`@ApiProperty()`).
* **Seguridad y Transversalidad:** `TenantGuard` (`X-Merchant-Id`), decoradores de parámetros (`@TenantId()`).
* **Mapeo de Errores Global:** `AllExceptionsFilter` (captura errores de dominio como `InsufficientFundsError` y los traduce a HTTP 422 sin que el dominio sepa qué es un 422).

---

## 🎯 Ejemplo Canónico de Decisión (El caso `IdempotencyManager`):

* `IdempotencyOperation` y `IdempotencyStatus` van en **`domain/`** (es vocabulario ubicuo del sistema).
* `IdempotencyConflictError` va en **`domain/idempotency.errors.ts`** (es un error de negocio que cruza capas).
* `interface IdempotencyManager` va en **`application/idempotency.manager.ts`** (es el puerto que los use cases necesitan).
* `PrismaIdempotencyManager` va en **`infrastructure/prisma-idempotency.manager.ts`** (es la implementación tecnológica con PostgreSQL).

---

## 4. El Módulo Transversal / Shared Kernel (`src/common/` o `src/shared/`)

Para evitar duplicar configuraciones técnicas en cada Bounded Context, todo lo transversal se centraliza en `src/common/` bajo un módulo `@Global()` de NestJS. 

**Regla de oro:** La configuración de base de datos (Prisma, Drizzle, Redis, PostgreSQL), los filtros globales y los guards **viven en Infrastructure de Common, NUNCA en Domain**.

### Estructura de `src/common/`:

```text
src/common/
├── common.module.ts                   <-- Módulo @Global() que exporta los providers
├── domain/                            <-- Contratos y errores transversales
│   ├── idempotency.domain.ts          <-- Enums (IdempotencyOperation, IdempotencyStatus)
│   └── idempotency.errors.ts          <-- Clases de error puras de idempotencia
│
├── application/                       <-- Puertos y servicios orquestadores
│   ├── idempotency.manager.ts         <-- interface IdempotencyManager + Symbol token
│   └── idempotency.service.ts         <-- Servicio que calcula SHA-256 y delega al manager
│
└── infrastructure/                    <-- Adaptadores y configuración técnica
    ├── prisma.service.ts              <-- Conexión de BD, pool y driver adapter (Prisma/Drizzle)
    ├── prisma-idempotency.manager.ts  <-- Persistencia real en la tabla idempotency_records
    ├── all-exceptions.filter.ts       <-- Filtro global (Catch-All) que traduce errores de dominio a HTTP
    ├── tenant.guard.ts                <-- Guard de aislamiento multi-tenant (X-Merchant-Id)
    └── tenant.decorator.ts            <-- Decorador @TenantId() para controladores
```

### ¿Por qué esta estructura es superior?
1. **Los Bounded Contexts (ej: `wallet`) se mantienen limpios:** No configuran conexiones a Postgres ni saben cómo se conecta Prisma; solo inyectan `PrismaService` o los repositorios.
2. **El Dominio sigue siendo 100% puro:** Si mañana cambias Prisma por Drizzle o agregas Redis, solo modificas `src/common/infrastructure/`, sin tocar una sola entidad, agregado o caso de uso.
3. **Mapeo global de errores sin ensuciar los Handlers:** Los casos de uso lanzan errores puros (`WalletNotFoundError`, `InsufficientFundsError`). El `AllExceptionsFilter` en `infrastructure/` los atrapa a nivel de framework y decide si responder 404, 409 o 422. Los Handlers jamás importan `HttpException` ni conocen códigos HTTP.
