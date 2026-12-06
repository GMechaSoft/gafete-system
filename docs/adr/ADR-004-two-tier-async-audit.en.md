# ADR-004: Decoupled two-tier audit via RabbitMQ (lightweight database + immutable S3 archive)

> English translation of [ADR-004-two-tier-async-audit.es.md](ADR-004-two-tier-async-audit.es.md). The Spanish version is the source of truth.

**Status:** Accepted (as a lab/personal project architecture) · **Date:** 2026-12-06 · **Related:** HU-001 (RF-09), RNF-RND-01, RNF-ESC-01, RNF-MNT-01, RNF-PRI-01, [ADR-003](ADR-003-redis-tokens-postgresql-master-data.en.md), [ADR-009](ADR-009-backend-architecture.en.md), [ADR-017](ADR-017-workspace-tooling-baseline.en.md)

## Context

- Audit is not part of the critical validation path, and QR rotations would grow enormously if audited.
- Anyone able to write to the transactional database could alter or delete audit records that live only there.
- The admin web app will need to query the audit history (out of HU-001's scope), which requires a queryable store.
- MinIO Community, the best-known self-hosted S3 server, stopped being maintained in 2026: the code must not depend on a specific S3 server.

## Decision

Publish auditable events asynchronously to **RabbitMQ**. A dedicated process records them in two tiers, correlated by the same event identifier (`event_id`):

| Tier | Purpose | Where | Ports (`@core/application`) | Adapter |
| --- | --- | --- | --- | --- |
| **Lightweight** | Fast queries and, later, the admin web app's query forms | Relational database (PostgreSQL, [ADR-003](ADR-003-redis-tokens-postgresql-master-data.en.md)) | `AuditLogWriter` (write) and `AuditLogReader` (read) | `@adapters/persistence-typeorm-base`, engine-agnostic |
| **Detailed and immutable** | Proof of what happened against tampering with the transactional database, with metadata and optional location | S3-compatible object storage with **Object Lock** | `AuditArchive` | `@adapters/audit-archive-s3` (`@aws-sdk/client-s3`) |

**Lightweight tier:**

- A summary table (type, `event_id`, actor, subject, outcome, date) with a unique `event_id`. The adapter uses portable column types; PostgreSQL-specific partitioning and retention (RNF-ESC-01) go in the `persistence-typeorm-postgres` migrations, without changing the ports.
- Reading happens only through `AuditLogReader`, with paginated, filtered queries. Querying the history from the admin web app is out of HU-001's scope; the port is reserved for then.

**Detailed and immutable tier:**

- One JSON object per event, keyed by date and `event_id` (e.g. `audit/<yyyy>/<mm>/<dd>/<event_id>.json`).
- The bucket is created with versioning and Object Lock, and each object is written with **compliance**-mode retention, with a period configurable per deployment. While the period lasts nobody can delete or overwrite it, not even the store's administrator account.
- The worker's credentials only allow writing and reading objects; never deleting them or changing the bucket configuration.
- The code uses only the standard S3 API, so each company can use AWS S3 or any compatible store that supports Object Lock. The S3 server for the local development environment is chosen when the adapter is implemented.

**Processing and publishing:**

- RabbitMQ is used only for auditing. Consumers run in a dedicated process (`apps/worker-audit`, [ADR-009](ADR-009-backend-architecture.en.md)), never in the APIs.
- Events are published **after commit**, with *publisher confirms* and a bounded in-memory retry, in the background. A RabbitMQ failure never blocks, delays or fails the business operation.
- Events dropped after the retries run out are recorded in a metric and in a structured log with their `event_id`, without sensitive data.
- There is no *transactional outbox* for now. It is the planned evolution if the measured loss stops being acceptable.
- The worker writes the two tiers separately and idempotently by `event_id`: in the database, the unique constraint discards duplicates; in the archive, a conditional write (`If-None-Match: *`) prevents creating a second version of the same object. It acknowledges the message (`ack`) only once both tiers are recorded; when retries run out, the message goes to a dead-letter queue for reprocessing, without being lost.

**Events originating in the mobile app** (local authentications and badge locks, RF-09):

- They happen only on the phone, so the public API exposes a batch ingestion endpoint (e.g. `POST /device-audit-events`), authenticated with the device credential. It is a layer outside the core: a dedicated application handler (`audit/` feature) validates the batch and publishes it with the same `AuditPublisher`; it does not go through the domain or change state. The worker records them in both tiers like any other event.
- **Closed types:** only types from a list are accepted (e.g. `LOCAL_AUTH_SUCCEEDED`, `LOCAL_AUTH_FAILED`, `BADGE_LOCKED` with reason `FOREGROUND` or `WINDOW_EXPIRED`). An unknown type or unexpected field is rejected with `400`.
- **The device claims, the server asserts:** collaborator and session come from the credential, never from the body. The server adds the reception time and the `device` origin; the time the phone claims is stored separately, as untrusted data.
- **Idempotency:** the app generates the `event_id` (UUIDv7) when the event happens; resending a batch does not duplicate records, because the worker discards `event_id`s already recorded.
- **Never blocks the person:** the app keeps events in a bounded local queue without sensitive data and sends them in the background when connectivity returns. Neither local authentication nor the badge waits for the upload. If the queue fills up, it drops the oldest and counts the drops.
- **Confirmed delivery:** here publishing *is* the operation, so the endpoint answers `202` once the broker confirms. If RabbitMQ does not confirm, it answers `503` and the app retries later; no event is lost on the server.
- Rate limit and maximum batch size per session (`429`, [ADR-008](ADR-008-error-taxonomy-and-http-mapping.en.md)).
- Client mode does not use this endpoint: verification is already audited server-side.

## Rejected alternatives

- **ClickHouse or Loki for the detailed tier:** good for analytics and logs, but they do not guarantee a record cannot be deleted, and they would add another component to operate.
- **Depending on MinIO (its server or its own SDK):** its Community edition is no longer maintained. The standard S3 API leaves the server choice open.
- **Only a hash chain in the database:** it detects tampering but does not prevent it. It can be added later as a complement.

## Consequences

- Client validation is not blocked and rotation noise is not recorded.
- The detailed audit cannot be altered or deleted from the transactional database, nor from the object store itself, while retention lasts.
- The admin web app's queries depend on a port, not on the database engine.
- There are two audit stores to operate. In compliance mode the retention of an object already written cannot be shortened, so the period must be chosen carefully, and development uses short periods.
- The optional location is personal data and stays immutably stored for the whole period: each company must set a period compatible with its privacy policy (RNF-PRI-01).
