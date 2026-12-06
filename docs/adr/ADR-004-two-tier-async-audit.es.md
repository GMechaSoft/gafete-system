# ADR-004: Auditoría desacoplada por RabbitMQ en dos niveles (base de datos liviana + archivo inmutable en S3)

> Versión en inglés: [ADR-004-two-tier-async-audit.en.md](ADR-004-two-tier-async-audit.en.md)

**Estado:** Aceptado (como laboratorio/arquitectura de proyecto personal) · **Fecha:** 2026-12-06 · **Relacionado:** HU-001 (RF-09), RNF-RND-01, RNF-ESC-01, RNF-MNT-01, RNF-PRI-01, [ADR-003](ADR-003-redis-tokens-postgresql-master-data.es.md), [ADR-009](ADR-009-backend-architecture.es.md), [ADR-017](ADR-017-workspace-tooling-baseline.es.md)

## Contexto

- La auditoría no forma parte del camino crítico de validación, y las rotaciones del QR crecerían mucho si se auditaran.
- Quien pueda escribir en la base transaccional podría alterar o borrar registros de auditoría que solo vivan allí.
- La interfaz administrativa necesitará consultar el historial de auditoría (fuera del alcance de HU-001), y eso requiere un almacén consultable.
- MinIO Community, el servidor S3 autoalojado más conocido, dejó de mantenerse en 2026: el código no debe depender de un servidor S3 concreto.

## Decisión

Publicar los eventos auditables de forma asíncrona en **RabbitMQ**. Un proceso dedicado los registra en dos niveles, correlacionados por el mismo identificador de evento (`event_id`):

| Nivel | Para qué | Dónde | Puertos (`@core/application`) | Adaptador |
| --- | --- | --- | --- | --- |
| **Liviano** | Consultas rápidas y, más adelante, los formularios de consulta de la interfaz administrativa | Base de datos relacional (PostgreSQL, [ADR-003](ADR-003-redis-tokens-postgresql-master-data.es.md)) | `AuditLogWriter` (escritura) y `AuditLogReader` (lectura) | `@adapters/persistence-typeorm-base`, sin depender del motor |
| **Detallado e inmutable** | Prueba de lo ocurrido frente a alteraciones de la base transaccional, con metadatos y ubicación opcional | Almacenamiento de objetos compatible con S3, con **Object Lock** | `AuditArchive` | `@adapters/audit-archive-s3` (`@aws-sdk/client-s3`) |

**Nivel liviano:**

- Una tabla de resumen (tipo, `event_id`, actor, sujeto, resultado, fecha) con `event_id` único. El adaptador usa tipos de columna portables; el particionado y la retención propios de PostgreSQL (RNF-ESC-01) van en las migraciones de `persistence-typeorm-postgres`, sin cambiar los puertos.
- La lectura se hace solo con `AuditLogReader`, con consultas paginadas y filtros. La consulta del historial en la interfaz administrativa queda fuera de HU-001; el puerto queda reservado para entonces.

**Nivel detallado e inmutable:**

- Un objeto JSON por evento, con clave derivada de la fecha y del `event_id` (p. ej. `audit/<aaaa>/<mm>/<dd>/<event_id>.json`).
- El bucket se crea con versionado y Object Lock, y cada objeto se escribe con retención en modo **compliance**, con un plazo configurable por despliegue. Mientras dure el plazo nadie puede borrarlo ni sobrescribirlo, ni siquiera la cuenta administradora del almacén.
- Las credenciales del *worker* solo permiten escribir y leer objetos; nunca borrarlos ni cambiar la configuración del bucket.
- El código usa solo la API S3 estándar, así que cada empresa puede usar AWS S3 o cualquier almacén compatible que soporte Object Lock. El servidor S3 del entorno de desarrollo local se elige al implementar el adaptador.

**Procesamiento y publicación:**

- RabbitMQ se usa solo para auditoría. Los consumidores corren en un proceso dedicado (`apps/worker-audit`, [ADR-009](ADR-009-backend-architecture.es.md)), nunca en las API.
- Se publica **después del commit**, con *publisher confirms* y un reintento acotado en memoria, en segundo plano. Un fallo de RabbitMQ nunca bloquea, retrasa ni falla la operación de negocio.
- Los eventos descartados tras agotar los reintentos se registran en una métrica y en un log estructurado con su `event_id`, sin datos sensibles.
- Por ahora no hay *transactional outbox*. Es la evolución prevista si la pérdida medida deja de ser aceptable.
- El *worker* escribe los dos niveles por separado y de forma idempotente por `event_id`: en la base, la restricción única descarta los duplicados; en el archivo, una escritura condicional (`If-None-Match: *`) impide crear una segunda versión del mismo objeto. Solo confirma el mensaje (`ack`) cuando los dos niveles quedaron registrados; si se agotan los reintentos, el mensaje pasa a una cola de mensajes fallidos (*dead-letter*) para reprocesarlo, sin perderlo.

**Eventos originados en la app móvil** (autenticaciones locales y bloqueos del gafete, RF-09):

- Ocurren solo en el teléfono, así que la API pública expone un endpoint de ingesta por lotes (p. ej. `POST /device-audit-events`), autenticado con la credencial del dispositivo. Es una capa fuera del núcleo: un *handler* de aplicación propio (funcionalidad `audit/`) valida el lote y lo publica con el mismo `AuditPublisher`; no pasa por el dominio ni cambia estado. El *worker* los registra en los dos niveles como cualquier otro evento.
- **Tipos cerrados:** solo se aceptan los de una lista (p. ej. `LOCAL_AUTH_SUCCEEDED`, `LOCAL_AUTH_FAILED`, `BADGE_LOCKED` con motivo `FOREGROUND` o `WINDOW_EXPIRED`). Un tipo desconocido o un campo no previsto se rechaza con `400`.
- **El dispositivo declara, el servidor afirma:** el colaborador y la sesión salen de la credencial, nunca del cuerpo. El servidor añade la fecha de recepción y el origen `device`; la fecha que declara el teléfono se guarda aparte, como dato no confiable.
- **Idempotencia:** la app genera el `event_id` (UUIDv7) al producirse el evento; reenviar un lote no duplica registros, porque el *worker* descarta los `event_id` ya registrados.
- **Sin bloquear a la persona:** la app guarda los eventos en una cola local acotada y sin datos sensibles, y los envía en segundo plano al recuperar conexión. Ni la autenticación local ni el gafete esperan al envío. Si la cola se llena, descarta los más antiguos y cuenta los descartes.
- **Entrega confirmada:** aquí publicar *es* la operación, así que el endpoint responde `202` cuando el broker confirma. Si RabbitMQ no confirma, responde `503` y la app reintenta más tarde; ningún evento se pierde en el servidor.
- Límite de peticiones y tamaño máximo de lote por sesión (`429`, [ADR-008](ADR-008-error-taxonomy-and-http-mapping.es.md)).
- El modo Cliente no usa este endpoint: la verificación ya se audita en el servidor.

## Alternativas descartadas

- **ClickHouse o Loki para el nivel detallado:** son buenos para analítica y logs, pero no garantizan que un registro no se pueda borrar, y añadirían otro componente que operar.
- **Depender de MinIO (servidor o SDK propio):** su edición Community ya no se mantiene. La API S3 estándar deja libre la elección del servidor.
- **Solo una cadena de hashes en la base de datos:** permite detectar una alteración, pero no impedirla. Puede añadirse más adelante como complemento.

## Consecuencias

- No se bloquea la validación del cliente y se evita registrar el ruido de las rotaciones.
- La auditoría detallada no puede alterarse ni borrarse desde la base transaccional, ni siquiera desde el almacén de objetos, mientras dure la retención.
- Las consultas de la interfaz administrativa dependen de un puerto, no del motor de base de datos.
- Hay dos almacenes de auditoría que operar. En modo *compliance* la retención de cada objeto escrito no se puede acortar, así que el plazo debe elegirse con cuidado, y en desarrollo se usan plazos cortos.
- La ubicación opcional es un dato personal y queda guardada de forma inmutable durante todo el plazo: cada empresa debe fijar un plazo compatible con su política de privacidad (RNF-PRI-01).
