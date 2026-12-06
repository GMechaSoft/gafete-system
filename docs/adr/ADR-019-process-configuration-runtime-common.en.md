# ADR-019: Process configuration and startup: the `runtime-common` package and one schema per adapter

> English translation of [ADR-019-process-configuration-runtime-common.es.md](ADR-019-process-configuration-runtime-common.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-06 · **Related:** RNF-SEG-03, RNF-RND-01, RNF-MNT-01, [ADR-004](ADR-004-two-tier-async-audit.en.md), [ADR-009](ADR-009-backend-architecture.en.md) (amends its §3, §4 and §8), [ADR-017](ADR-017-workspace-tooling-baseline.en.md) (amends its §6)

## Context

- Configuration validation and logging lived in `@adapters/http-common` ([ADR-009](ADR-009-backend-architecture.en.md) §4). The audit worker ([ADR-004](ADR-004-two-tier-async-audit.en.md)) has no HTTP but needs the same; importing `http-common` would drag Express and helmet into it.
- Each adapter with a connection (PostgreSQL, Valkey, RabbitMQ, S3) needs its own variables, and up to three processes share the same ones. Declaring them in each app would duplicate them.
- `@nestjs/config` ([ADR-017](ADR-017-workspace-tooling-baseline.en.md) §6) hands out configuration by string keys (`ConfigService.get('PORT')`), validates with a single function and reads `.env` on its own. Node reads `.env` natively (`--env-file-if-exists`, stable since 24.10).

## Decision

### 1. The `@adapters/runtime-common` package

- **Contents:**
  - `RuntimeConfig` (`NODE_ENV`, `LOG_LEVEL`);
  - configuration loading and validation (`loadConfiguration`, `ConfigurationError`, `ConfigurationModule`);
  - base pino options, with redaction of passwords, codes and secrets;
  - `RuntimePlatformModule` and `bootstrapStandaloneApplication`, for processes without HTTP.
- **Depends on:** no workspace package.
- **May be imported by:** `http-common`, the composition roots of `apps/*` and the adapters with connection settings.
- **`http-common` keeps only what is HTTP-specific:**
  - `HttpAppConfig`, which extends `RuntimeConfig` with `PORT` and CORS;
  - the `problem+json` filter, pipes and HTTP logging (correlation id, redacted headers);
  - `/health`, OpenAPI emission and the APIs' bootstrap.

  It depends on `@core/application` and `runtime-common`.
- **`apps/*/src/consumers`** imports `@core/application` only, like the HTTP layer.
- **No app imports another.**

### 2. One configuration schema per process and per adapter

- **Each process's schema:** a class extending `RuntimeConfig` or `HttpAppConfig`.
- **Each connected adapter's schema:** a class in its own package (`PostgresConfig`, `ValkeyConfig`, `RabbitMqConfig`, `AuditArchiveS3Config`).
- **Property rules:** each property is an environment variable, with at least one class-validator decorator and an explicit type; decorator metadata converts the text to that type.
- **Registration:** the composition root passes its schema and those of the adapters it composes, for example `HttpPlatformModule.forRoot(PublicApiConfig, [PostgresConfig, ValkeyConfig])`.
- **Validation:** all of them are validated together when the application is instantiated. The error lists every problem of every schema, with variable names and rules, never values (RNF-SEG-03).
- **Injection:**
  - each validated instance is injected by its class (`constructor(config: ValkeyConfig)`), and the process's own also by the `PROCESS_CONFIG` token;
  - each instance receives only the variables its schema declares, so it never carries unrelated secrets.
- **Connections by URL:** `DATABASE_URL`, `VALKEY_URL`, `RABBITMQ_URL`. TLS is chosen with the URL scheme (`rediss://`, `amqps://`) or with `sslmode`. Reserved characters in user and password are percent-encoded.
- **When validation runs:** when providers are instantiated, not when the module is imported. That is why `openapi:emit`, which uses Nest's preview mode and instantiates nothing, needs no configuration ([ADR-017](ADR-017-workspace-tooling-baseline.en.md) §5).

### 3. `.env` only in development, read by Node

- No `@nestjs/config`. `pnpm start` runs `node --env-file-if-exists=.env`; variables already set in the environment take precedence over the file.
- In production, configuration comes from the deployment's environment variables.
- Tests do not read `.env`: they set what they need with `vi.stubEnv`.

### 4. Adapter connection factories

- **What each connected adapter exports:** a factory that takes its validated schema and a connection name. That name identifies the process on the server (`application_name`, `CLIENT SETNAME`, `connection_name`).
  - `createPostgresDataSource`, `createValkeyClient` (`lazyConnect`) and `createAuditArchiveS3Client` create the client without connecting.
  - `connectRabbitMq` opens the connection when called.
- **Valkey:** each command is retried once before failing, so issuing and verifying codes answer quickly or fail (RNF-RND-01).
- **TypeORM never changes the schema:** `synchronize`, `migrationsRun` and `dropSchema` are set to `false` at the end of the options. Migrations are reviewed classes, listed explicitly.
- **Use in the apps:** the composition roots connect the adapters at startup from the first use case that needs them. Until then, no app imports them.

### 5. Changes to other ADRs

- [ADR-009](ADR-009-backend-architecture.en.md):
  - §4: new `@adapters/runtime-common` row. `http-common` no longer validates configuration and also depends on `runtime-common`. `persistence-typeorm-postgres`, `token-store-redis`, `messaging-rabbitmq` and `audit-archive-s3` may use `runtime-common`.
  - §3 and §8: `apps/*/src/consumers` sees the application only, and apps do not import each other. The `dependency-cruiser` rules check this.
- [ADR-017](ADR-017-workspace-tooling-baseline.en.md) §6: configuration is validated with `runtime-common`, not `@nestjs/config`.

## Rejected alternatives

- **Letting the worker import `http-common`:** it would drag Express, helmet and the HTTP filter into a process without HTTP.
- **Keeping `@nestjs/config`:**
  - keys are strings;
  - a single `validate` function gives no typed instance per adapter without `registerAs` and validating twice;
  - it repeats what Node already does with `.env`.
- **Declaring the connection variables in each app:** the same variables and rules in three processes.
- **One variable per field (host, port, user…):** more variables per connection, when the URL is the format all three clients accept.

## Consequences

- There is one more package, and the worker does not load Express.
- Adding an adapter to a process means passing its schema to the platform module and documenting its variables in the app's `.env.example`.
- Passwords inside URLs must be percent-encoded.
- Decorated properties need an explicit type. ESLint's `no-inferrable-types` rule ignores properties for this reason.
