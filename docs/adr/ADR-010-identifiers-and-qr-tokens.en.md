# ADR-010: Entity identifiers (UUIDv7) and opaque verification codes

> English translation of [ADR-010-identifiers-and-qr-tokens.es.md](ADR-010-identifiers-and-qr-tokens.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-05 · **Related:** RNF-SEG-01, RNF-PRI-01, RF-04, RF-07, RF-13, ADR-003, [ADR-016](ADR-016-web-verification-and-manual-code.en.md), [reference-projects](../architecture/reference-projects.en.md) #10

## Context

- finance-app uses a `Guid` assigned by persistence (UUIDv7 on PostgreSQL): no collisions across sources, indexes well and does not leak volume.
- tareas-webapi uses integer `serial` ids: enumerable and revealing the size of the database.
- gafete-system's QR must not expose personal data or be guessable. A UUIDv7 embeds a timestamp and has less random entropy (74 bits): it works as an id, not as a secret.

## Decision

1. **Entities** (collaborator, audit events): UUIDv7, generated on persist (or by the application when the event needs an id before being published, e.g. `event_id`). Never auto-increment integers in the API.
2. **Verification code:** a single code per issuance, the same in the QR and in the typeable value. It is a bearer secret, not an identifier, generated with a CSPRNG (`crypto.randomInt` / `crypto.randomBytes`). Each company configures its format ([ADR-016](ADR-016-web-verification-and-manual-code.en.md) §4): short, alphanumeric and typeable (by default, 4 characters) or, with typing disabled, 32 bytes in base64url.
3. **Redis storage:** the key is `badge-code:<HMAC-SHA256(pepper, normalized code)>`, with a TTL equal to the rotation interval plus 5 s ([ADR-016](ADR-016-web-verification-and-manual-code.en.md) §5). The value holds only what is needed to resolve it (collaborator id, issued at, schema version). The *pepper* lives in the private configuration, never in Redis, so a Redis dump does not allow rebuilding valid codes even if they are short.
4. **Consumption:** the code is single-use (RF-07): `GETDEL` (or a Lua script if more than one field must be checked atomically). The client verification is a command, not a query.
5. The code is never written to logs or audit; if correlation is needed, a truncated hash is recorded.
6. **One valid code per collaborator (RF-04):** a `badge-current:<collaboratorId>` pointer holds the hash of the current code. Issuance, in an atomic Lua script, deletes the previous code's key, creates the new one with its TTL and updates the pointer; rotating or refreshing thus invalidates the previous code even if it has not expired. Another atomic operation, `revokeCurrent(collaboratorId)`, reads the pointer and deletes both the current code's key and the pointer itself; handlers that revoke the device session use it ([ADR-002](ADR-002-collaborator-authentication-and-device-session.en.md) §6).
7. **QR format** ([ADR-016](ADR-016-web-verification-and-manual-code.en.md)): the QR carries the code inside the verification web app's URL, in the fragment (`https://<domain>/v#<code>`), so it never reaches the server logs.

## Consequences

- Codes reveal nothing about the collaborator. How hard they are to guess depends on the format each company configures; the attempt limits in [ADR-016](ADR-016-web-verification-and-manual-code.en.md) §8 are mandatory.
- Computing one HMAC per issuance or verification is negligible compared with network latency.
- A QR holding the code and the URL prefix is low density and easy to scan, also with a webcam.
- A client scanning or typing right as the collaborator rotates or refreshes gets a rejection and must use the new code.
