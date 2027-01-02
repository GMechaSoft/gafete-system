# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Language

- Reason, write code, code comments/docstrings and commit messages in **English**.
- Talk to the user in **Spanish**.
- Everything under `docs/` is bilingual, with a language suffix before the extension:
  - `<name>.es.md` — Spanish, **source of truth**.
  - `<name>.en.md` — English translation, opening with a note that links to the `.es.md` file.
  - Create or change both files in the same change.
  - Identifiers are language-neutral and identical in both versions: `HU-NNN`, `RF-NN`, `RNF-<CAT>-NN` (`SEG`, `PRI`, `RND`, `ESC`, `ARC`, `MNT`, `UX`), `ADR-NNN`. Cite them in code, tests and commits.
- `CLAUDE.md` stays English-only.

## Project status

Backend and frontend scaffolding is in place (ADR-017, ADR-019, ADR-020):

- `@core/domain`: `ValidationSet` ported from finance-app, error hierarchy, `Clock`.
- `@core/application`: application errors, `UnitOfWork`, `AuditPublisher`.
- `@adapters/runtime-common`: validated configuration, logging, standalone bootstrap.
- `@adapters/http-common`.
- Adapter skeletons: each has a configuration schema, a connection factory and feature folders. They are `persistence-common`, `persistence-typeorm-base`, `persistence-typeorm-postgres`, `token-store-redis`, `messaging-rabbitmq`, `audit-archive-s3` and `security` (empty until its first use case).
- `@gafete/contracts`.
- Composition roots: `public-api` and `admin-api` serve `/health`; `worker-audit` starts and exits.
- Frontends (ADR-020): `mobile` (Expo SDK 58, Expo Router, Android), `admin-web` (Angular 22) and `verify-web` (React 19 + Vite 8). Each has its layer folders, a typed client of its API and one placeholder screen showing whether the API answers.

First use case: collaborator onboarding (RF-11, ADR-021, ADR-022), from the domain down to PostgreSQL:

- `@core/domain`: the `Collaborator` aggregate, `PasswordCredential` and the RF-11 permission table (`src/authorization/`).
- `@core/application`: `OnboardCollaboratorHandler` and the `IdGenerator`, `PasswordHasher` and `InitialAccessProvisioner` ports.
- `@adapters/security`: Argon2id hasher, temporary-password provisioner and UUIDv7 generator.
- TypeORM: unit of work, collaborator repository and the first migration.

It has no HTTP endpoint yet: admin authentication now exists, so it is the next step (ADR-021 §6).

First-Administrator wizard, backend only (RF-12, ADR-014, ADR-023): `admin-api` serves `/setup/*`, with PostgreSQL and Valkey connected in `src/composition/infrastructure.module.ts`. Audit events are only logged as dropped (`UnconnectedAuditPublisher`) until the RabbitMQ publisher exists. Its Angular screen is pending.

Admin web sign-in and session, backend only (RF-12, ADR-015, ADR-024): `/sign-in` (password, then passkey, with the forced password change and first passkey in the same last step) and `/session` (current, sign out, reauthentication, more passkeys). `AdminSessionGuard` requires a session and XSRF token on every admin API route not marked `@AllowAnonymous()`; controllers get the session with `@CurrentSession()` and build the command's actor from `session.actor`. The Angular screens are pending.

`public-api` and `worker-audit` wire no adapter yet: each is connected when its first use case reaches an endpoint (ADR-019 §4). Still pending: the collaborator photo (its own ADR, before verification), the mobile platform ports, and the nginx images of the web apps (deployment).

## Commands

Node 26, pinned in the root `devEngines.runtime` (ADR-018): pnpm downloads it and runs every script with it, whatever Node is installed globally. pnpm itself is pinned by `packageManager`. Use `pnpm exec`, not `npx`: npm refuses the repository under another Node (`EBADDEVENGINES`). Run from the repository root:

| Command | What it does |
| --- | --- |
| `pnpm install` | Install. pnpm's minimum-release-age policy stays on: never add `minimumReleaseAgeExclude` or `allowBuilds` entries without asking. |
| `pnpm build` | Every package and app, dependencies first (Turborepo): `tsc -b` in the backend, `ng build`, `vite build` and `expo export --platform android` (Metro bundle) in the frontends. |
| `pnpm typecheck` | Type-check sources and specs. |
| `pnpm test` | Vitest in every package (admin-web through `ng test`). No Docker needed. |
| `pnpm test:integration` | `*.integration.spec.ts` against the docker-compose PostgreSQL and Valkey (root `.env`, `docker compose up -d --wait postgres valkey`): one throwaway database per test file, migrations applied, unique keys in the shared Valkey; fails if migrations drift from the entities (ADR-022 §3). Run it before committing changes to persistence or to Valkey scripts. |
| `pnpm db:migrate` | Build and apply the pending migrations to the `DATABASE_URL` of `apps/admin-api/.env` (or the environment). No process migrates at startup. |
| `pnpm lint` | ESLint, type-aware, including the naming rules of `coding-conventions`. |
| `pnpm lint:arch` | Build, then the dependency-cruiser layer rules (ADR-009 §8). |
| `pnpm check:licenses` | Dependency license allow-list; reviewed exceptions live in `scripts/check-licenses.mjs`. |
| `pnpm --filter @apps/mobile check:expo` | `expo install --check`: the Expo-managed versions in `apps/mobile/package.json` match the SDK. |
| `pnpm contracts:generate` | Build both APIs, emit `apps/<api>/openapi.json` (Nest preview mode, no config or infrastructure) and regenerate `packages/contracts/src/generated` with openapi-typescript. Commit the results; never edit them by hand. |
| `pnpm contracts:check` | `contracts:generate`, then fail if the committed contracts are stale. |
| `pnpm format` / `pnpm format:check` | Prettier. |
| `docker compose up -d --wait` | Local PostgreSQL (port 5433), Valkey and RabbitMQ; needs `.env` copied from `.env.example`. |

Single test file or test name:

```sh
pnpm --filter @core/domain exec vitest run src/sdk/validation/validation-set.spec.ts
pnpm --filter @core/domain exec vitest run -t "between is inclusive"
```

Run a process: `pnpm build`, copy `apps/<app>/.env.example` to `apps/<app>/.env`, then `pnpm --filter @apps/public-api start` (or `admin-api`, `worker-audit`). `start` loads `.env` with Node's `--env-file-if-exists`; variables already in the environment win.

Run a frontend (after `pnpm build`, with the API it calls running):

- `pnpm --filter @apps/verify-web dev`: Vite on port 5173, which the public API's CORS allows in development. Its `.env` sets `VITE_API_URL`.
- `pnpm --filter @apps/admin-web start`: `ng serve` on port 4200 (pass `--port` if it is taken); `proxy.conf.json` forwards `/api` to the admin API on port 3001.
- `pnpm --filter @apps/mobile start`: Expo Go on an Android phone. Its `.env` sets `EXPO_PUBLIC_API_URL` to the machine's LAN address, not `localhost`. Set `EXPO_NO_TELEMETRY=1` to turn off Expo CLI telemetry (Angular's is off in `angular.json`).

Workspace mechanics:

- Packages resolve each other through their built `dist/` (`exports` in `package.json`), so dependents need `pnpm build` first; Turborepo does it for `build`, `typecheck` and `test`.
- ESM everywhere (`"type": "module"`). The backend uses `nodenext`, so relative imports carry the `.js` extension; the frontends use `bundler` resolution and extensionless imports (ADR-017 §2). Vitest's default transformer emits decorator metadata from the tsconfig; no SWC.
- Shared versions live in the `catalog:` of `pnpm-workspace.yaml`. A new package copies an existing one's `package.json`, `tsconfig.json` and `tsconfig.build.json`, and is added to `ALLOWED_PACKAGE_DEPENDENCIES` in `.dependency-cruiser.cjs`.
- Exception: the versions the Expo SDK decides (`expo*`, `react`, `react-native`, native libraries) live in `apps/mobile/package.json`, written by `expo install`; upgrade them with `pnpm --filter @apps/mobile exec expo install --fix` and check them with `check:expo` (ADR-020 §2).
- Frontends (ADR-020): each reads its API base URL at build time (`EXPO_PUBLIC_API_URL`, `VITE_API_URL`; never secrets) by name in its composition root; admin-web calls the relative `/api`. mobile and verify-web call the public API with `openapi-fetch` typed by `PublicApiPaths`; admin-web uses Angular's `HttpClient` typed by `AdminApiComponents`. Mobile tests cover pure logic only; verify-web adds Testing Library component tests; admin-web uses Angular's Vitest runner with explicit `vitest` imports.
- Configuration (ADR-019): each process has a schema extending `RuntimeConfig`/`HttpAppConfig`, and each connected adapter exports its own (`PostgresConfig`, `ValkeyConfig`…). The composition root passes them all to `HttpPlatformModule.forRoot(AppConfig, [AdapterConfig…])` or `RuntimePlatformModule.forRoot(...)`. They are validated together at startup and injected by class. Every property is an environment variable with a class-validator decorator and an explicit type (decorator metadata drives the conversion).
- No CI yet (each client chooses the platform, ADR-017 §8): run `build`, `typecheck`, `test`, `lint`, `lint:arch`, `check:licenses` and, when an API contract changed, `contracts:check` (when persistence changed, `test:integration`) locally before committing.

## Documentation layout

The root `README.md` (Spanish, source of truth) and `README.en.md` (translation) are the single entry point: first the public, client-facing pitch with the verification flow image (`docs/assets/verification-flow.es.png`), then the technical documentation (docs map, conventions, ADR index). They are the exception to the `.es.md` suffix rule because GitHub renders `README.md`. Keep the pitch's claims consistent with the requirements and ADRs (code lifetime, roles, scope) and update both files together.

| Path | Contents |
| --- | --- |
| `docs/stories/HU-001/` | The single current story. `README` (narrative, scope), `functional-requirements` (RF-01…13, recorded decisions, open questions), `acceptance-criteria` (CA-01…63; CA-42 and CA-50 withdrawn, never reuse IDs; Given/When/Then — map tests to them), `non-functional-requirements` (by category, with a traceability table to old IDs). `archive/` holds the original `HU-001.1`/`HU-001.2` files, superseded — do not edit or cite them. |
| `docs/architecture/overview` | Target layered architecture, mapping flow, mobile layering, stack. |
| `docs/architecture/coding-conventions` | Naming rules (min. 3 chars, no `a`/`x`/`var1`/`tmp`, descriptive callback params, generics as `T` + name), enforced in `eslint.config.js`. Follow them in all new code. |
| `docs/architecture/reference-projects` | What to migrate from the user's previous projects (see below) and what not to. |
| `docs/adr/ADR-NNN-<slug>` | One decision per file, 001–024 (index in the root `README.md`), all Accepted. While no code relies on an ADR, edit it in place so it states the current decision (no amendment chains); once code depends on it, amend or supersede it with a new ADR and update the old one's status line. |

Requirements say *what*; the *how* goes in ADRs or `architecture/`. Do not implement anything resting on a **Proposed** ADR or an open question in `functional-requirements` without asking the user first (none are open right now; check the file before starting).

## Reference projects (lab lineage)

The user's previous projects are deliberate sources of patterns. Read them only when porting a specific pattern:

- `/home/gmechasoft/workspace/personal-projects/finance-app` (.NET 8): `ValidationSet` validation SDK (`finance-app-api/src/Finance.Domain/Sdk/Validations/`), explicit `IEntityMapper`, create/rehydrate constructors, `AppException` hierarchy + `ExceptionMiddleware`, `Sdk/` split, NetArchTest boundaries.
- `/home/gmechasoft/workspace/learning/learning-node-netjs-typeorm` (NestJS 12 + TypeORM, Expo): feature folders (`tareas-webapi/src/modules/<m>/{domain,application,infrastructure,api}`; the layout itself is superseded by ADR-009 packages). Known gaps there that must **not** be copied: no CQRS bus, inline mapping, domain entities returned from controllers, `@nestjs/common` exceptions in the application layer, `serial` ids, `synchronize: true`.

## What the system is

A digital employee badge ("gafete") system:

- **Collaborator mode** (mobile): shows a badge (photo, name, minimal data) plus a QR code that carries only an **opaque, short-lived token**. Requires strong hardware-backed biometrics (reject 2D/weak face unlock) **every time the app enters or returns to the foreground** — no background grace timers. The code rotates every **120 s**, TTL = interval + **5 s** (125 s; both configurable), continuous rotation stops after **5 min** and biometrics is required again. Automatic rotations are **not** audited.
- **Client mode** (same mobile app): scans the QR without login, calls the backend with the token, and displays identity data **resolved server-side** (never trust what the collaborator device renders). Location is optional and must never block verification.
- Backend validates the token exists, is unexpired, is **single-use** (consumed atomically on the first lookup, so verification is a command), and that the collaborator is **active** (suspended/retired → no issuance, verification rejected).
- **One valid code per collaborator:** issuing a new code (rotation or manual refresh) atomically invalidates the previous one (ADR-010 §6). A consumed QR is not replaced automatically; the collaborator has a refresh button (only while unlocked, inside the 5-min window, never extending it). The backend rate-limits issuance per collaborator (min. 10 s between codes, configurable). A refresh issues a code with full TTL and restarts the app's rotation timer (rotation is scheduled one full interval after the **last** issuance, so it never hits the rate limit). Neither rotations nor refreshes are audited.
- **Collaborator auth (ADR-002):** username + password on first access per device, with a mandatory change of the initial password on first sign-in. Mobile passkeys are out of the MVP (ADR-002 §8). **One device per collaborator:** a server-side session table allows one active session; signing in elsewhere or an HR password regeneration revokes it, and code issuance checks it. The session has no time expiry; afterwards only local auth. **Android MVP (ADR-002):** Class 3 biometrics only; no device-credential fallback until a later iteration adds a native module reading `PASSWORD_COMPLEXITY_HIGH` (Expo can't tell PIN, pattern and password apart). **iOS:** biometrics only, no passcode fallback. The app has no PIN of its own. Every issuance/renewal checks both collaborator status and the active device session (cacheable in Redis per collaborator; the cache is deleted after commit on session revocation and on suspension/termination). Revoking a device session also deletes the collaborator's current code in Redis after commit (`revokeCurrent`, ADR-010 §6), so codes from the revoked device fail verification (CA-43).
- **Initial access (ADR-012):** random per-collaborator password (CSPRNG, hashed, must-change flag, shown only to HR in the onboarding response, never logged) behind an `InitialAccessProvisioner` port; an email-invitation adapter comes later. Human Resources – Manager can regenerate a forgotten password (same rules; it also revokes the device session). Generated passwords expire at the end of the day they were issued. Corporate email is mandatory at onboarding. Admin accounts (HR, Administrator) get a random initial password under the same rules, shown only to their creator — except an Administrator created pending by HR: no password at creation; it is generated on enablement and shown only to the enabler (Administrator or recovery), so HR can never sign in first and register its own passkey (ADR-012 §5). The first-Administrator wizard sets its own password.
- **Admin web auth (ADR-013, RF-12):** username + password + passkey (WebAuthn, user verification required), enrolled on first sign-in. Several passkeys per user. **Server code (ADR-014):** a secret in env vars / private config; without it neither the wizard nor recovery exists. The first-Administrator wizard exists only while no Administrator exists; recovery is disabled by default and enabled at application startup via config. Recovery may only enable a pending Administrator or add a passkey to an Administrator who proves their password. Never return or log the code. Single use, expiry, rate limiting and intruder protection are **deferred and block production**. **Web session (ADR-015):** opaque 32-byte id (hash stored) in a `__Host-session` cookie (`HttpOnly`, `Secure`, `SameSite=Strict`) backed by a revocable PostgreSQL session — never `localStorage`/`sessionStorage`/JWT in the browser; Angular's double-submit XSRF token on state changes; id re-issued after the second factor. Unchecked "Keep me signed in": session cookie + 30 min idle; checked: sliding up to a 30-day absolute cap (all configurable). Sensitive actions need a passkey assertion from the last 5 min (`401` + `REAUTHENTICATION_REQUIRED`). Disabling the account, resetting passkeys, or changing role or password revokes all its sessions.
- **Chosen passwords and sign-in limits (ADR-023):** 12–128 code points, no composition rules, common passwords rejected (embedded list); generated passwords are exempt. Failed sign-ins are limited per account and per IP with a progressive wait and never a permanent lockout. `SignInAttemptLimiter` (application `src/sdk/ports/`, Valkey adapter) serves both the admin web and, later, the app (`realm`).
- **Sensitive actions and account changes (ADR-024):** handlers of sensitive actions call `RecentPasskeyGate.assertRecentlyVerified(session)`. Whoever changes an admin account's status, role, password or passkeys reads it with `findByIdForUpdate` and calls `AdminSessionRepository.removeAllOf` in the same unit of work.
- **Collaborator data (ADR-021):** username (chosen by HR, independent of the email; the mobile sign-in name), given names, family names, corporate email, employee number and job title, all mandatory. Username, email and employee number are unique ignoring case: they are stored normalized (lower-case username and email, upper-case employee number). Status `ACTIVE`/`SUSPENDED`/`RETIRED`. The photo comes with its own ADR, before verification.
- **Roles:** Collaborator (own badge only, no admin access); Human Resources – Viewer (read-only, collaborators only — cannot see admin users); Human Resources – Manager (onboard, edit, suspend/terminate, regenerate passwords, create/enable/disable HR accounts, view admin users, create Administrators **pending enablement**, disable Administrators); Administrator (Manager permissions + create enabled Administrators, enable/reactivate Administrators, reset other admins' passkeys — reset deletes them, the user re-registers on next sign-in, the admin never sees them; audit log reading later). Several Administrators allowed; at least one must always stay enabled. **HR can never enable or reactivate an Administrator.** HR roles and Administrator use an **Angular web app** (ADR-011); every permission is enforced in the backend, the UI only hides actions.
- **Browser verification (RF-13, ADR-016):** clients without the app verify from any browser (phone camera, desktop webcam, or typing). `apps/verify-web` is a lightweight public React + Vite SPA (no login, no cookies), opened directly or embedded via iframe in each company's own public site — allowed origins via `CSP frame-ancestors` from deployment config, CORS on the public API only for the verify-web origin, branding per deployment, one deployment per company that buys the software (no multi-tenancy). **One code per issuance**, the same in the QR (`https://<domain>/v#<code>`, fragment never reaches server logs) and written under it; same timing, expiry and single use for scanning and typing. Always alphanumeric Crockford Base32 (case-insensitive, no special characters, no numeric-only option); per company: typing on/off and length 4–12, **default 4 characters** (startup `WARN` below 6). Typing off → 32 random bytes base64url, scan only. Stored as `badge-code:<HMAC-SHA256(pepper, code)>` (pepper outside Redis). Per-IP failure limit with progressive blocking (`429`), global failure alert; emergency exit = disable typing. ADR-016 §8 has the risk table. Threat model: verification is in person — reception compares the **server-returned** photo with the person present, so a guessed code cannot impersonate anyone (residual risks: exposing a random collaborator's name/photo, consuming their code). Every verified-record screen (Client mode and verify-web) shows a non-hideable "compare this photo with the person" prompt (ADR-016 §9, CA-62).
- **Mapping to responses (ADR-007):** application mappers turn aggregates into use-case DTOs that copy only what is needed (e.g. `AdminUserDto` without password hash, passkeys or sessions); HTTP presenters turn those into response DTOs. Never serialize a domain object.
- Out of scope for HU-001: audit log reading, email invitations, **iOS** (MVP is Android-only).

## Architecture (target)

### Backend — Node.js + TypeScript + NestJS, Hexagonal + tactical DDD + CQRS

Layout (ADR-009): one pnpm workspace + Turborepo for backend, mobile and web; one package per layer (own `package.json`, `tsconfig` project references), organized by feature inside (`collaborator/`, `device-session/`, `badge/`, `admin-identity/`, `audit/`…).

- `apps/public-api`, `apps/admin-api`: controllers + transport DTOs in `src/http/<feature>`; `apps/worker-audit`: RabbitMQ consumers in `src/consumers`. Each app's `src/composition/` (root module, port bindings, config, `main.ts`) is the **only** place that knows concrete adapters. `apps/mobile`, `apps/admin-web`, `apps/verify-web` import only `@gafete/contracts`.
- Allowed dependencies: `@core/domain` → nothing (its reusable kernel lives in its own `src/sdk/`); `@core/application` → domain, `@nestjs/cqrs`; `@adapters/runtime-common` → nothing (configuration, logging, standalone bootstrap; ADR-019); `@adapters/http-common` → `@core/application`, `runtime-common`; `apps/*/src/http` and `apps/worker-audit/src/consumers` → `@core/application` only (never domain: the application re-exports error types and validation limits such as `CollaboratorLimits`); `@adapters/persistence-common` → nothing (`PersistenceMapper<TDomain, TRecord>` contract + shared mapping helpers, for any store); `@adapters/persistence-typeorm-base` → domain, application, persistence-common, typeorm; `@adapters/persistence-typeorm-postgres` → base (only engine; another engine = sibling package); `@adapters/{token-store-redis,messaging-rabbitmq,audit-archive-s3,security}` → application (and domain for domain ports; `token-store-redis` also → persistence-common); adapters with connection settings (`persistence-typeorm-postgres`, `token-store-redis`, `messaging-rabbitmq`, `audit-archive-s3`) may also use `runtime-common`. No app imports another.
- Ports: interfaces without `I` prefix + exported `Symbol` token (`CollaboratorRepository` / `COLLABORATOR_REPOSITORY`).
- Transactions: `UnitOfWork` is an application port; the **handler** defines the boundary. Domain decides, never opens or commits. One aggregate per transaction; cross-aggregate atomicity only when security requires it (e.g. password regeneration + device-session revocation). `TypeOrmUnitOfWork` keeps the transaction's `EntityManager` in `AsyncLocalStorage`; repositories read `unitOfWork.entityManager` (ADR-022 §1).
- Uniqueness: named database constraints (`pk_`/`uq_`/`ck_<table>_…`), never a query before the insert; each engine's `UniqueViolationReader` gives the constraint name and the repository turns it into a `ConflictError` with the domain code (ADR-022 §2).
- Authorization (ADR-021 §4): every admin command carries an `AdministrativeActor` (user id + role, from the server-side session, never the body). The handler calls `assertAdministrativePermission` first, which checks the domain's RF-11 table and throws `ForbiddenError` (403); HTTP guards only authenticate. Roles, permissions and the actor live in `src/authorization/` of the domain and the application, outside feature folders; the cross-cutting ports (`UnitOfWork`, `AuditPublisher`, `IdGenerator`, `PasswordHasher`, `CommonPasswordChecker`, `SecretTokens`, `SignInAttemptLimiter`) in the application's `src/sdk/ports/`.
- Test fakes and helpers live in each package's `src/testing/`, excluded from the build. An engine package's specs may also import `@core/domain` to build aggregates (dependency-cruiser `:tests` rule); its production code may not.

**Two APIs, two processes (ADR-009, RNF-SEG-04/ARC-05):** controllers live in `apps/public-api/src/http` (mobile collaborator + client: device sign-in, password change, QR issue/refresh/verify; internet-facing) or `apps/admin-api/src/http` (HR/Administrator: management, wizard, recovery; internal network only). Admin routes must not exist (not even compile) in the public process. Both dispatch the same commands/queries and share domain, application and infrastructure; never duplicate a rule per API. Separate auth (token issuer/audience), CORS, rate limits and OpenAPI contract per API; the two apps never import each other.

- `@core/domain` — aggregates, value objects, invariants, domain events, ports (interfaces with explicit `Symbol` injection tokens). **No imports** of NestJS, TypeORM/ORM, SQL, Redis, RabbitMQ or any framework. Validation via the in-house `ValidationSet` (ADR-006): accumulates `{ field, code, params }` errors, no formatted messages. Limits are exported constants that edge DTOs reuse via the application's re-export. Aggregates expose `create()` (validates) and `reconstitute()` (no validation, mappers only) (ADR-007).
- `@core/application` — commands/queries/handlers using **`@nestjs/cqrs`** (`CommandBus`/`QueryBus`/`EventBus`), as vertical slices. Do not hand-roll a bus. Throws framework-free errors, never `@nestjs/common` HTTP exceptions (ADR-008).
- `@adapters/*` — port adapters:
  - **PostgreSQL**: source of truth for master identity/employment status + lightweight audit. TypeORM migrations; no `synchronize`.
  - **Valkey** (Redis protocol, `ioredis` client): ephemeral QR tokens with TTL and atomic consumption (`GETDEL` / Lua). Never store rotating tokens in relational tables. Key by `HMAC-SHA256(pepper, code)`, never the raw code (ADR-010, ADR-016).
  - **RabbitMQ**: audit only. Publish after commit with publisher confirms and a bounded in-memory background retry; never block or fail the business operation; count/log dropped events by `event_id`. No outbox for now.
  - **Immutable audit archive**: S3-compatible object storage with Object Lock (compliance-mode retention), through `@aws-sdk/client-s3` only, never a vendor SDK (MinIO Community is unmaintained). One JSON object per event, written with `If-None-Match: *` (ADR-004).
  - ORM entities live **only** in `persistence-typeorm-base`. Every store (TypeORM entity, Redis value) converts with one stateless `PersistenceMapper` (from `@adapters/persistence-common`) per aggregate and store, kept in that adapter's package (ADR-007). No inline mapping, no auto-mapping libraries.
- `apps/*/src/http` — thin controllers delegating to buses; one DTO per use case validated with class-validator (`whitelist`, `forbidNonWhitelisted`, `transform`; reject empty/whitespace strings); explicit response DTOs (never serialize aggregates or ORM entities); a single global exception filter producing `problem+json` (`400` validation, `422` business rule, `404`, `409`, `401` unauthenticated, `403` forbidden, `429` rate limit with `Retry-After`; `500` only for unexpected errors, no stack traces). All badge-verification failures return one identical public response (ADR-008). Validate critical env vars at startup.

Explicit mapping at every boundary: `API DTO ↔ Command/Query/App DTO ↔ Domain model (create()/reconstitute()) ↔ DB entity / cache schema`.

Identifiers (ADR-010): UUIDv7 for entities and events, generated by the application (`IdGenerator`, Node's `crypto.randomUUIDv7()`) before storing or publishing; verification codes come from a CSPRNG in the configured format (ADR-016), never UUIDs, never logged. Calendar-day rules (password expiry at end of day) use `Temporal` with `Clock.timeZone` (`startOfNextDay`).

### Audit (two tiers, async)

Auditable events (collaborator auth/lock, QR scans/validations, collaborator status changes) are published to RabbitMQ and must never block or slow the main flow. The worker writes a lightweight row through the engine-agnostic `AuditLogWriter` port (TypeORM base adapter; `AuditLogReader` is reserved for the admin web app's audit queries, out of HU-001) and an enriched record (incl. optional location) to the immutable S3 archive through `AuditArchive`. Both writes are idempotent by `event_id`; the message is acked only after both succeed, then dead-lettered after retries (ADR-004).

Device-only events (local auth success/failure, badge locks) reach the audit through a batch ingestion endpoint in the public API (ADR-004): outside the core (application handler → `AuditPublisher`, no domain), closed list of event types, collaborator/session taken from the device credential never from the body, app-generated UUIDv7 `event_id` deduplicated by the worker, `202` after broker confirm / `503` so the app retries, bounded local queue on the phone that never blocks the UI.

### Mobile — React Native + Expo + Expo Router (single app, role selector)

**Expo Go only for the MVP (ADR-001):** use only modules shipped in Expo Go (`expo-camera`, `expo-local-authentication`, `expo-secure-store`, `expo-location`, `react-native-qrcode-svg`, `AppState`). Do not add libraries with custom native code; anything needing it (device-credential complexity, mobile passkeys) is deferred and goes behind the platform ports. The release APK is built with EAS Build or `expo prebuild`.

Layering: `ui` (screens/components) → `hooks` / state machine → `api` (HTTP client) → `types` (contracts). **Android-only MVP (ADR-001):** every native capability goes through platform ports (`DeviceSecurityInspector`, `LocalAuthenticator`, `SecureSessionStore`) with `*.android.ts` adapters now and `*.ios.ts` later; the accept/reject policy is a pure function (`resolveLocalAuthMethod`). The Android credential-complexity native module is deferred (ADR-002); `DeviceSecurityInspector` reports complexity as `unknown` until then. Collaborator mode is a state machine with a `LOCKED` state driven by foreground events, rotation timer and the 5-minute cap. Keep it in `hooks/`, testable without UI. Role choice may be persisted locally but must remain switchable. Prefer contracts shared/synced with the backend.

### Admin web — Angular 21+ (latest stable), ADR-011

Separate SPA for Human Resources and Administrator, consuming the **admin API** (internal network only, ADR-009), organized by `features/` with HTTP services apart from components, Vitest, served by nginx proxying `/api/`. Baseline: `finance-app-ui` (Angular 22) in finance-app. Keep API contracts in sync across backend, mobile and web (shared package or OpenAPI-generated types).

### Extensibility (ADR-005)

Verification contracts should accept optional context fields and pluggable validation policies so future phases (client authentication, mandatory location, pre-authorized visits) can be added without rewriting the core flow.

## Licensing

Source-available under a custom evaluation license (`LICENSE.md`, Spanish, binding; `LICENSE.en.md`, reference translation; update both together). Not open source: production or commercial use requires a contract with the owner.

- Every `package.json` (root and packages) has `"private": true` and `"license": "SEE LICENSE IN LICENSE.md"`; never publish packages to a public registry.
- Third-party dependencies keep their own licenses. Do not add copyleft or source-available dependencies (GPL, AGPL, LGPL in bundled code, SSPL, BUSL…) without asking: source code may be delivered to clients. `pnpm check:licenses` enforces the allow-list. Production dependencies accept only `build-tooling` exceptions: packages that compile an app and never reach what is delivered. `expo` declares its CLI, Metro and Babel as regular dependencies; each such exception is checked against the bundles (ADR-020 §6).
- External contributions are merged only after the contributor signs a rights-assignment agreement with the owner (LICENSE §7).
- No per-file license headers; the root license covers the repository.

## Quality & tooling

Vitest with fakes of ports for domain and CQRS handlers, plus integration and mobile flow tests; ESLint + typecheck; `dependency-cruiser` rules enforcing layer boundaries (`pnpm lint:arch`, ADR-009, on top of pnpm/project-reference isolation); injectable `Clock` port for every time-dependent rule; Docker for portability; structured logging with pino and a `correlationId` (ADR-017).

Formatting (in place): `.editorconfig` (UTF-8, LF, final newline, 2 spaces), `.gitattributes` (`eol=lf`), `.prettierrc.json` (print width 100, single quotes, trailing commas, Angular parser for `apps/admin-web` templates). `.prettierignore` excludes `docs/`, `CLAUDE.md`, the root READMEs and licenses: they are hand-formatted, do not run Prettier on them. Keep the three files consistent; Prettier is a root dev dependency (`pnpm format`).
