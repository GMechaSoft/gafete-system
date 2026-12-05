# ADR-011: Angular admin web interface

> English translation of [ADR-011-angular-admin-web.es.md](ADR-011-angular-admin-web.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-04 · **Related:** RF-11, RF-12, [ADR-001](ADR-001-mobile-app.en.md), [ADR-009](ADR-009-backend-architecture.en.md), [ADR-013](ADR-013-passkey-second-factor-for-admin-web.en.md), [ADR-015](ADR-015-admin-web-session.en.md), [reference-projects](../architecture/reference-projects.en.md) #13

## Context

- Human Resources and Administrator manage collaborators (RF-11); this is desk work, unlike the field use of the mobile app.
- The unified mobile app (ADR-001) is meant for Client and Collaborator; putting administration there would mix permissions and screens of a different nature.
- finance-app already has an Angular interface (Angular 22, Vitest, Docker image with nginx proxying `/api/` to the API) that serves as a baseline.

## Decision

1. A separate web application, **Angular 21 or later** (the latest stable when the project is created), for Human Resources and Administrator.
2. It consumes the admin API, reachable only from the internal network ([ADR-009](ADR-009-backend-architecture.en.md)). Role authorization is enforced **in the backend**; the interface only hides what the role cannot use.
3. It is deployed as an nginx container that serves the build and proxies `/api/`, following finance-app's pattern.
4. Contracts (API DTOs) are kept in sync across backend, mobile app and web.

## Consequences

- Contracts are shared through the `@gafete/contracts` package, generated from OpenAPI ([ADR-009](ADR-009-backend-architecture.en.md)).
- The mobile app carries no admin code or permissions.
- One more frontend stack to maintain (Angular besides React Native), acceptable because the project is a lab and the baseline already exists in finance-app.
