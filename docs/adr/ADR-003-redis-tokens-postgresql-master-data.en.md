# ADR-003: Hybrid architecture with Redis for ephemeral tokens and PostgreSQL for master data

> English translation of [ADR-003-redis-tokens-postgresql-master-data.es.md](ADR-003-redis-tokens-postgresql-master-data.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-04 · **Related:** HU-001 (RF-04, RF-07), RNF-RND-01, RNF-ESC-01

## Context

QR codes have a very short life (seconds) and require fast, atomic validation/consumption, while collaborator profiles and business rules require relational consistency. Native temporary tables in relational databases (such as Postgres or SQL Server) or queues like RabbitMQ do not work as a queryable store with per-token TTL.

## Decision

Use a **Redis**-protocol store (in the implementation, **Valkey**, [ADR-017](ADR-017-workspace-tooling-baseline.en.md)) to store temporary codes with `TTL` and atomic consumption, and **PostgreSQL** as the source of truth for identity master data and employment status.

## Consequences

Native expiration and low latency for ephemeral tokens without polluting transactional tables with constant rotations, at the cost of operating Redis as an additional component.
