---
name: m-sdd
description: >-
  Marlon's Spec-Driven DDD (M-SDD). Use this skill whenever the user asks to design,
  architect, plan, or build a project or feature using M-SDD, mentions the Marlon flow,
  spec-driven DDD, or asks for a pragmatic DDD workflow without analysis paralysis.
---

# 🚀 Metodología M-SDD (*Marlon’s Spec-Driven DDD*)

> **Lema:** *"Diseña como arquitecto, entrega como hacker pragmático."*

M-SDD es un framework de diseño y desarrollo orientado al dominio (DDD) pragmático creado por Marlon. Su objetivo es eliminar la parálisis por análisis (*analysis paralysis*), evitar la sobre-fragmentación de contextos y entregar software funcional de punta a punta desde el primer día, manteniendo el rigor arquitectónico y la consistencia en producción.

---

## 🏛️ Los 9 Principios Fundamentales de M-SDD

1. **Fronteras por Modelo, Lenguaje y Consistencia:**
   * Los Bounded Contexts se identifican por diferencias en el lenguaje ubicuo, modelos, invariantes, responsabilidades, procesos y necesidades de autonomía.
   * No crear contextos únicamente por separar endpoints, controladores, CRUDs o funciones matemáticas.
   * El Modular Monolith es la opción inicial cuando los modelos y las necesidades de consistencia pueden coexistir.
   * Los límites identificados inicialmente son hipótesis que se validan durante la evolución del proyecto.
   * Separar contextos cuando exista evidencia de que sus modelos, reglas, ciclo de vida o autonomía lo justifiquen.

2. **Clasificación como Hipótesis y Regla del 80/20:**
   * La clasificación de subdominios (`Core`, `Supporting`, `Generic`) es una **hipótesis de trabajo inicial**, no un dogma tallado en piedra.
   * El 80% del tiempo de modelado táctico se invierte en el **Core Domain** (donde reside el riesgo, el dinero y la ventaja competitiva). Los módulos de soporte y genéricos se resuelven con código directo o librerías.

3. **Dominio Puro e Inmune al Framework:**
   * Las invariantes y fórmulas de negocio viven en la capa `domain/` como TypeScript/código puro.
   * **Regla estricta:** La capa de dominio jamás importa dependencias de frameworks (NestJS, Express), ORMs (Prisma, TypeORM) ni librerías de infraestructura/HTTP. Si cambias el framework mañana, el dominio ni se entera.

4. **Defensa en Profundidad para Concurrencia:**
   * La entidad valida las invariantes en memoria RAM, pero **la memoria del proceso no previene condiciones de carrera (*race conditions*) en producción**.
   * **Identificar el invariante vulnerable a concurrencia** y seleccionar la estrategia apropiada según el escenario (no aplicar OCC y Pessimistic Locking simultáneamente ni de forma indiscriminada).
   * **Estrategias según el caso de uso:**
     * **Pessimistic Locking (`SELECT ... FOR UPDATE`):** Para alta contención transaccional, saldos o reservas (donde el conflicto es costoso y debe serializarse).
     * **Optimistic Concurrency Control (OCC con `version`):** Para baja contención o edición colaborativa (donde las colisiones son raras y se prefiere fallar rápido).
     * **Atomic Updates (`UPDATE ... WHERE saldo >= monto`):** Para contadores o decrementos atómicos directos sin lógica intermedia.
     * **Constraints en DB (`CHECK (saldo >= 0)`, `UNIQUE`):** Red de seguridad definitiva que el motor de BD garantiza ante cualquier fallo de la app.
     * **Niveles de Aislamiento (`Isolation Levels`):** Ajustar adecuadamente según el motor de base de datos.
   * Las operaciones críticas deben ejecutarse dentro de transacciones de DB evaluando deadlocks, reintentos y orden de bloqueo.
   * **Verificación obligatoria:** Verificar siempre los escenarios concurrentes con pruebas de integración contra la DB real (ej: 10 peticiones simultáneas con `Promise.all`), no únicamente con mocks en memoria.

5. **Desarrollo Guiado por Especificaciones (Spec-Driven):**
   * El diseño y las decisiones viven dentro del repositorio Git en la carpeta **`specs/`**.
   * Se separan las especificaciones técnicas (`specs/`) de la documentación de usuario o reportes finales (`docs/`).

6. **Límites de Consistencia y Aggregates (Consistencia Transaccional Real):**
   * Identificar los invariantes que deben cumplirse inmediatamente dentro de una operación de negocio.
   * Diseñar Aggregates como **límites de consistencia transaccional**, no como agrupaciones de tablas ni árboles relacionales.
   * Mantener los Aggregates lo más pequeños posible (centrados en proteger la regla crítica, idealmente 1 entidad raíz).
   * Las operaciones sobre un Aggregate deben proteger sus invariantes dentro de una única transacción.
   * Referenciar otros Aggregates únicamente por identidad (`clientId: string`, no anidar el objeto entero).
   * No crear Aggregates, Entities o Value Objects únicamente para cumplir una estructura formal DDD si no protegen invariantes.
   * Usar consistencia eventual (eventos de dominio / outbox pattern) cuando los procesos involucren límites de consistencia independientes.

7. **Spec-Driven Development con Exploración Controlada (Spikes y Experimentos):**
   * La implementación de funcionalidades de negocio requiere una spec aprobada.
   * Se permiten spikes, prototipos y experimentos técnicos sin aprobación previa de una spec (ej: probar Prisma con PostgreSQL, comparar `SELECT FOR UPDATE` contra OCC, medir Redis, evaluar una librería, crear un prototipo de integración con Niubiz/Stripe).
   * Los experimentos deben tener un alcance limitado (*time-boxed*) y no convertirse automáticamente en código productivo sin refactorizar.
   * Cuando un experimento modifica o valida decisiones arquitectónicas, actualizar los artefactos correspondientes (`specs/architecture.md` u `outcome.md`).
   * Las decisiones técnicas importantes deben quedar documentadas en el repositorio.

8. **Verificación Real y Evidencia (Cero Declaraciones sin Pruebas):**
   * La IA nunca da por terminada una tarea simplemente porque "generó código". Debe comprobar que realmente funciona en el entorno real y declarar la evidencia concreta.
   * **Batería de verificación según corresponda:**
     * Compilación limpia / Type checking (`build` / `tsc`).
     * Tests unitarios de dominio y aplicación.
     * Tests de integración y concurrencia contra la DB real.
     * Tests E2E punta a punta levantando la app HTTP (`request(app.getHttpServer())`) que prueben los casos de uso reales.
     * Migraciones aplicadas y datos de seed verificados.
     * Constraints de DB e invariantes de negocio garantizados.
     * Aislamiento multi-tenant y seguridad de cabeceras.
   * **Protocolo de Reporte del Agente (Autonomía hasta completar):**
     * El agente NO debe interrumpir al usuario en cada paso intermedio con preguntas innecesarias.
     * Ejecuta el vertical slice completo y, **solo al final**, cuando el test E2E punta a punta con el servidor HTTP (`getHttpServer()`) haya verificado el flujo verdadero, reporta la evidencia:
       1. Qué se implementó.
       2. Qué pruebas se ejecutaron y pasaron.
       3. Qué pruebas fallaron (si las hubo) y cómo se corrigieron.
       4. Qué no pudo verificarse automáticamente (si aplica).
       5. Desviaciones o supuestos adoptados respecto a la spec.
       6. Preguntar **una sola vez al final** si el usuario aprueba o desea ajustes.

9. **Fuente de Verdad y Evolución de Especificaciones (La Regla de Prevalencia):**
   * Cada módulo mantiene una especificación viva (`spec.md` o carpeta `capabilities/`) que representa **exclusivamente su comportamiento vigente**.
   * Todo cambio aprobado debe actualizar la especificación viva correspondiente en la Fase 5.
   * Los cambios históricos conservan sus propios artefactos de planificación e implementación (en `history/` o carpetas de slice).
   * **Regla de prevalencia:** Los documentos históricos **nunca prevalecen** sobre la especificación viva.
   * Ningún agente puede asumir que una especificación histórica representa el comportamiento actual sin verificar su vigencia frente a la spec viva.

---

## 🔄 El Ciclo de Vida M-SDD (5 Fases)

```text
[ FASE 1: Descubrimiento & Fronteras ] ──> [ FASE 2: El Flujo Crítico ] ──> [ FASE 3: Walking Skeleton ]
            (1 a 2 horas)                             (1 hora)                         (Día 1)
            - Big-Picture Storming                    - Risk-First                     - Infra + App + DB viva
            - Validar Bounded Contexts                - Invariantes & Agregado         - Flujo vivo end-to-end
            - specs/constitution.md                   - specs/001-feature/spec.md
            - specs/architecture.md
                                                               │
                                                               ▼
[ FASE 5: Aprendizaje & Endurecimiento ] <────── [ FASE 4: Vertical Slices ]
            - Feedback y estrés                              (Bucle Diario)
            - Revisar hipótesis                              - Protocolo de 3 Preguntas
            - Actualizar specs/ y outcome.md                 - Comando ➔ Regla ➔ Evento
            - Pruebas reales de estrés                       - Dominio ➔ DB ➔ API (➔ UI si aplica)
```

### Fase 1: Descubrimiento y Fronteras (1 a 2 horas)
* **Big-Picture Event Storming exprés:** Línea de tiempo con solo 6 a 8 eventos de dominio clave de izquierda a derecha.
* **Prueba de los Bounded Contexts:** ¿Chocan los conceptos o las palabras significan cosas distintas?
  * Si NO chocan $\to$ 1 solo Bounded Context (Modular Monolith).
  * Si SÍ chocan (ej. ERP) $\to$ Contextos delimitados explícitos.
* **Prueba del SaaS / Core:**
  * ¿Se puede comprar hecho? $\to$ `Generic` (Auth, Mailer, Stripe).
  * ¿Es un CRUD necesario sin riesgo? $\to$ `Supporting`.
  * ¿Dónde está la ventaja y el riesgo? $\to$ `Core Domain`.
* **Redactar artefactos rectores:**
  * `specs/constitution.md`: Principios y leyes inviolables del proyecto.
  * `specs/architecture.md`: Bounded context, supuestos no definidos y stack técnico.

### Fase 2: El Flujo Crítico (*Risk-First*) (1 hora)
* No diseñar todos los módulos a la vez. Seleccionar la **Feature 001 de mayor riesgo o valor del Core Domain**.
* Crear `specs/001-[nombre-feature]/spec.md` con las invariantes y requerimientos de esa feature.
* Crear `specs/001-[nombre-feature]/plan.md` con el diseño técnico de implementación.
* Crear `specs/001-[nombre-feature]/tasks.md` con las micro-tareas secuenciales.

### Fase 3: The Walking Skeleton (Día 1)
* **Objetivo:** Validar que la arquitectura puede ejecutar un flujo real de extremo a extremo antes de programar lógica de negocio compleja.
* **Checklist del Walking Skeleton:**
  * Infraestructura mínima lista (ej: Docker Compose con PostgreSQL).
  * Aplicación base compilando limpiamente.
  * Persistencia real conectada (ORM / driver adapter validado contra la base de datos).
  * Configuración transversal necesaria activa (ej: validación de tenant `X-Merchant-Id`, auth o filtros globales).
  * Endpoint o flujo mínimo end-to-end vivo (ej: lectura/escritura básica que cruce todas las capas).
  * Prueba de comunicación real entre componentes.
* **Regla pragmática de alcance:**
  * Un backend, una API y una base de datos constituyen perfectamente un Walking Skeleton completo.
  * **No crear UI, workers, microservicios ni infraestructura adicional** si no son estrictamente necesarios para validar el flujo.
  * La UI solo debe incorporarse cuando el proyecto sea una aplicación donde la interacción visual sea requerida para validar el flujo end-to-end.

### Fase 4: Bucle Diario por *Vertical Slices* (Feature por Feature)
Por cada carpeta `specs/00X-[feature]/`:

#### 💬 Protocolo Interactivo de Inicio (Las 3 Preguntas Obligatorias):
Antes de escribir código o generar planes, el desarrollador y la IA deben responder:
1. **¿Qué invariantes críticas tiene esta feature?**
2. **¿Cuáles son sus entradas y salidas exactas?**
3. **¿Qué casos extremos (*edge cases*) debemos probar?**

Una vez respondidas:
1. **Dominio Puro (TDD):** Implementar entidades, invariantes o domain services con tests unitarios primero.
2. **Base de Datos:** Migración, índices, constraints y control de concurrencia (`FOR UPDATE` o `version`).
3. **Application:** Use Case / Handler que orquesta la transacción e idempotencia.
4. **Infrastructure / HTTP:** Controller HTTP, DTOs con validación (Zod/Class-Validator) y Swagger OpenAPI.
5. **Verificación:** Tests unitarios e integración pasando.

### Fase 5: Aprendizaje y Endurecimiento
* Probar casos extremos (ventas simultáneas, concurrencia, idempotencia duplicada).
* Evaluar si las hipótesis de la Fase 1 se mantienen o si un módulo debe simplificarse o separarse.
* Documentar en `outcome.md` o actualizar `specs/architecture.md`.
* Redactar documentación de arquitectura para la nube (ej: `docs/aws.md`).

---

## 📁 Estructura Física Estándar (Escalable por Defecto)

M-SDD organiza las especificaciones por **Bounded Context / Módulo**, separando la especificación viva de las capacidades detalladas y del historial de cambios para evitar que los archivos se vuelvan enormes:

```text
mi-proyecto/
├── specs/                          <-- ESPECIFICACIONES TÉCNICAS (Spec-Driven)
│   ├── constitution.md             <-- Leyes inmutables y principios rectores
│   ├── architecture.md             <-- Bounded Contexts, supuestos y stack global
│   │
│   ├── [contexto-o-modulo-1]/      <-- Bounded Context / Módulo (ej: wallet)
│   │   ├── spec.md                 <-- Índice y descripción general VIVA del módulo
│   │   ├── capabilities/           <-- ESPECIFICACIONES VIGENTES DETALLADAS
│   │   │   ├── transactions.md     <-- Reglas actuales de transacciones
│   │   │   ├── balance.md          <-- Reglas actuales de saldos y retenciones
│   │   │   └── blocking.md         <-- Reglas actuales de bloqueos
│   │   └── history/                <-- HISTORIAL DE CAMBIOS Y SLICES ARCHIVADOS
│   │       ├── 001-transactions/  <-- spec, plan, tasks, outcome originales del slice
│   │       └── 002-blocking/
│   │
│   └── [contexto-o-modulo-2]/      <-- Otro Bounded Context (ej: credit, inventory)
│       ├── spec.md                 <-- Índice general del módulo
│       ├── capabilities/
│       │   └── limits-policy.md    <-- Reglas vigentes de límites dinámicos
│       └── history/
│           └── 001-calculo-dinamico/
│
├── docs/                           <-- DOCUMENTACIÓN HUMANA / EXTERNA
│   ├── aws.md                      <-- Diseño de infraestructura Cloud
│   └── README.md                   <-- Explicación del flujo SDD para evaluadores
│
├── src/                            <-- CÓDIGO FUENTE (Modular Monolith)
│   ├── common/                     <-- Shared Kernel (Tenant, DB, Guards, Filters)
│   └── [contexto-principal]/       <-- Bounded Context (ej: wallet)
│       ├── domain/                 <-- PURO: Entidades, Invariantes, Políticas
│       ├── application/            <-- Casos de uso (Commands/Queries/Ports)
│       └── infrastructure/         <-- Persistencia, Controllers HTTP, Swagger
│
└── docker-compose.yml
```

> **Nota para Proyectos de 1 solo Contexto o Iniciales:** Si el proyecto está en sus primeros slices, las carpetas `001-`, `002-` pueden residir directamente bajo `specs/` (o dentro de `history/`), y `capabilities/` se adopta de forma natural a medida que el módulo agrega nuevas funcionalidades sin saturar un solo archivo.

---

## 📚 Referencias Técnicas Canónicas (Bajo Demanda en `references/`)

El agente **debe consultar** estos documentos de referencia según la tarea en curso para aplicar los patrones exactos probados en producción:

* **[Fronteras y Capas Clean/DDD](references/layer-boundaries.md):** Dónde ubicar Entidades, Value Objects, Domain Errors, Ports/Interfaces en Application y Adaptadores en Infrastructure.
* **[Concurrencia e Idempotencia](references/concurrency-and-idempotency.md):** Máquina de estados de idempotencia (`PROCESSING -> COMPLETED / INDETERMINATE`), Dual TTL, Enums obligatorios y cuándo usar `SELECT FOR UPDATE` vs `OCC`.
* **[Manejo de Dinero y Unidades](references/money-and-units.md):** Regla de centavos enteros, selección de `Int` vs `BigInt`, y homogeneidad estricta entre balances, parámetros y seeds.
* **[Domain Events e Integration Events](references/domain-and-integration-events.md):** Distinción formal, contratos enriquecidos con primitivos (`Event-Carried State Transfer`), metadatos (`eventId`), y cuándo usar EventBus en memoria vs Outbox Pattern.
* **[Estrategia de Verificación y Testing](references/verification-and-testing.md):** La pirámide de 3 niveles (Unit, E2E con `getHttpServer()`, Integración con PostgreSQL real) y plantilla del reporte de evidencia final.

---

## ⚡ Guía para el Agente AI (Antigravity) al aplicar M-SDD

Cuando el usuario invoque **M-SDD**:
1. **Frenar la sobre-ingeniería:** Si el problema tiene 3 a 5 endpoints, prohíbe crear múltiples Bounded Contexts.
2. **Organización en `specs/`:** Mantén `specs/constitution.md`, `specs/architecture.md` y carpetas `specs/00X-feature/`.
3. **Protocolo Interactivo:** En cada feature nueva, **pregunta obligatoriamente las 3 preguntas clave** antes de generar código:
   * *1. ¿Qué invariantes críticas tiene esta feature?*
   * *2. ¿Cuáles son sus entradas y salidas?*
   * *3. ¿Qué casos extremos debemos probar?*
4. **No escribir código de negocio sin spec aprobada:** Espera siempre la confirmación del usuario antes de saltar de fase (salvo spikes y experimentos técnicos controlados).
5. **Exigir Dominio Puro:** Asegura que las reglas matemáticas y de negocio no importen dependencias de framework.
6. **Validar Concurrencia con Estrategia Correcta:** Identifica el invariante y selecciona la estrategia apropiada (Pessimistic vs OCC vs Atomic) sin mezclarlas indiscriminadamente, y crea siempre un test de integración concurrente con DB real.
7. **Aggregates Pequeños y Consistencia:** Diseña Aggregates como límites de consistencia transaccional (no agrupaciones de tablas). Modela Aggregates pequeños y referencia a otros únicamente por ID.
8. **Autonomía y Evidencia E2E Final:** Trabaja con autonomía durante la implementación sin detenerte en cada paso técnico. Al finalizar, corre la suite E2E real (`request(app.getHttpServer())`) y presenta el reporte de evidencia de una sola vez antes de pedir el visto bueno del usuario.
9. **Prevalencia de la Spec Viva:** Al consultar reglas de negocio, básate siempre en la especificación viva (`spec.md` / `capabilities/`). Los documentos en `history/` o slices anteriores son registro histórico y jamás contradicen ni anulan la spec viva.
