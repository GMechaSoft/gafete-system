# ADR-019: Configuración y arranque de procesos: paquete `runtime-common` y un esquema por adaptador

> Versión en inglés: [ADR-019-process-configuration-runtime-common.en.md](ADR-019-process-configuration-runtime-common.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-06 · **Relacionado:** RNF-SEG-03, RNF-RND-01, RNF-MNT-01, [ADR-004](ADR-004-two-tier-async-audit.es.md), [ADR-009](ADR-009-backend-architecture.es.md) (modifica sus §3, §4 y §8), [ADR-017](ADR-017-workspace-tooling-baseline.es.md) (modifica su §6)

## Contexto

- La validación de la configuración y el logging estaban en `@adapters/http-common` ([ADR-009](ADR-009-backend-architecture.es.md) §4). El worker de auditoría ([ADR-004](ADR-004-two-tier-async-audit.es.md)) no tiene HTTP, pero necesita lo mismo; si importara `http-common`, arrastraría Express y helmet.
- Cada adaptador con conexión (PostgreSQL, Valkey, RabbitMQ, S3) necesita sus propias variables, y hasta tres procesos comparten las mismas. Declararlas en cada app las duplicaría.
- `@nestjs/config` ([ADR-017](ADR-017-workspace-tooling-baseline.es.md) §6) entrega la configuración por claves de texto (`ConfigService.get('PORT')`), valida con una sola función y lee `.env` por su cuenta. Node lee `.env` de forma nativa (`--env-file-if-exists`, estable desde la 24.10).

## Decisión

### 1. Paquete `@adapters/runtime-common`

- **Contiene:**
  - `RuntimeConfig` (`NODE_ENV`, `LOG_LEVEL`);
  - la carga y validación de la configuración (`loadConfiguration`, `ConfigurationError`, `ConfigurationModule`);
  - las opciones base de pino, con la redacción de contraseñas, códigos y secretos;
  - `RuntimePlatformModule` y `bootstrapStandaloneApplication`, para procesos sin HTTP.
- **Depende de:** ningún paquete del workspace.
- **Pueden importarlo:** `http-common`, las raíces de composición de `apps/*` y los adaptadores con configuración de conexión.
- **`http-common` queda solo con lo propio de HTTP:**
  - `HttpAppConfig`, que extiende `RuntimeConfig` con `PORT` y CORS;
  - el filtro `problem+json`, los *pipes* y el logging HTTP (id de correlación, cabeceras redactadas);
  - `/health`, la emisión de OpenAPI y el arranque de las API.

  Depende de `@core/application` y de `runtime-common`.
- **`apps/*/src/consumers`** importa solo `@core/application`, igual que la capa HTTP.
- **Ninguna app importa a otra.**

### 2. Un esquema de configuración por proceso y por adaptador

- **Esquema de cada proceso:** una clase que extiende `RuntimeConfig` o `HttpAppConfig`.
- **Esquema de cada adaptador con conexión:** una clase en su propio paquete (`PostgresConfig`, `ValkeyConfig`, `RabbitMqConfig`, `AuditArchiveS3Config`).
- **Reglas de las propiedades:** cada propiedad es una variable de entorno, con al menos un decorador de class-validator y su tipo explícito; los metadatos de los decoradores convierten el texto a ese tipo.
- **Registro:** la raíz de composición pasa su esquema y los de los adaptadores que compone, por ejemplo `HttpPlatformModule.forRoot(PublicApiConfig, [PostgresConfig, ValkeyConfig])`.
- **Validación:** todos se validan juntos al instanciar la aplicación. El error enumera cada problema de cada esquema, con nombres de variable y reglas, nunca valores (RNF-SEG-03).
- **Inyección:**
  - cada instancia validada se inyecta por su clase (`constructor(config: ValkeyConfig)`), y la del proceso también por el token `PROCESS_CONFIG`;
  - cada instancia recibe solo las variables que declara su esquema, así que nunca transporta secretos ajenos.
- **Conexiones por URL:** `DATABASE_URL`, `VALKEY_URL`, `RABBITMQ_URL`. TLS se elige con el esquema de la URL (`rediss://`, `amqps://`) o con `sslmode`. Los caracteres reservados de usuario y contraseña se codifican.
- **Momento de la validación:** se valida al instanciar los *providers*, no al importar el módulo. Por eso `openapi:emit`, que usa el modo *preview* de Nest y no instancia nada, no necesita configuración ([ADR-017](ADR-017-workspace-tooling-baseline.es.md) §5).

### 3. `.env` solo en desarrollo, leído por Node

- Sin `@nestjs/config`. `pnpm start` ejecuta `node --env-file-if-exists=.env`; las variables ya definidas en el entorno tienen prioridad sobre el archivo.
- En producción, la configuración llega por las variables de entorno del despliegue.
- Las pruebas no leen `.env`: fijan lo que necesitan con `vi.stubEnv`.

### 4. Fábricas de conexión de los adaptadores

- **Qué exporta cada adaptador con conexión:** una fábrica que recibe su esquema validado y un nombre de conexión. Ese nombre identifica al proceso en el servidor (`application_name`, `CLIENT SETNAME`, `connection_name`).
  - `createPostgresDataSource`, `createValkeyClient` (`lazyConnect`) y `createAuditArchiveS3Client` crean el cliente sin conectar.
  - `connectRabbitMq` abre la conexión cuando se la llama.
- **Valkey:** reintenta cada comando una sola vez antes de fallar, para que emitir y verificar códigos respondan rápido o fallen (RNF-RND-01).
- **TypeORM nunca cambia el esquema:** `synchronize`, `migrationsRun` y `dropSchema` se fijan a `false` al final de las opciones. Las migraciones son clases revisadas y listadas explícitamente.
- **Uso en las apps:** las raíces de composición conectan los adaptadores al arrancar a partir del primer caso de uso que los necesite. Hasta entonces, ninguna app los importa.

### 5. Cambios en otros ADR

- [ADR-009](ADR-009-backend-architecture.es.md):
  - §4: nueva fila `@adapters/runtime-common`. `http-common` ya no valida configuración y depende también de `runtime-common`. `persistence-typeorm-postgres`, `token-store-redis`, `messaging-rabbitmq` y `audit-archive-s3` pueden usar `runtime-common`.
  - §3 y §8: `apps/*/src/consumers` ve solo la aplicación, y las apps no se importan entre sí. Las reglas de `dependency-cruiser` lo comprueban.
- [ADR-017](ADR-017-workspace-tooling-baseline.es.md) §6: la configuración se valida con `runtime-common`, no con `@nestjs/config`.

## Alternativas descartadas

- **Que el worker importe `http-common`:** arrastraría Express, helmet y el filtro HTTP a un proceso sin HTTP.
- **Mantener `@nestjs/config`:**
  - las claves son texto;
  - una sola función `validate` no da una instancia tipada por adaptador sin `registerAs` y sin validar dos veces;
  - repite lo que Node ya hace con `.env`.
- **Declarar las variables de conexión en cada app:** las mismas variables y reglas en tres procesos.
- **Una variable por campo (host, puerto, usuario…):** más variables por conexión, cuando la URL es el formato que aceptan los tres clientes.

## Consecuencias

- Hay un paquete más, y el worker no carga Express.
- Para añadir un adaptador a un proceso basta con pasar su esquema al módulo de plataforma y documentar sus variables en el `.env.example` de la app.
- Las contraseñas dentro de las URL deben ir codificadas.
- Las propiedades decoradas necesitan tipo explícito. La regla `no-inferrable-types` de ESLint ignora las propiedades por este motivo.
