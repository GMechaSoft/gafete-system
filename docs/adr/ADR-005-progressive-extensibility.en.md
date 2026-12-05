# ADR-005: Progressive extensibility for client authentication, location and authorized visits

> English translation of [ADR-005-progressive-extensibility.es.md](ADR-005-progressive-extensibility.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-04 · **Related:** HU-001 (RF-08), RNF-ARC-03

## Context

This first stage prioritizes low client friction, but stricter rules are expected in the future (client identity, location and authorized visit validation).

## Decision

Design verification flows and contracts to allow optional fields/context and extensible validation policies, so client authentication, location control and prior visit authorization can be added in later phases without breaking the current core.

## Consequences

The initial rollout is agile and low-friction, while keeping a clean path to tighten controls as the product evolves.
