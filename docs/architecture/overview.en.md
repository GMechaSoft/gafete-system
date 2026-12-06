# Target architecture

> English translation of [overview.es.md](overview.es.md). The Spanish version is the source of truth.

The system will be structured using **Hexagonal Architecture (Ports & Adapters)**, **tactical DDD** and **CQRS** on the backend, together with a **unified mobile application** (Client / Collaborator).

Requirements this architecture addresses: RNF-ARC-01, RNF-ARC-02, RNF-ARC-03, RNF-SEG-03, RNF-MNT-01 ([HU-001](../stories/HU-001/non-functional-requirements.en.md)). Concrete patterns inherited from previous projects: [reference-projects.en.md](reference-projects.en.md).

## 1. Backend: strict separation of domain and persistence

Each layer is its own package in a pnpm + Turborepo monorepo, and each executable (`apps/public-api`, `apps/admin-api`, `apps/worker-audit`) is its own composition root ([ADR-009](../adr/ADR-009-backend-architecture.en.md)). That ADR details the packages and allowed dependencies.

### Domain layer (`@core/domain`)

* Contains pure entities/aggregates, value objects, business invariants, domain events and ports (interfaces with explicit injection tokens, e.g. `Symbol`).
* **No framework or ORM/database dependencies:** neither TypeORM, nor NestJS, nor SQL details or table schemas pollute the domain. The reusable kernel (`ValidationSet`, domain errors) lives in its `sdk/` folder; the package depends on no other.

### Application layer (`@core/application`)

* Implements use cases split into **Commands** and **Queries** using an **existing CQRS package** (`@nestjs/cqrs` with `CommandBus` / `QueryBus` / `EventBus`) instead of wiring handlers manually or building a custom bus.
* The handler is the use case and defines the transaction boundary through the `UnitOfWork` port; the domain decides but never opens or commits transactions.
* Coordinates ports, emits domain events or audit events to the broker, and maps between DTOs/application objects and domain models.

### Adapters (`@adapters/*`)

* Implements the domain ports (adapters) for **PostgreSQL** (master data and lightweight audit), **Valkey**, Redis-compatible (ephemeral QR tokens with TTL and atomic consumption), **RabbitMQ** (asynchronous audit publishing/consumption) and the **immutable audit archive** in S3-compatible storage with Object Lock ([ADR-004](../adr/ADR-004-two-tier-async-audit.en.md)).
* **Isolated database entities:** ORM entities live exclusively in `persistence-typeorm-base` (with engine-specific specializations in `persistence-typeorm-postgres`). Their construction, rehydration (`toDomain` / `toPersistence`) or indexes never shape business logic or domain invariants, and domain rules never alter the structure or rehydration of DB entities.

### Presentation / API layer (`apps/*/src/http`)

* Two separate surfaces ([ADR-009](../adr/ADR-009-backend-architecture.en.md)): `apps/public-api` (collaborators and clients, exposed to the internet) and `apps/admin-api` (Human Resources and Administrator, internal network only). Each app holds its own controllers in `src/http/`; both dispatch the same commands and queries and import only `@core/application` and `@adapters/http-common`.
* Thin controllers that delegate to `CommandBus` / `QueryBus`, input/output DTOs validated at the edge, authentication/biometric guards and global exception filters (mapping domain errors to consistent HTTP responses such as `400` / `422` instead of `500`).

## 2. Data flow and mapping between layers

To avoid coupling leaks between layers:

1. `API DTO` ↔ `Command / Query / Application DTO`
2. `Application layer` ↔ `Domain model` (domain factories/methods such as `create()` / `reconstitute()` with invariants)
3. `Persistence adapter (Infrastructure)` ↔ `Database entity / Cache schema`

Each boundary performs explicit mapping; no upper layer exposes ORM entities and no lower layer imposes business rules inside DB entities.

## 3. Unified mobile client (Client / Collaborator)

* Organized in decoupled layers (`ui`/screens/components → `hooks`/state machine → `api`/HTTP client → `types`/contracts).
* **Collaborator mode:** handles the lock state (`LOCKED`), strong biometrics on entering/returning to the foreground, periodic rotation of the verification code, the same in the QR and in the typeable value (every 120 s, TTL 125 s, configurable) and cut-off after the maximum continuous window (5 min).
* **Client mode:** prioritizes low friction (direct camera, optional location submission, display of the server-verified profile).
* **Shared contracts:** ideally keep types/schemas shared or synchronized between backend and mobile app to reduce drift.
* **Platform ports** ([ADR-001](../adr/ADR-001-mobile-app.en.md)): `DeviceSecurityInspector`, `LocalAuthenticator`, `SecureSessionStore` and, reserved for a later iteration, `PasskeyAuthenticator` ([ADR-002](../adr/ADR-002-collaborator-authentication-and-device-session.en.md)), with `*.android.ts` adapters (minimum deliverable) and `*.ios.ts` adapters (later). The policy of which method to accept is a pure function outside the adapters.

## 4. Admin web interface (Human Resources / Administrator)

* Separate Angular application ([ADR-011](../adr/ADR-011-angular-admin-web.en.md)) consuming the **admin API**, reachable only from the internal network ([ADR-009](../adr/ADR-009-backend-architecture.en.md)).
* Organized by feature (`features/`) with HTTP services separate from components, as in finance-app.
* Role authorization is enforced in the backend; the interface only hides what the role cannot use.
* Sign-in with username, password and a passkey (WebAuthn) as second factor ([ADR-013](../adr/ADR-013-passkey-second-factor-for-admin-web.en.md)).

## 5. Verification web app (clients without the app)

* Lightweight public React + Vite SPA ([ADR-016](../adr/ADR-016-web-verification-and-manual-code.en.md)) consuming the **public API**'s verification. No sign-in, no cookies.
* A single screen with two options: scan the QR (phone camera or webcam) or type the short code.
* Opened directly from the QR (the URL carries the token in the fragment) or embedded via iframe in each company's public website, restricted to the origins allowed in the deployment's configuration (`frame-ancestors`).
* Logo, colors and texts configurable per deployment.

## 6. Proposed technology stack

| Layer / Component | Proposed technology | Role in the system |
| --- | --- | --- |
| **Backend API** | **Node.js + TypeScript + NestJS** | Modular hexagonal architecture + CQRS with the official package (`@nestjs/cqrs`). |
| **CQRS** | **Existing package (`@nestjs/cqrs`)** | `CommandBus`, `QueryBus` and `EventBus` without a hand-written bus. |
| **Relational DB (source of truth + lightweight audit)** | **PostgreSQL** | Identity/status master data and lightweight summary of auditable events. |
| **Ephemeral store (QR with TTL)** | **Valkey** (Redis protocol, [ADR-017](../adr/ADR-017-workspace-tooling-baseline.en.md)) | Temporary verification codes, stored with HMAC and a `TTL` (e.g. 125 s), and atomic consumption (`GETDEL` / Lua). |
| **Asynchronous messaging** | **RabbitMQ** | Decouple dispatch and processing of audit into two tracks without blocking the core. |
| **Detailed, immutable audit** | **S3-compatible object storage with Object Lock** (`@aws-sdk/client-s3`) | Enriched events, optional location and a record that cannot be altered or deleted during retention ([ADR-004](../adr/ADR-004-two-tier-async-audit.en.md)). |
| **Unified mobile app** | **React Native + Expo + Expo Router**; minimum deliverable Android only and limited to **Expo Go** modules ([ADR-001](../adr/ADR-001-mobile-app.en.md)) | A single app with role selector (Client/Collaborator) and native camera + strong biometrics modules. Custom native module for credential complexity on Android: later iteration ([ADR-002](../adr/ADR-002-collaborator-authentication-and-device-session.en.md)). |
| **Admin web interface** | **Angular 21 or later** (latest stable), Vitest, nginx | Onboarding, editing and status changes of collaborators for Human Resources and Administrator. Passkeys with WebAuthn (`@simplewebauthn`). |
| **Verification web app** | **React + Vite**, nginx | Public browser verification (scan or typeable code), embeddable via iframe in each company's website ([ADR-016](../adr/ADR-016-web-verification-and-manual-code.en.md)). |
| **Monorepo** | **pnpm workspaces + Turborepo** | One package per layer and one composition root per executable; backend, mobile and web in a single workspace ([ADR-009](../adr/ADR-009-backend-architecture.en.md)). |
| **Quality, testing and containers** | **Vitest, ESLint, dependency-cruiser, Docker / Docker Compose** | Unit tests with mocked ports, static validation, a local environment with Compose and containerized deployment ([ADR-017](../adr/ADR-017-workspace-tooling-baseline.en.md)). |
