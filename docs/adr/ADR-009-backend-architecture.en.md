# ADR-009: Backend architecture: pnpm monorepo, per-layer packages and two APIs in separate processes

> English translation of [ADR-009-backend-architecture.es.md](ADR-009-backend-architecture.es.md). The Spanish version is the source of truth.

**Status:** Accepted; §3, §4 and §8 amended by [ADR-019](ADR-019-process-configuration-runtime-common.en.md) · **Date:** 2026-12-04 · **Related:** RNF-ARC-01, RNF-ARC-02, RNF-ARC-05, RNF-MNT-01, RNF-SEG-04, RF-11, RF-12, ADR-003, ADR-004, ADR-006, ADR-007, ADR-008, ADR-010, ADR-011, ADR-017

## Context

- In TypeScript, inside one package, any file can import any other file and any installed dependency. Layer boundaries that are only documented, or only watched by a linter, are easily broken. finance-app (.NET) separates layers into projects with explicit references; in Node, the equivalent is one package with its own `package.json` per layer.
- The mobile app (collaborators and clients) needs endpoints reachable from the internet, while the Human Resources and Administrator web should normally be reachable only inside the company network. With a single API, the admin routes would be exposed and protected only by authentication.
- The repository also holds the mobile app ([ADR-001](ADR-001-mobile-app.en.md)) and the admin web app ([ADR-011](ADR-011-angular-admin-web.en.md)), which must stay in sync with the backend contracts.

## Decision

### 1. Monorepo

One git repository and one **pnpm** workspace (`pnpm-workspace.yaml`) orchestrated with **Turborepo** (`turbo.json`). Backend packages use `tsconfig` **project references**. Because pnpm does not hoist dependencies, a package cannot import anything it does not declare in its `package.json`.

### 2. Two APIs in separate processes

| API | Consumers | Operations | Exposure |
| --- | --- | --- | --- |
| **Public** (`apps/public-api`) | Mobile app (collaborator and client) and verification web app ([ADR-016](ADR-016-web-verification-and-manual-code.en.md)) | Device sign-in, initial password change, QR issue and refresh, QR verification, device audit event ingestion ([ADR-004](ADR-004-two-tier-async-audit.en.md)) | Internet |
| **Admin** (`apps/admin-api`) | Angular web app | Management of collaborators, admin accounts and roles, password regeneration, passkey reset, first-Administrator wizard, recovery | Internal network only |

- Both dispatch the same commands and queries and share domain, application and infrastructure (the same PostgreSQL, Redis and RabbitMQ). No rule is duplicated per API; an admin action, such as revoking a session, is reflected immediately in the public one.
- **Independent authentication:** the public API accepts only collaborator device credentials (and none for client verification); the admin API accepts only admin sessions with a second factor ([ADR-013](ADR-013-passkey-second-factor-for-admin-web.en.md)). A token from one is not valid in the other (different issuer or audience). The internal network is an additional defense, not a substitute for authentication.
- Port, CORS, rate limits and OpenAPI contract are configured separately in each process.

### 3. Executables (`apps/`)

Each executable is its own **composition root**. Its `src/composition/` folder (root module, port-to-adapter binding, configuration and `main.ts`) is the only place that knows concrete adapters.

| App | Contents |
| --- | --- |
| `apps/public-api` | `src/http/<feature>/`: controllers and transport DTOs of the public API |
| `apps/admin-api` | `src/http/<feature>/`: controllers and transport DTOs of the admin API |
| `apps/worker-audit` | `src/consumers/`: RabbitMQ consumers ([ADR-004](ADR-004-two-tier-async-audit.en.md)) |
| `apps/mobile` | Expo app; imports only `@gafete/contracts` |
| `apps/admin-web` | Angular app; imports only `@gafete/contracts` |
| `apps/verify-web` | Public React + Vite SPA for browser verification, embeddable via iframe ([ADR-016](ADR-016-web-verification-and-manual-code.en.md)); imports only `@gafete/contracts` |

Because controllers live in the app that exposes them, admin routes are not even compiled into the public process.

### 4. Packages (`packages/`)

Inside each layer package, code is organized by feature (`collaborator/`, `device-session/`, `badge/`, `admin-identity/`, `audit/`…).

| Package | Contents | Depends on |
| --- | --- | --- |
| `@core/domain` | Aggregates, value objects, events and domain ports (repositories, `BadgeTokenStore`, `Clock`…). `src/sdk/` holds the code that knows nothing about the business and can be carried to another project: `ValidationSet`, `DomainError`, `DomainValidationError` and base types. | **Nothing** |
| `@core/application` | Commands, queries and handlers (`@nestjs/cqrs`; the handler **is** the use case). Also application DTOs, read ports with their models, cross-cutting ports (`UnitOfWork`, `AuditPublisher`, `AuditLogWriter`, `AuditLogReader`, `AuditArchive`…) and, in `src/sdk/`, application errors. | `@core/domain`, `@nestjs/cqrs` |
| `@adapters/http-common` | Global `problem+json` filter, guards, pipes and configuration validation, shared by both APIs. | `@core/application` |
| `@adapters/persistence-common` | `PersistenceMapper` contract and mapping helpers shared by every store ([ADR-007](ADR-007-explicit-mapping-and-factories.en.md)). | Nothing |
| `@adapters/persistence-typeorm-base` | TypeORM entities, domain ↔ ORM mappers, generic repositories, and the implementations of `UnitOfWork` and of the lightweight audit log (`AuditLogWriter`, `AuditLogReader`, [ADR-004](ADR-004-two-tier-async-audit.en.md)). Uses portable column types and no driver. | `@core/domain`, `@core/application`, `persistence-common`, `typeorm` |
| `@adapters/persistence-typeorm-postgres` | `data-source`, `pg` driver, migrations and PostgreSQL-specific specializations. | `persistence-typeorm-base` |
| `@adapters/token-store-redis` | `BadgeTokenStore` ([ADR-010](ADR-010-identifiers-and-qr-tokens.en.md)) and issuance rate limiting, over the Redis protocol (Valkey server, [ADR-017](ADR-017-workspace-tooling-baseline.en.md)). | `@core/domain`, `@core/application`, `persistence-common` |
| `@adapters/messaging-rabbitmq` | Publisher and consumer (`amqplib`). | `@core/application` |
| `@adapters/audit-archive-s3` | `AuditArchive`: immutable audit archive in S3-compatible storage with Object Lock (`@aws-sdk/client-s3`, [ADR-004](ADR-004-two-tier-async-audit.en.md)). | `@core/application` |
| `@adapters/security` | Password hashing, CSPRNG and WebAuthn. | `@core/domain`, `@core/application` |
| `@gafete/contracts` | Types generated from the public and admin OpenAPI contracts. | Nothing |

Only the PostgreSQL engine exists ([ADR-003](ADR-003-redis-tokens-postgresql-master-data.en.md)). To add another, a sibling package `persistence-typeorm-<engine>` that inherits from the base is created. Domain and application do not change; in the apps only the binding in `composition/` changes.

### 5. What the HTTP layer sees

`apps/*/src/http` and `@adapters/http-common` import only `@core/application`, never `@core/domain`. Whatever they need from the domain is re-exported from the application's entry point: the **error types**, which the filter translates to HTTP ([ADR-008](ADR-008-error-taxonomy-and-http-mapping.en.md)), and the **validation limits**, so that transport DTOs use the same constants the domain validates ([ADR-006](ADR-006-domain-validation-sdk.en.md)):

```ts
// @core/application: public entry point
export { CollaboratorLimits } from '@core/domain';

// apps/admin-api/src/http/collaborator/onboard-collaborator.request.ts
@MaxLength(CollaboratorLimits.NAME_MAX_LENGTH)
readonly name!: string;
```

### 6. Transactions: the application controls them

- `UnitOfWork` is a port of `@core/application`, and the handler defines the transaction boundary (`unitOfWork.run(...)`).
- Aggregates and domain services make the business decisions (what changes, when it is valid, which event is raised) and may use domain ports, but they do **not** open or commit transactions.
- One aggregate is modified per transaction, and when a use case affects several they are coordinated through domain events. An exception is accepted when security requires atomicity, such as regenerating the password and revoking the device session ([ADR-002](ADR-002-collaborator-authentication-and-device-session.en.md)).

```ts
// RegenerateCollaboratorPasswordHandler
await this.unitOfWork.run(async () => {
  const collaborator = await this.collaborators.findById(command.collaboratorId);
  collaborator.regenerateInitialPassword(secret, this.clock); // domain decision
  await this.collaborators.save(collaborator);
  await this.deviceSessions.revokeFor(collaborator.id);
});
this.auditPublisher.publish(event); // after commit, never blocking
```

Rationale: Evans (*Domain-Driven Design*), Vernon (*Implementing DDD*: the application service controls the transaction, one aggregate per transaction) and Fowler (*PoEAA*: Unit of Work in the service layer).

### 7. Conventions

- Ports are interfaces without an `I` prefix (`CollaboratorRepository`), with a `Symbol` token exported alongside them (`COLLABORATOR_REPOSITORY`), because interfaces do not exist at runtime.
- Adapters have a clean name inside their package (`TypeOrmCollaboratorRepository`, `RedisBadgeTokenStore`). An engine specialization carries the engine prefix (`PostgresCollaboratorRepository`).
- Dependency injection is NestJS's native one (no InversifyJS or tsyringe). There are no application services separate from the handler.

### 8. Enforcement

1. **Physical:** strict pnpm and project references. A package does not compile if it imports something it does not declare.
2. **Static (`pnpm lint:arch`, run locally; continuous integration will call it once it exists, [ADR-017](ADR-017-workspace-tooling-baseline.en.md)):** `dependency-cruiser` checks that:
   - no feature imports another feature's internals (they communicate through events or application ports);
   - `sdk/` imports no business code;
   - `apps/*/src/http` imports neither `@core/domain` nor `@adapters/*` (except `http-common`);
   - `apps/public-api` and `apps/admin-api` do not import each other;
   - `apps/mobile`, `apps/admin-web` and `apps/verify-web` import only `@gafete/contracts`.

### 9. Known risk

Recent Expo SDKs support Metro with pnpm's isolated installs. If an unresolvable failure appears, the fallback is `node-linker=hoisted` for the whole workspace. That weakens the physical isolation of point 8.1, but the static rules still apply.

## Rejected alternatives

- **A single package with `src/shared` + `src/modules`:** boundaries would depend only on the linter.
- **A single API with `/public` and `/admin` prefixes filtered at the proxy, or one process listening on two ports:** admin code would still be loaded in the exposed process, and the two could not be scaled or deployed separately.
- **Two services each with its own domain:** would duplicate rules and require data synchronization (RNF-ARC-05).
- **Three independent workspaces (backend, mobile, web):** isolates Expo, but requires maintaining three lockfiles and syncing contracts with a script.
- **Reusable kernel in a separate package imported by the domain:** the domain would no longer be dependency-free. If `sdk/` is reused in another project, it will be extracted then.
- **Several database engines from the start:** no requirement asks for it; the TypeORM base leaves the door open.

## Consequences

- Layer boundaries fail at compile time, not only at lint time, and admin routes do not exist in the internet-facing process.
- A feature is spread across several packages, and there are more `package.json`/`tsconfig` files to maintain.
- There are two images and two OpenAPI contracts. The public API scales with verification traffic without dragging the admin one along.
- Turborepo builds and tests only what is affected, and a contract change breaks mobile and web in the same change.
- WebAuthn requires HTTPS and a domain for the RP ID, so the web app must be served under a valid internal domain name and certificate, not by IP.
- The real build, lint and test commands will be documented in `CLAUDE.md` when scaffolding.
