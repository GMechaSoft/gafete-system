# ADR-014: Server code for the first Administrator and Administrator recovery

> English translation of [ADR-014-admin-setup-and-recovery-code.es.md](ADR-014-admin-setup-and-recovery-code.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-04 · **Related:** RF-11, RF-12, [ADR-013](ADR-013-passkey-second-factor-for-admin-web.en.md)

## Context

- The first Administrator is created with a wizard, and nobody must be able to get ahead of the system's legitimate owner.
- If no Administrator can sign in (lost passkeys, an Administrator who disappears), there must be a way out that does not depend on Human Resources: if Human Resources could enable Administrators, it could create its own.
- That mechanism must not open a door to intruders. For the MVP a simple version is preferred, leaving hardening as a prerequisite for production.

## Decision

1. **Proof of server control:** the wizard and recovery require a *server code*, a secret defined in environment variables or in the server's private configuration. It is the same trust boundary already held by whoever administers the infrastructure. If it is not defined, neither the wizard nor recovery is available.
2. **Availability:**
   - The wizard exists only while there is no Administrator.
   - Recovery is **disabled by default** and is enabled through a configuration option when the application starts. While disabled, its routes respond `404`.
3. **Minimal recovery scope:** only enabling a pending Administrator account (enabling it generates its initial password, seen only by whoever uses recovery, [ADR-012](ADR-012-initial-access-provisioning-port.en.md) §5), or registering a new passkey for an Administrator who proves they know their password. It does not create users or change roles. Human Resources never enables Administrators.
4. The code is never included in HTTP responses or written to logs or audit.
5. **Audit in the MVP:** creating the first Administrator, enabling an Administrator through recovery and registering a passkey for one through recovery already produce an ordinary audit event ([ADR-004](ADR-004-two-tier-async-audit.en.md)), with the origin (`setup-wizard` or `recovery`), the affected Administrator and the IP, never the code. Failed attempts are only logged for now.
6. **Wizard concurrency:** "no Administrator exists" is checked inside the same transaction that creates the first one, serialized (a row lock on a single installation record, or an equivalent unique constraint). If two submissions arrive at once, only one creates the Administrator; the other gets `409` and the wizard is no longer available.
7. **Pending before production (blocking):**
   - persisted single use (the hash of a used code is stored and never accepted again);
   - short expiry (suggested: 30 minutes from startup);
   - attempt limit with temporary lockout;
   - minimum entropy (a weak value prevents startup) and constant-time comparison;
   - optionally, generating the code at startup with a CSPRNG and writing it once to the log at `WARN` level;
   - raising the events in point 5 to high severity, also auditing failed attempts and recovery activation, and a `WARN` line for each;
   - change control over the server configuration.

## Consequences

- Human Resources can prepare a new Administrator's account but not enable it, and an Administrator is never locked out without a way back.
- In this phase, whoever has access to the server configuration can create or enable an Administrator. That is acceptable for a lab in a controlled environment, not for production; point 7 blocks the move to production.
- Using recovery requires restarting the service to enable and disable it, which makes it deliberate and visible.
