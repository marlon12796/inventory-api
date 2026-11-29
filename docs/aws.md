# Diseño AWS (sin desplegar)

## Arquitectura propuesta

```mermaid
flowchart TD
    C[Cliente HTTPS] --> G[API Gateway HTTP API]
    G --> L[AWS Lambda<br/>NestJS]
    L --> P[RDS Proxy]
    P --> R[(RDS PostgreSQL)]
    S[Secrets Manager<br/>credenciales rotables] -. IAM Role .-> L
    PS[Parameter Store<br/>configuración no sensible] -.-> L
    L -. logs y métricas .-> CW[CloudWatch]
```

### 1. ¿Lambda o EC2?

Entre Lambda y EC2 elegiría **Lambda** porque la API es pequeña, no tiene workers persistentes ni WebSockets, y no justifica mantener servidores, un ALB o un Auto Scaling Group. La arquitectura sería:

```text
API Gateway → Lambda NestJS → RDS Proxy → PostgreSQL
```

Prisma se inicializaría fuera del handler para reutilizar conexiones, y RDS Proxy limitaría la presión sobre PostgreSQL. La concurrencia seguiría protegida por las transacciones y `SELECT FOR UPDATE`.

Usaría **EC2** solo con procesos permanentes, tráfico alto y estable, WebSockets o necesidades específicas del sistema operativo. Si pudiera elegir una tercera opción, consideraría **ECS Fargate** antes que EC2.

### 2. PostgreSQL, conexiones y secretos

- Para esta prueba usaría **RDS Single-AZ** en subredes privadas. En producción elegiría **Multi-AZ** solo si se requiere alta disponibilidad.
- Lambda accedería mediante **RDS Proxy**, que controla el límite de conexiones durante los picos de invocaciones.
- Guardaría `DATABASE_URL` en **Secrets Manager**, leído mediante el execution role de Lambda. Usaría **Parameter Store** para configuración no sensible como entorno, región y flags.
- Las migraciones Prisma se ejecutarían como paso explícito del release, nunca desde cada invocación Lambda.

### 3. Cuándo separar el cálculo de reposición

No lo separaría en esta etapa: la política es pura, pequeña y comparte el mismo modelo de stock. Lo evaluaría si el cálculo adquiere un ciclo de vida o una escala distinta, por ejemplo:

- ejecuciones masivas para miles de almacenes;
- procesamiento periódico o por lotes que no debe bloquear la API;
- despliegues independientes de la política;
- equipos distintos o integraciones de forecasting/ML;
- necesidad de aislar fallos o escalar CPU de forma independiente.

En ese caso, `POST /movimientos` publicaría un evento `StockChanged` en **Amazon EventBridge** o directamente en **SQS**. Un worker de reposición consumiría la cola, calcularía las sugerencias y guardaría el resultado. Para consultas inmediatas mantendría un endpoint síncrono HTTP; para procesos masivos preferiría el flujo asíncrono con SQS, reintentos, DLQ e idempotencia.

