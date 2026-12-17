# ADR-021: Collaborator onboarding: data, initial credential and authorization in the application layer

> English translation of [ADR-021-collaborator-onboarding.es.md](ADR-021-collaborator-onboarding.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-06 · **Related:** RF-07, RF-10, RF-11, CA-19, CA-20, CA-21, CA-28, CA-31, CA-63, RNF-SEG-03, RNF-PRI-01, [ADR-006](ADR-006-domain-validation-sdk.en.md), [ADR-007](ADR-007-explicit-mapping-and-factories.en.md), [ADR-008](ADR-008-error-taxonomy-and-http-mapping.en.md), [ADR-009](ADR-009-backend-architecture.en.md), [ADR-010](ADR-010-identifiers-and-qr-tokens.en.md), [ADR-012](ADR-012-initial-access-provisioning-port.en.md), [ADR-015](ADR-015-admin-web-session.en.md), [ADR-018](ADR-018-password-hashing-argon2id-node-crypto.en.md), [ADR-022](ADR-022-typeorm-persistence-and-integration-tests.en.md)

## Context

- RF-11 requires onboarding with a mandatory corporate email and a random initial password, but it did not set the collaborator's other data, nor what the "username" for the mobile app sign-in is (RF-10).
- The badge and the verified record show "photo, name, surname and minimal data" (RF-04, RF-06). No ADR decides where the photo is stored or how it is uploaded.
- Only an Administrator or Human Resources – Manager may onboard (CA-19, CA-20). Admin authentication ([ADR-013](ADR-013-passkey-second-factor-for-admin-web.en.md), [ADR-015](ADR-015-admin-web-session.en.md)) does not exist yet. Besides, some permissions depend on the target of the action ("Human Resources never enables Administrators"), which an HTTP guard cannot see.
- Node 26 ships `crypto.randomUUIDv7()` and `Temporal`.

## Decision

### 1. Collaborator data

Every field is mandatory (product owner's answer, 2026-12-06):

| Field | Rules | Stored |
| --- | --- | --- |
| Username | Chosen by Human Resources; independent of the email. 3–32 characters: ASCII letters and digits, optionally joined by a single `.`, `-` or `_`. | Lower case |
| Given names | 1–100 characters. | As entered, normalized |
| Family names | 1–100 characters. | As entered, normalized |
| Corporate email | Up to 254 characters, shaped `local@domain.tld`. The HTTP edge will also apply a full email validator. | Lower case |
| Employee number | 1–32 characters: ASCII letters and digits, optionally joined by a single hyphen. | Upper case |
| Job title | 1–100 characters. | As entered, normalized |

- **Normalization:** Unicode NFC, no leading or trailing spaces, every run of whitespace collapsed to one space. Lengths count code points, like PostgreSQL's `varchar(n)`. An empty field reports a single issue (`NOT_BLANK`), not the length and format ones as well.
- **Unique:** the username, the email and the employee number. Since they are stored in a single case, uniqueness ignores case (CA-63).
- **Status:** `ACTIVE` on onboarding; later `SUSPENDED` or `RETIRED` (RF-07).
- Limits and formats are domain constants (`CollaboratorLimits`, `CollaboratorFormats`) that `@core/application` re-exports for the API DTOs ([ADR-006](ADR-006-domain-validation-sdk.en.md), [ADR-009](ADR-009-backend-architecture.en.md) §5).
- **The photo is out of this ADR.** Its storage, formats and upload are decided in an ADR of its own, before the verification use case, which needs it.

### 2. Credential

- The `Collaborator` aggregate holds its credential: a `PasswordCredential` with the hash ([ADR-018](ADR-018-password-hashing-argon2id-node-crypto.en.md)), the must-change flag and the expiry. `PasswordCredential` lives in the domain's `sdk/` because admin accounts follow the same rules (RF-11).
- A generated password expires when the day after its issue starts, in the deployment's time zone (`Clock.timeZone`): it works while `now < expiry`. The calculation uses `Temporal`, which handles 23- and 25-hour days and days that do not start at 00:00 because of a clock change.

### 3. Identifiers

The application generates the UUIDv7 with Node's `crypto.randomUUIDv7()`, behind the `IdGenerator` port, before storing or publishing. The aggregate is born with its id ([ADR-010](ADR-010-identifiers-and-qr-tokens.en.md) §1).

### 4. Authorization in the application layer

- Every admin command carries its actor (`AdministrativeActor`: user id and role). The HTTP layer builds it from the server-side session ([ADR-015](ADR-015-admin-web-session.en.md)), never from the request body.
- The RF-11 permission table lives in the domain (`AdministrativeRoles`, `AdministrativePermissions`, `hasPermission`). Each handler checks it before any effect with `assertAdministrativePermission`, which throws `ForbiddenError` (`403`, [ADR-008](ADR-008-error-taxonomy-and-http-mapping.en.md)). A role missing from the table has no permission.
- The HTTP layer only authenticates (`401`). Rules that depend on the target of the action are decided by the application and the domain.
- Roles, permissions and the actor live in `src/authorization/` of the domain and the application, outside the feature folders, because every admin feature uses them ([ADR-009](ADR-009-backend-architecture.en.md) §8). For the same reason, the `AuditPublisher` port moves to the application's `src/sdk/ports/`, next to `UnitOfWork`.

### 5. Onboarding flow (`OnboardCollaboratorHandler`)

1. Check the `ONBOARD_COLLABORATOR` permission.
2. Ask for the initial access (`InitialAccessProvisioner.issue()`, [ADR-012](ADR-012-initial-access-provisioning-port.en.md)): the temporary password and its hash. It runs before the transaction opens because hashing takes tens of milliseconds.
3. `Collaborator.create()` normalizes and validates every field and throws a `DomainValidationError` with all the issues (CA-21).
4. Store it inside `UnitOfWork.run`. The database decides uniqueness ([ADR-022](ADR-022-typeorm-persistence-and-integration-tests.en.md) §2), translated into a `ConflictError` (`409`) naming the repeated value (`COLLABORATOR_USERNAME_TAKEN`, `COLLABORATOR_CORPORATE_EMAIL_TAKEN`, `COLLABORATOR_EMPLOYEE_NUMBER_TAKEN`).
5. After commit, publish `COLLABORATOR_ONBOARDED` with its `event_id`, the collaborator's id and the actor's id. Never the password (CA-19).
6. Return the id, the username and the temporary password, shown only this once.

### 6. No endpoint until admin authentication exists

The use case, its persistence and its tests arrive now. The `apps/admin-api` endpoint arrives with admin authentication ([ADR-013](ADR-013-passkey-second-factor-for-admin-web.en.md), [ADR-015](ADR-015-admin-web-session.en.md)). That way no admin route exists without authentication, not even in development.

## Rejected alternatives

- **Corporate email as the username:** changing the email would also change the username the collaborator signs in with.
- **Employee number as the username:** it is the company's administrative data, not a credential chosen to sign in.
- **UUIDv7 generated by PostgreSQL on insert:** the aggregate would have no id until the `INSERT`, on which the audit event and the response would then depend.
- **Authorization in HTTP guards only:** they cannot see the target of the action, and the handlers would be unprotected if another entry point dispatched them.
- **Checking uniqueness with a query before inserting:** two concurrent onboardings would both pass the check.

## Consequences

- Onboarding is tested end to end with port fakes and against PostgreSQL, but it cannot be invoked from the web yet.
- The rules of the collaborator's data live in one place, and the API DTOs will reuse them.
- The permission table grows with each admin use case.
- The hash is computed before validation, so an invalid onboarding spends one Argon2id computation. That is acceptable for an internal API with few onboardings.
