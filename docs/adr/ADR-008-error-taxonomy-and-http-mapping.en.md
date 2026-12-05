# ADR-008: Framework-free error taxonomy and a single HTTP translation

> English translation of [ADR-008-error-taxonomy-and-http-mapping.es.md](ADR-008-error-taxonomy-and-http-mapping.es.md). The Spanish version is the source of truth.

**Status:** Accepted (open to revision as new cases appear) · **Date:** 2026-12-05 · **Related:** RNF-SEG-01, RNF-SEG-03, RF-07, [reference-projects](../architecture/reference-projects.en.md) #6

## Context

- finance-app has an `AppException` hierarchy (`NotFound`, `Conflict`, `Unauthorized`, validation) and a single middleware translating it to 404/409/401/400; any login failure returns the same message.
- tareas-webapi throws `NotFoundException` from `@nestjs/common` in the application layer (coupling application to HTTP) and a generic `Error` from the domain (→ `500`).
- In gafete-system, QR verification is a sensitive point: distinct responses for "unknown token", "expired token", "already consumed token" or "suspended collaborator" let an attacker probe the system.

## Decision

1. Hierarchy in `packages/domain/src/sdk/errors/` (domain) and `packages/application/src/sdk/errors/` (application), [ADR-009](ADR-009-backend-architecture.en.md), with no NestJS dependencies: base `DomainError` with a stable `code`; `DomainValidationError` (ADR-006), `NotFoundError`, `ConflictError`, `BusinessRuleViolationError`, `UnauthorizedError`; in the application, also `ForbiddenError` (authenticated but lacking the permission the use case requires: CA-20, CA-41, CA-45, CA-51) and `RateLimitExceededError` (carrying the remaining wait time; e.g. the RF-04 issuance limit, CA-29).
2. One global `ExceptionFilter` in `packages/http-common` translates: validation → `400`, business rule → `422`, not found → `404`, conflict → `409`, unauthenticated → `401`, forbidden → `403`, rate limit → `429` with a `Retry-After` header, anything else → `500` with a generic message and details only in the log (with `event_id` / correlation id).
3. Uniform error format (`application/problem+json`: `type`, `title`, `status`, `code`, `errors[]`, `correlationId`). No stack traces in the response.
4. **Badge verification:** every rejection cause (unknown, expired, consumed token; inactive collaborator) returns the **same** public response (e.g. `404` with `code: BADGE_NOT_VERIFIABLE`). The real cause goes only to the audit (RF-09).

## Consequences

- Handlers and domain are testable without NestJS and know nothing about HTTP codes.
- A single place owns the error contract; adding an error type requires updating the filter and its test.
- The client cannot tell why a verification failed; support relies on the audit and the `correlationId`.
