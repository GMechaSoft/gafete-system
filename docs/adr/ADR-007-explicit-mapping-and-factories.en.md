# ADR-007: Explicit mappers and `create` / `reconstitute` factories

> English translation of [ADR-007-explicit-mapping-and-factories.es.md](ADR-007-explicit-mapping-and-factories.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-05 · **Related:** RNF-ARC-01, [overview §2](../architecture/overview.en.md), [reference-projects](../architecture/reference-projects.en.md) #3–5

## Context

- finance-app separates persistence entities from models; a stateless `IEntityMapper<TModel, TEntity>` per model converts both ways. The model has a *create* constructor (normalizes and validates) and a *rehydrate* one (no validation, mappers only). It uses AutoMapper for commands/DTOs, with defensive configuration.
- tareas-webapi has `crear()` / `reconstruir()`, but both validate, mapping is inline and repeated inside the repository, and the controller returns the domain entity as the HTTP response, with all its fields, including those that should never leave the server. This decision avoids that pattern.

## Decision

1. **Aggregates:** private constructor; `static create(...)` normalizes and validates (ADR-006); `static reconstitute(...)` assigns without validating and is only called by infrastructure mappers. Mutations (`suspend()`, `issueBadgeToken()`…) validate everything before changing state.
2. **Persistence:** `PersistenceMapper<TDomain, TRecord>` interface (`toDomain`, `toPersistence`) in the `@adapters/persistence-common` package ([ADR-009](ADR-009-backend-architecture.en.md)), dependency-free and shared by every kind of store, SQL or not; shared helpers, such as mapper round-trip tests, live there too. `TRecord` is the representation each store keeps: a TypeORM entity in `persistence-typeorm-base` or the serialized value in `token-store-redis`. One stateless mapper per aggregate and per store, inside the package of the adapter that uses it. Repositories and stores use it; they do not map inline.
3. **API:** explicit response DTOs and presenter functions in `apps/*/src/http` ([ADR-009](ADR-009-backend-architecture.en.md)). Neither aggregates nor ORM entities are serialized.
4. **Application:** handlers receive plain commands/queries and return application DTOs; command → domain mapping is explicit code in the handler or a factory.
   - **Domain → DTO:** an explicit application mapper per use case or view (e.g. `AdminUserDtoMapper.toDto(user)`) copies **only** what the query needs. An `AdminUserDto` carries id, name, email, role and status, but never the password hash, passkeys, internal flags or sessions.
   - The HTTP layer converts that DTO into its response DTO and never sees the aggregate ([ADR-009](ADR-009-backend-architecture.en.md) §5). No response is produced by serializing a domain object.

   ```text
   Domain aggregate ──AdminUserDtoMapper──▶ AdminUserDto (application) ──HTTP presenter──▶ AdminUserResponse (JSON)
   ```
5. **No auto-mapping library** (AutoMapper, `class-transformer` over domain entities).

## Consequences

- More hand-written mapping code, but trivial to read and test, and the compiler catches forgotten fields.
- Changing a domain rule does not break reading historical data (`reconstitute` does not validate). The flip side: corrupt DB data enters the domain silently; mitigated by DB constraints and mapper tests.
- The HTTP contract is decoupled from the model: renaming a domain field does not break the mobile app.
- Sensitive data is not exposed by accident: a new aggregate field appears in no response until someone deliberately adds it to a DTO.
