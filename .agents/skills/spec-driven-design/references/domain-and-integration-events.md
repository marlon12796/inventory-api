# 📡 Domain Events e Integration Events en M-SDD

Este documento establece la distinción formal, el diseño de contratos y las buenas prácticas para eventos dentro de un Bounded Context y entre contextos o sistemas externos.

---

## 1. La Gran Distinción

| Criterio                  | Domain Event                                                         | Integration Event                                                                    |
| :------------------------ | :------------------------------------------------------------------- | :----------------------------------------------------------------------------------- |
| **Propósito**             | Notificar un hecho que ocurrió **dentro** del mismo Bounded Context. | Comunicar un hecho hacia **otros** Bounded Contexts o sistemas externos.             |
| **Alcance**               | Privado e interno al módulo/contexto.                                | Público y expuesto a terceros / otros módulos.                                       |
| **Contenido del Payload** | Puede incluir tipos de dominio, Agregados o Value Objects.           | **Solo primitivos planos** (`string`, `number`, `boolean`). Jamás clases de dominio. |
| **Transporte**            | En memoria RAM (EventBus interno, ej: `EventEmitter2`).              | Broker de mensajería (RabbitMQ, Kafka, SQS) o Outbox Pattern.                        |
| **Versionado**            | Rara vez necesario (ambos lados cambian en el mismo commit).         | **Crítico:** Requiere versionado semántico (`v1`, `v2`) para no romper consumidores. |

---

## 2. Domain Events (Uso Interno)

Representa un hecho atómico de negocio dentro del agregado o contexto.

### Estructura Canónica:

```typescript
// src/[context]/domain/events/wallet-debited.domain-event.ts
export class WalletDebitedDomainEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly walletId: string,
    public readonly amountCents: number,
    public readonly balanceAfterCents: number,
  ) {
    this.occurredAt = new Date();
  }
}
```

- **Regla:** Lo escuchan handlers dentro del mismo Bounded Context (ej: actualizar una proyección local de lectura o registrar auditoría interna).

---

## 3. Integration Events (Uso Entre Contextos / Sistemas)

Representa un contrato público y estable. Debe diseñarse bajo el patrón **Event-Carried State Transfer (Payload Enriquecido pero Acotado)** para evitar que el consumidor haga _back-queries_ al emisor.

### Estructura Canónica:

```typescript
// src/[context]/contracts/wallet-debit-completed.integration-event.ts
export class WalletDebitCompletedIntegrationEvent {
  // 1. Metadatos obligatorios para trazabilidad e idempotencia
  public readonly eventId: string; // UUID único del evento (para deduplicación en receptor)
  public readonly eventType: string; // "payflow.wallet.debit-completed"
  public readonly eventVersion: string; // "1.0"
  public readonly occurredAt: string; // ISO 8601 UTC string

  // 2. Datos del hecho (Primitivos planos, estado inmutable en ese instante)
  public readonly tenantId: string;
  public readonly walletId: string;
  public readonly clientId: string;
  public readonly amountCents: number;
  public readonly balanceAfterCents: number;
  public readonly currency: string;

  constructor(params: {
    tenantId: string;
    walletId: string;
    clientId: string;
    amountCents: number;
    balanceAfterCents: number;
    currency?: string;
  }) {
    this.eventId = crypto.randomUUID();
    this.eventType = 'payflow.wallet.debit-completed';
    this.eventVersion = '1.0';
    this.occurredAt = new Date().toISOString();

    this.tenantId = params.tenantId;
    this.walletId = params.walletId;
    this.clientId = params.clientId;
    this.amountCents = params.amountCents;
    this.balanceAfterCents = params.balanceAfterCents;
    this.currency = params.currency ?? 'USD';
  }
}
```

---

## 4. Buenas Prácticas de Diseño de Payload (Event-Carried State Transfer)

1. **Incluir siempre `eventId` único:** Permite que el consumidor sea **idempotente** (evita procesar dos veces el mismo cobro o notificación si el evento se reentrega).
2. **Pasar estado suficiente, no la base de datos entera:** Incluye los campos necesarios para que el consumidor trabaje (ej: `amountCents`, `balanceAfterCents`), pero no envíes datos innecesarios de otras entidades.
3. **Cero Agregados:** Prohibido serializar o pasar instancias de clases de entidad (`Wallet`, `Client`). Rompe el desacoplamiento.
4. **Fechas en formato ISO UTC string:** Usar cadenas `"2026-11-28T12:00:00.000Z"` para garantizar interoperabilidad entre diferentes lenguajes (Node, Go, Python, Java).

---

## 5. Cuándo usar EventBus en Memoria vs Outbox Pattern en Monolitos

- **EventBus en Memoria (`EventEmitter2` con `{ async: true }`):**
  - Úsalo cuando la pérdida del evento ante un reinicio/crash del proceso sea **tolerable** (métricas de analytics, refresco de cachés no críticas, logs).
- **Transactional Outbox Pattern (Tabla en BD):**
  - Úsalo cuando la entrega del evento sea **crítica para el negocio** (notificaciones de cobro, facturación electrónica, envío de productos).
  - El evento se guarda en la tabla `outbox_events` **dentro de la misma transacción ACID de base de datos** en la que se modifica el saldo, garantizando que jamás se pierda.
