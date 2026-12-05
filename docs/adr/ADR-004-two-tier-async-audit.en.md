# ADR-004: Decoupled two-tier audit via RabbitMQ (lightweight PostgreSQL + detailed specialized store)

> English translation of [ADR-004-two-tier-async-audit.es.md](ADR-004-two-tier-async-audit.es.md). The Spanish version is the source of truth.

**Status:** Accepted (as a lab/personal project architecture) · **Date:** 2026-12-04 · **Related:** HU-001 (RF-09), RNF-RND-01, RNF-ESC-01, RNF-MNT-01

## Context

Audit is not part of the critical validation path, QR rotations would grow enormously if audited, and the transactional database could be exposed to tampering or require different levels of detail and analytics.

## Decision

Publish auditable events asynchronously to **RabbitMQ** to write:

1. a **lightweight** record in **PostgreSQL** for fast queries, and
2. a **detailed** record (with metadata and optional location) in specialized systems such as **ClickHouse**, **Loki** or **S3**-like object storage,

correlated by an event identifier (`event_id`).

**Processing and publishing:**

- RabbitMQ is used only for auditing. Consumers run in a dedicated process (`apps/worker-audit`, [ADR-009](ADR-009-backend-architecture.en.md)), never in the APIs.
- Events are published **after commit**, with *publisher confirms* and a bounded in-memory retry, in the background. A RabbitMQ failure never blocks, delays or fails the business operation.
- Events dropped after the retries run out are recorded in a metric and in a structured log with their `event_id`, without sensitive data.
- There is no *transactional outbox* for now. It is the planned evolution if the measured loss stops being acceptable.

**Events originating in the mobile app** (local authentications and badge locks, RF-09):

- They happen only on the phone, so the public API exposes a batch ingestion endpoint (e.g. `POST /device-audit-events`), authenticated with the device credential. It is a layer outside the core: a dedicated application handler (`audit/` feature) validates the batch and publishes it with the same `AuditPublisher`; it does not go through the domain or change state. The worker records them in both tiers like any other event.
- **Closed types:** only types from a list are accepted (e.g. `LOCAL_AUTH_SUCCEEDED`, `LOCAL_AUTH_FAILED`, `BADGE_LOCKED` with reason `FOREGROUND` or `WINDOW_EXPIRED`). An unknown type or unexpected field is rejected with `400`.
- **The device claims, the server asserts:** collaborator and session come from the credential, never from the body. The server adds the reception time and the `device` origin; the time the phone claims is stored separately, as untrusted data.
- **Idempotency:** the app generates the `event_id` (UUIDv7) when the event happens; resending a batch does not duplicate records, because the worker discards `event_id`s already recorded.
- **Never blocks the person:** the app keeps events in a bounded local queue without sensitive data and sends them in the background when connectivity returns. Neither local authentication nor the badge waits for the upload. If the queue fills up, it drops the oldest and counts the drops.
- **Confirmed delivery:** here publishing *is* the operation, so the endpoint answers `202` once the broker confirms. If RabbitMQ does not confirm, it answers `503` and the app retries later; no event is lost on the server.
- Rate limit and maximum batch size per session (`429`, [ADR-008](ADR-008-error-taxonomy-and-http-mapping.en.md)).
- Client mode does not use this endpoint: verification is already audited server-side.

## Consequences

Client validation is not blocked, rotation noise is not recorded, resilience/traceability against possible tampering with the main DB is gained, and hands-on experimentation with different observability/analytics technologies is enabled.
