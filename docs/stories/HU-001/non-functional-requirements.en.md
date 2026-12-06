# HU-001 · Non-functional requirements

> English translation of [non-functional-requirements.es.md](non-functional-requirements.es.md). The Spanish version is the source of truth. · Story: [README.en.md](README.en.md)

The NFRs from the original HU-001.1 and HU-001.2 documents were consolidated by category, merging those that stated the same thing. The [traceability table](#traceability-to-the-original-identifiers) at the end keeps the mapping to the previous identifiers.

## Security (SEG)

### RNF-SEG-01: Server as source of truth and ephemeral opaque QR

* Identity data shown to the client must always come from the backend, never from what the collaborator's device renders or manipulates.
* The QR only carries a short-lived ephemeral/opaque identifier, never personal data in clear text; the collaborator's identity is resolved on the backend and delivered to the client app after validating validity, consumption and active status.

### RNF-SEG-02: Strong biometrics and strict foreground lock

* Collaborator biometric authentication must require high-security hardware-backed credentials (rejecting 2D/weak face unlock) and run on entering or returning to the foreground, as well as when the continuous renewal window runs out.
* In the minimum deliverable only level 3 biometrics is accepted; without it Collaborator mode is unavailable. In a later iteration, Android will also accept the device lock credential with high complexity. The app does not manage its own PIN or pattern ([ADR-002](../../adr/ADR-002-collaborator-authentication-and-device-session.en.md)).

### RNF-SEG-03: Input validation, configuration and error handling

* All external input must be strictly validated (rejecting empty or whitespace-only strings, enforcing length limits and types), and critical environment variables must be validated at startup.
* Domain and validation errors must be translated into consistent error codes and formats through global filters, avoiding leaking internal stack traces or returning `500` for validation/business errors.
* CORS, authentication/authorization and interactive documentation exposure must be configured securely per environment.

### RNF-SEG-04: Separate public API and admin API

* The operations used by collaborators and clients (device sign-in, password change, QR issuance and verification) form the **public API**, meant to be exposed to the internet.
* The Human Resources and Administrator operations (collaborator and account management, first-Administrator wizard, recovery) form the **admin API**, meant to live only inside the company network.
* Each API is deployed as an independent process: the public one **does not contain** the admin routes (protecting them is not enough; they do not exist there) and the admin one can be published on another network, host or port without code changes.
* The network does not replace authentication: the admin API requires its own authentication and role authorization even inside the internal network (RF-11, RF-12).
* See [ADR-009](../../adr/ADR-009-backend-architecture.en.md).

### RNF-SEG-05: Protecting the verification code against guessing

* Verification always limits failed attempts per origin (with progressive blocking) and alerts when total failures spike; it answers identically to any rejection.
* Guessing resistance depends on the format each company configures (RF-13). The system warns at startup if the format is below the one recommended for production, and documents the risk of each format ([ADR-016](../../adr/ADR-016-web-verification-and-manual-code.en.md) §8).
* The server never stores the readable code, nor any value it could be recovered from without a secret kept outside that same store.
* See [ADR-016](../../adr/ADR-016-web-verification-and-manual-code.en.md).

## Privacy (PRI)

### RNF-PRI-01: Personal data (PII) minimization

* Only the minimal data needed to identify the collaborator during a visit must be exposed to the client.
* Location permission on the client is optional in this phase and must never prevent verification if not granted.

## Performance (RND)

### RNF-RND-01: Low latency and decoupled audit

* QR code issuance and validation must be resolved with low latency using Redis for ephemeral state.
* Audit publishing and writing (lightweight PostgreSQL and detailed stores via RabbitMQ) must happen asynchronously, without blocking or degrading the response to the client or the collaborator.

## Scalability (ESC)

### RNF-ESC-01: Data growth control

* The data and audit model must avoid exponential growth caused by queries or automatic periodic rotations, separating ephemeral state from auditable events.
* Ephemeral QR state must expire automatically in Redis, without inflating relational tables with every rotation.
* Audit stores must support sustained growth (partitioning/retention in PostgreSQL and object storage with immutable retention for the detailed audit).

## Architecture (ARC)

### RNF-ARC-01: Domain isolation and explicit mapping between layers

* The domain model must not import persistence libraries, web frameworks or brokers.
* Database entities must reside in infrastructure and be transformed to/from the domain through explicit mappers, preventing rehydration/persistence logic from altering the domain or vice versa.

### RNF-ARC-02: Use of a standard CQRS package

* The separation between commands, queries and events in the application layer must rely on an established CQRS package (avoiding building a custom bus or dispatcher from scratch).

### RNF-ARC-03: Extensibility of verification rules

* The architecture must clearly separate the business/validation core and the verification contracts, so that future rules (client authentication, authorized visits, location policies) can be added without rewriting the base flow.

### RNF-ARC-04: Mobile platform independence

* The minimum deliverable only runs and is tested on Android, but the mobile app reaches native capabilities (local authentication, secure storage, device security inspection) only through ports, so iOS is implemented by adding adapters, without changing screens, state machine or policies ([ADR-001](../../adr/ADR-001-mobile-app.en.md)).

### RNF-ARC-05: Several API layers over one application layer

* The two APIs (RNF-SEG-04) are distinct inbound adapters over the same commands, queries, domain and infrastructure. No business rule is duplicated in an API; if both need the same operation, both dispatch the same command.
* Adding another API later (for example, third-party integrations) must not require changes to the domain or application layers ([ADR-009](../../adr/ADR-009-backend-architecture.en.md)).

## Maintainability (MNT)

### RNF-MNT-01: Testability, observability and portability

* Domain logic and CQRS use cases must be highly testable in isolation through mocks/fakes of ports, complemented by integration and mobile flow tests.
* The system must have structured logging, event correlation (`event_id`) and portable configuration through environment variables and containers.

## User experience (UX)

### RNF-UX-01: Low client friction

* The client scanning flow must be fast, without login in this phase and without blocking if location permission is not granted.

## Traceability to the original identifiers

| Current identifier | Source in HU-001.1 | Source in HU-001.2 |
| --- | --- | --- |
| RNF-SEG-01 | RNF-01 | RNF-SEG-01 |
| RNF-SEG-02 | — | RNF-SEG-02 |
| RNF-SEG-03 | — | RNF-SEG-03 |
| RNF-PRI-01 | RNF-02 | RNF-UX-01 (privacy part) |
| RNF-RND-01 | RNF-03 | RNF-RND-01 |
| RNF-ESC-01 | RNF-04 | RNF-ESC-01 |
| RNF-ARC-01 | — | RNF-ARC-01 |
| RNF-ARC-02 | — | RNF-ARC-02 |
| RNF-ARC-03 | RNF-05 | — |
| RNF-ARC-04 | — (new) | — (new) |
| RNF-SEG-04 | — (new) | — (new) |
| RNF-SEG-05 | — (new) | — (new) |
| RNF-ARC-05 | — (new) | — (new) |
| RNF-MNT-01 | — | RNF-MNT-01 |
| RNF-UX-01 | — | RNF-UX-01 (friction part) |
