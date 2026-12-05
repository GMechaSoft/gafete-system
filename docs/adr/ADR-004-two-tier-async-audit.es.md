# ADR-004: Auditoría desacoplada por RabbitMQ en dos niveles (PostgreSQL liviano + almacén especializado detallado)

> Versión en inglés: [ADR-004-two-tier-async-audit.en.md](ADR-004-two-tier-async-audit.en.md)

**Estado:** Aceptado (como laboratorio/arquitectura de proyecto personal) · **Fecha:** 2026-12-04 · **Relacionado:** HU-001 (RF-09), RNF-RND-01, RNF-ESC-01, RNF-MNT-01

## Contexto

La auditoría no forma parte del camino crítico de validación, las rotaciones del QR crecerían mucho si se auditaran, y la base de datos transaccional podría estar expuesta a alteraciones o requerir distintos niveles de detalle y analítica.

## Decisión

Publicar los eventos auditables de forma asíncrona en **RabbitMQ** para escribir:

1. un registro **liviano** en **PostgreSQL** para consultas rápidas, y
2. un registro **detallado** (con metadatos y ubicación opcional) en sistemas especializados como **ClickHouse**, **Loki** o almacenamiento de objetos tipo **S3**,

correlacionados mediante un identificador de evento (`event_id`).

**Procesamiento y publicación:**

- RabbitMQ se usa solo para auditoría. Los consumidores corren en un proceso dedicado (`apps/worker-audit`, [ADR-009](ADR-009-backend-architecture.es.md)), nunca en las API.
- Se publica **después del commit**, con *publisher confirms* y un reintento acotado en memoria, en segundo plano. Un fallo de RabbitMQ nunca bloquea, retrasa ni falla la operación de negocio.
- Los eventos descartados tras agotar los reintentos se registran en una métrica y en un log estructurado con su `event_id`, sin datos sensibles.
- Por ahora no hay *transactional outbox*. Es la evolución prevista si la pérdida medida deja de ser aceptable.

**Eventos originados en la app móvil** (autenticaciones locales y bloqueos del gafete, RF-09):

- Ocurren solo en el teléfono, así que la API pública expone un endpoint de ingesta por lotes (p. ej. `POST /device-audit-events`), autenticado con la credencial del dispositivo. Es una capa fuera del núcleo: un *handler* de aplicación propio (funcionalidad `audit/`) valida el lote y lo publica con el mismo `AuditPublisher`; no pasa por el dominio ni cambia estado. El *worker* los registra en los dos niveles como cualquier otro evento.
- **Tipos cerrados:** solo se aceptan los de una lista (p. ej. `LOCAL_AUTH_SUCCEEDED`, `LOCAL_AUTH_FAILED`, `BADGE_LOCKED` con motivo `FOREGROUND` o `WINDOW_EXPIRED`). Un tipo desconocido o un campo no previsto se rechaza con `400`.
- **El dispositivo declara, el servidor afirma:** el colaborador y la sesión salen de la credencial, nunca del cuerpo. El servidor añade la fecha de recepción y el origen `device`; la fecha que declara el teléfono se guarda aparte, como dato no confiable.
- **Idempotencia:** la app genera el `event_id` (UUIDv7) al producirse el evento; reenviar un lote no duplica registros, porque el *worker* descarta los `event_id` ya registrados.
- **Sin bloquear a la persona:** la app guarda los eventos en una cola local acotada y sin datos sensibles, y los envía en segundo plano al recuperar conexión. Ni la autenticación local ni el gafete esperan al envío. Si la cola se llena, descarta los más antiguos y cuenta los descartes.
- **Entrega confirmada:** aquí publicar *es* la operación, así que el endpoint responde `202` cuando el broker confirma. Si RabbitMQ no confirma, responde `503` y la app reintenta más tarde; ningún evento se pierde en el servidor.
- Límite de peticiones y tamaño máximo de lote por sesión (`429`, [ADR-008](ADR-008-error-taxonomy-and-http-mapping.es.md)).
- El modo Cliente no usa este endpoint: la verificación ya se audita en el servidor.

## Consecuencias

No se bloquea la validación del cliente, se evita registrar ruido de rotaciones, se gana resiliencia/trazabilidad ante posibles manipulaciones en la BD principal y se habilita la experimentación práctica con distintas tecnologías de observabilidad/analítica.
