# ADR-017: Workspace tooling baseline: versions, ESM, Vitest, ESLint, contracts, logging and local environment

> English translation of [ADR-017-workspace-tooling-baseline.es.md](ADR-017-workspace-tooling-baseline.es.md). The Spanish version is the source of truth.

**Status:** Accepted; §1 (Node.js) amended by [ADR-018](ADR-018-password-hashing-argon2id-node-crypto.en.md), §6 by [ADR-019](ADR-019-process-configuration-runtime-common.en.md) and §4 (mobile app lint) by [ADR-020](ADR-020-frontend-scaffolding.en.md) · **Date:** 2026-12-06 · **Related:** RNF-SEG-03, RNF-MNT-01, RNF-ARC-01, [ADR-001](ADR-001-mobile-app.en.md), [ADR-003](ADR-003-redis-tokens-postgresql-master-data.en.md), [ADR-004](ADR-004-two-tier-async-audit.en.md), [ADR-009](ADR-009-backend-architecture.en.md), [ADR-011](ADR-011-angular-admin-web.en.md), [ADR-016](ADR-016-web-verification-and-manual-code.en.md)

## Context

- [ADR-009](ADR-009-backend-architecture.en.md) sets the monorepo structure and layer boundaries, but not the tools used to build, test, check and run locally.
- They must be decided before scaffolding: changing them later means touching every package.
- As of this ADR, TypeScript 7 (native compiler) is released, but typescript-eslint and Angular 22 only support TypeScript `>=6.0 <6.1`. NestJS 12 ships as ESM (`"type": "module"`).
- Each client will choose the continuous integration and delivery (CI/CD) platform; it is not worked on until the final stages.

## Decision

### 1. Reference versions (2026-12-06)

| Piece | Version | Notes |
| --- | --- | --- |
| Node.js | **26 LTS** | `.nvmrc` and `node:26-alpine` images. `engines.node: >=24.11`, the minimum TypeORM requires, so the maintenance LTS 24 also works. |
| pnpm | **12** | Pinned with `packageManager` and Corepack. |
| Turborepo | 2 | |
| TypeScript | **6.0** across the workspace | Move to 7 in a single change once typescript-eslint and Angular support it. |
| NestJS / `@nestjs/cqrs` | 12 | |
| TypeORM | 1.x | |
| Expo SDK | 58 | Whatever Expo Go supports at the time ([ADR-001](ADR-001-mobile-app.en.md)). |
| Angular | 22 | [ADR-011](ADR-011-angular-admin-web.en.md). |
| React / Vite | 19 / 8 | `apps/verify-web` ([ADR-016](ADR-016-web-verification-and-manual-code.en.md)). |
| PostgreSQL | 19 | |
| Valkey | 9.2 | Redis-protocol server ([ADR-003](ADR-003-redis-tokens-postgresql-master-data.en.md)); BSD license. |
| RabbitMQ | 4.4 | |

`package.json` files use `^` ranges; the lockfile (`pnpm-lock.yaml`) is the source of truth for installed versions.

### 2. Modules: ESM across the workspace

- Every package declares `"type": "module"`.
- Backend: `module` and `moduleResolution` set to `nodenext`, with a `.js` extension on relative imports. Packages using NestJS, TypeORM or class-validator decorators enable `experimentalDecorators` and `emitDecoratorMetadata`; `@core/domain` does not need them.
- Frontends: `moduleResolution: bundler`, following their tool (Metro, Angular CLI, Vite).

### 3. Tests: Vitest

- **Vitest** across the workspace. Unit tests are `*.spec.ts` files next to the code they test.
- Backend: domain and handlers are tested with port fakes, without NestJS. Vitest's default transformer (oxc, in Vite 8) emits decorator metadata from the tsconfig, so tests using NestJS dependency injection or class-validator DTOs need neither SWC nor a config of their own.
- `apps/admin-web`: Angular's unit-test runner, which uses Vitest.
- `apps/mobile`: pure logic only (state machine, policies, HTTP client), without rendering React Native components. If component tests are needed later, `jest-expo` will be evaluated for that app.

### 4. Static quality

- **ESLint 10** with a flat config at the root and **typescript-eslint** with type-aware rules. `apps/admin-web` adds `angular-eslint` and `apps/mobile` the Expo config.
- **Prettier** at the root, with the existing configuration.
- **dependency-cruiser** with the rules of [ADR-009](ADR-009-backend-architecture.en.md) §8, in `pnpm lint:arch`.
- **Dependency licenses:** `pnpm check:licenses` reads `pnpm licenses list` and fails on a license outside the allow-list (MIT, ISC, Apache-2.0, BSD, 0BSD and similar) or an unknown one. Exceptions are declared one by one in the script, with their reason.

### 5. Shared contracts (`@gafete/contracts`)

- Each API's transport DTOs carry `@nestjs/swagger` decorators.
- Each API has a script (`openapi:emit`) that builds the OpenAPI document without listening on any port or connecting to infrastructure, and writes it to `apps/<api>/openapi.json`. Those files are committed, so generating contracts does not depend on starting the APIs.
- `@gafete/contracts` generates its types from those files with `openapi-typescript`. It holds types only, no runtime code.

### 6. Configuration and logging

- Each app validates its configuration at startup with `@nestjs/config` and a `validate` function, and fails immediately when a critical variable is missing (RNF-SEG-03).
- **pino** (`nestjs-pino`): JSON in production, human-readable output in development. The `authorization`, `cookie` and `set-cookie` headers and the password, verification-code and secret fields are redacted. Every request carries a `correlationId`, the same one `problem+json` returns ([ADR-008](ADR-008-error-taxonomy-and-http-mapping.en.md)).
- Redis-protocol client: `ioredis` (MIT, Valkey-compatible).

### 7. Local development environment

- A root `docker-compose.yml`, **for development only**: PostgreSQL, Valkey and RabbitMQ (with the management console).
- Ports are published on `127.0.0.1` only. Credentials come from an unversioned `.env`; `.env.example` is committed without real secrets.
- Named volumes and healthchecks for every service.
- The S3-compatible server for the audit archive is added when its adapter is implemented ([ADR-004](ADR-004-two-tier-async-audit.en.md)).

### 8. Continuous integration and delivery

- Left for the final stages; each client chooses the platform.
- Every check is a root script (`build`, `typecheck`, `lint`, `lint:arch`, `test`, `check:licenses`), so any CI platform can call them unchanged.

## Rejected alternatives

- **CommonJS in the backend:** NestJS 12 ships as ESM; compiling to CommonJS would rely on `require(esm)` and go against the framework.
- **TypeScript 7 now:** it would break typescript-eslint and the Angular build; running two versions side by side would complicate project references.
- **Jest in the backend:** two test runners in the same workspace, and Jest has weaker ESM support.
- **oxlint:** faster, but without type-aware rules or the Angular and Expo plugins needed.
- **`license-checker`:** it walks `node_modules` and does not handle pnpm's isolated layout well; pnpm's own command already provides the data.
- **Valkey GLIDE or `iovalkey` as the client:** GLIDE ships a native core and `iovalkey` has no 1.0 release yet; `ioredis` is mature and speaks the same protocol.
- **Choosing the CI platform now:** it depends on each client.

## Consequences

- The whole workspace shares one TypeScript version, one module system and one test runner.
- Backend relative imports carry a `.js` extension, which is surprising at first but is what Node requires with ESM.
- Moving to TypeScript 7 depends on third-party tools.
- Until there is CI, checks depend on running them locally before each commit.
- The real commands are documented in `CLAUDE.md`.
