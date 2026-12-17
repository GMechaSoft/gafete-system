# ADR-022: TypeORM persistence: unit of work, uniqueness and integration tests

> English translation of [ADR-022-typeorm-persistence-and-integration-tests.es.md](ADR-022-typeorm-persistence-and-integration-tests.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-06 · **Related:** RF-11, CA-63, RNF-MNT-01, [ADR-003](ADR-003-redis-tokens-postgresql-master-data.en.md), [ADR-007](ADR-007-explicit-mapping-and-factories.en.md), [ADR-009](ADR-009-backend-architecture.en.md), [ADR-017](ADR-017-workspace-tooling-baseline.en.md), [ADR-019](ADR-019-process-configuration-runtime-common.en.md), [ADR-021](ADR-021-collaborator-onboarding.en.md)

## Context

- The handler defines the transaction with the `UnitOfWork` port ([ADR-009](ADR-009-backend-architecture.en.md) §6). Repositories must join it without receiving it as an argument: domain ports know nothing about TypeORM.
- `persistence-typeorm-base` knows no driver. Engine-specific code goes in `persistence-typeorm-<engine>` ([ADR-009](ADR-009-backend-architecture.en.md) §4).
- The schema only changes through reviewed migrations ([ADR-003](ADR-003-redis-tokens-postgresql-master-data.en.md), [ADR-019](ADR-019-process-configuration-runtime-common.en.md) §4), but nothing checked that they matched the entities.
- There were no tests against a real database.

## Decision

### 1. Unit of work

- `TypeOrmUnitOfWork` opens the transaction with `DataSource.transaction` and keeps its `EntityManager` in an `AsyncLocalStorage`. Repositories read it from `unitOfWork.entityManager`.
- It commits when the work succeeds and rolls back when it fails. A nested `run` joins the outer transaction. Outside `run`, the data source's manager is used, without a transaction.
- The engine's default isolation level applies (`READ COMMITTED` on PostgreSQL).

### 2. Uniqueness and constraints

- Database `UNIQUE` constraints decide uniqueness, not queries run beforehand.
- Every constraint has an explicit name: `pk_<table>`, `uq_<table>_<column>`, `ck_<table>_<rule>`.
- Each engine supplies a `UniqueViolationReader` that extracts the name of the violated constraint. On PostgreSQL it is `readPostgresUniqueViolation` (SQLSTATE `23505`). The repository translates that name into a `ConflictError` with the domain's code and lets any other error through.
- Values compared case-insensitively are stored normalized ([ADR-021](ADR-021-collaborator-onboarding.en.md) §1), so a plain `UNIQUE` constraint is enough on any engine, without expression indexes.
- Instants are stored as `timestamp with time zone` (standard SQL), never without a zone.

### 3. Migrations and integration tests

- Each migration is generated from the entities with TypeORM's schema builder, reviewed and added to `POSTGRES_MIGRATIONS`. TypeORM orders them by the 13-digit timestamp that ends their `name`.
- `pnpm test:integration` runs the `*.integration.spec.ts` files against the PostgreSQL of `docker-compose.yml`. It reads the root `.env` and, for each test file, creates a throwaway database, applies the migrations to it and drops it at the end. `pnpm test` excludes them, so it needs no Docker.
- One test fails if, after the migrations run, the schema builder still finds differences with the entities. Another reverts every migration and applies them again.
- An engine package's tests exercise the base repositories and build the aggregates they store. That is why only its `*.spec.ts` files may import `@core/domain`, declared as a `devDependency`. The dependency-cruiser rule `layer-boundary:persistence-typeorm-postgres:tests` allows it, and production code still cannot import it.
- Each package's test fakes and helpers live in `src/testing/`, outside the build.

## Rejected alternatives

- **Passing the `EntityManager` to each repository method:** it would bring TypeORM into the domain ports.
- **Testcontainers:** it adds a large dependency chain, with an optional native module, for what `docker-compose.yml` already provides.
- **`synchronize` in tests:** the migrations would go untested.
- **SQLite or `pg-mem` in tests:** they do not reproduce PostgreSQL's types or constraints.

## Consequences

- Integration tests need Docker and the root `.env`. Until there is continuous integration ([ADR-017](ADR-017-workspace-tooling-baseline.en.md) §8), they run locally before a commit that touches persistence.
- An entity change without its migration makes `pnpm test:integration` fail.
- Each test file has its own database, so files can run in parallel.
