# Reference projects: what to migrate to gafete-system

> English translation of [reference-projects.es.md](reference-projects.es.md). The Spanish version is the source of truth.

**Type:** Technical discussion · **Date:** 2026-12-04

gafete-system is a lab. This document reviews two previous projects to decide which patterns carry over to NestJS, which are adapted and which are dropped. The concrete decisions are in the proposed ADRs [ADR-006](../adr/ADR-006-domain-validation-sdk.en.md) to [ADR-010](../adr/ADR-010-identifiers-and-qr-tokens.en.md).

## Projects reviewed

| Project | Stack | What it brings |
| --- | --- | --- |
| **finance-app** | .NET 8, ASP.NET Core, MediatR, FluentValidation, AutoMapper, EF Core + Dapper, xUnit + NetArchTest | Mature architecture: domain validation SDK, explicit mapping layer, exception hierarchy, `Sdk/` (reusable code) vs. business code split, architecture tests. |
| **learning-node-netjs-typeorm** (`tareas-webapi`, `tareas-mobileui`) | NestJS 12, TypeORM 1.x, class-validator, Jest 30, oxlint, TypeScript 6; Expo + Vitest | The same intent (hexagonal + CQRS + DDD) already brought to NestJS, in an early form: a baseline for conventions and a way to spot gaps. |

## Comparison by pattern

| # | Pattern | finance-app (.NET) | tareas-webapi (NestJS) | Proposal for gafete-system | ADR |
| --- | --- | --- | --- | --- | --- |
| 1 | **Domain validation** | `ValidationSet` accumulates errors with fluent rules (`AddIsNotEmptyOrWhiteSpaceValidation`, `AddLengthBetweenValidation`, `AddBetweenValidation`, `AddIsDefinedValidation`, `IfChanged`) and throws `ValidationSetException` (→ 400). Messages from `.resx`. | The constructor throws `new Error('…')` with the first error. No global filter: it ends up as `500`. | Port `ValidationSet` to TypeScript: accumulates errors, each with a **code + parameters** (not formatted text) to be translated at the edge. | [006](../adr/ADR-006-domain-validation-sdk.en.md) |
| 2 | **Application / edge validation** | FluentValidation with *RuleSets* (`PARA_CREAR`, `PARA_MODIFICAR`…) reading limits from model constants (`Usuario.NombreLongitudMaxima`). | DTOs with class-validator + `ValidationPipe({ whitelist: true, transform: true })`. Limits repeated by hand. | class-validator at the edge, with limits imported from domain constants (single source). Instead of RuleSets, one DTO per use case (`PickType` / `PartialType`). Add `forbidNonWhitelisted` and `trim` normalization. | [006](../adr/ADR-006-domain-validation-sdk.en.md) |
| 3 | **Model construction** | Two constructors: *create* normalizes and validates; *rehydrate* assigns without validating and is only used by mappers. `Actualizar(...)` validates everything before assigning anything. | `crear()` / `reconstruir()` go through the same validating constructor. An old row that breaks a new rule breaks reads. | `create()` validates; `reconstitute()` trusts persistence; mutations validate everything, then assign (the aggregate is never half-updated). | [007](../adr/ADR-007-explicit-mapping-and-factories.en.md) |
| 4 | **Persistence mapping** | Stateless `IEntityMapper<TModel, TEntity>`, one per model, shared by EF and Dapper. POCO entities separate from models. | Inline mapping inside the repository: `Tarea.reconstruir(...)` repeated four times. | `PersistenceMapper<TDomain, TRecord>` interface in `@adapters/persistence-common` and one mapper per aggregate and store in each adapter (TypeORM, Redis). | [007](../adr/ADR-007-explicit-mapping-and-factories.en.md) |
| 5 | **HTTP contract** | Handlers return mapped DTOs (AutoMapper). | The controller returns the `Tarea` domain entity: the domain is the HTTP contract. | Explicit response DTOs in `apps/*/src/http`. Never serialize aggregates or ORM entities. No auto-mapping library. | [007](../adr/ADR-007-explicit-mapping-and-factories.en.md) |
| 6 | **Errors** | Base `AppException`; `NotFoundException` 404, `ConflictException` 409, `UnauthorizedException` 401, validation 400, via `ExceptionMiddleware`. Same message for any login failure. | The application throws `NotFoundException` from `@nestjs/common` (couples application to HTTP). Generic errors → 500. | Framework-free domain/application exceptions + one global `ExceptionFilter` translating them to HTTP. Uniform response for invalid/expired/consumed token and inactive collaborator (no oracle). | [008](../adr/ADR-008-error-taxonomy-and-http-mapping.en.md) |
| 7 | **CQRS** | MediatR, vertical slices `Features/<Feature>/` (Command, Handler, Dto, MapProfile, ValidationRules). | "CQRS" by folder only: `@Injectable` handlers injected straight into the controller, no bus. | `@nestjs/cqrs` (required by RNF-ARC-02) with vertical slices per use case inside each module. | — (RNF-ARC-02) |
| 8 | **Reusable code** | `Sdk/` folder per layer (`Finance.<Layer>.Sdk.*`) for everything that knows nothing about the business; the rest stays outside. | None; only `shared/guards`. | An `sdk/` folder inside each layer package (validation and errors in `@core/domain`, application errors in `@core/application`); mappers and the error filter live in their adapter packages. | [009](../adr/ADR-009-backend-architecture.en.md) |
| 9 | **Layer boundaries** | Enforced by tests (`ArchitectureTests` with NetArchTest, allow-list as the source of truth). | Only documented in `coding-standards.md`. | `dependency-cruiser` rules in `pnpm lint:arch` (domain does not import `@nestjs/*`, `typeorm`, Redis/RabbitMQ clients; `http` does not import `@core/domain`), plus physical isolation with pnpm packages and project references. | [009](../adr/ADR-009-backend-architecture.en.md) |
| 10 | **Identifiers** | `Guid` assigned by persistence; UUIDv7 on PostgreSQL (time-ordered, indexes well). | Integer `serial`: enumerable and leaks volume. | UUIDv7 for entities. The verification code is **not** a UUID: a random value (CSPRNG) in the format each company configures, and only its HMAC is stored in Redis ([ADR-016](../adr/ADR-016-web-verification-and-manual-code.en.md)). | [010](../adr/ADR-010-identifiers-and-qr-tokens.en.md) |
| 11 | **Configuration** | `ConfigurationException` when keys are missing at startup (although the `appsettings` shape drifted). | `@nestjs/config` without a schema. | One schema per process and per adapter, validated together at startup with `@adapters/runtime-common`; fails fast naming the variables, never their values (RNF-SEG-03). | [ADR-019](../adr/ADR-019-process-configuration-runtime-common.en.md) (RNF-SEG-03) |
| 12 | **DB schema** | Migrations per provider; a test fails when a migration is missing. | `synchronize: true`. | TypeORM migrations from day one; `synchronize` forbidden outside tests. | — |
| 13 | **Clients (mobile and web)** | `finance-app-ui`: Angular 22, `features/` + `services/`, Vitest, Dockerfile with nginx proxying `/api/`. | `tareas-mobileui`: Expo Router, `components` → `hooks` → `api` → `types` layers, Vitest. | Mobile: same organization as `tareas-mobileui`; the collaborator state machine lives in `hooks/` and is tested without UI. Admin web: `finance-app-ui` as the baseline. | [012](../adr/ADR-011-angular-admin-web.en.md) |
| 14 | **Documentation** | One ADR per file (`docs/adr/NNNN-*.md`), `BITACORA.md`, stories with *Given/When/Then* criteria. | Folder per story (`index`, `historia`, `refinamiento`, `dev-record`, `cambios`). | One ADR per file and a folder per story (already applied). A log once development starts. | — |

## What is not migrated

- **Attribute- and name-driven registration** (`[Service]`, `[Repository]`, `I{ClassName}`) from finance-app: errors surface at runtime. In NestJS, providers are declared explicitly in each module.
- **AutoMapper:** finance-app had to upgrade it because of a CVE (that project's ADR-0006), and its configuration (`ConstructUsing` + `ForAllMembers(Ignore)`) exists only to stop it writing through private setters. Explicit mappers are simpler in TypeScript.
- **Swappable DB providers** (MSSQL / PostgreSQL / InMemory / Dapper): PostgreSQL is a fixed decision here (ADR-003); tests use port fakes and real PostgreSQL in a container.
- **Domain logic in domain services that call `SaveChanges`:** in gafete-system the unit of work is coordinated by the application handler (overview §1).

## gafete-system specifics

These exist in neither project and must be designed from scratch:

- **Two stores per use case:** issuing a token touches PostgreSQL (collaborator status) and Redis; verifying touches Redis (atomic consumption) and PostgreSQL (profile). Handlers should depend on separate ports (`CollaboratorRepository`, `BadgeTokenStore`).
- **Event-driven audit:** `@nestjs/cqrs` `EventBus` for internal domain events, and an `AuditPublisher` port towards RabbitMQ. Risk to decide on: publishing after commit without an *outbox* can lose events if the broker fails (acceptable in this phase per ADR-004; record it).
- **Injectable clock:** TTL, rotation and the 5-minute window depend on time; finance-app already has `IDateTimeProvider`. Port it as a `Clock` port in the shared kernel.
