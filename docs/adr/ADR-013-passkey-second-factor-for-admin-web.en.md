# ADR-013: Passkey second factor for the admin web interface

> English translation of [ADR-013-passkey-second-factor-for-admin-web.es.md](ADR-013-passkey-second-factor-for-admin-web.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-04 · **Related:** RF-11, RF-12, ADR-011, RNF-SEG-03

## Context

- Human Resources and Administrator can onboard collaborators, regenerate passwords and suspend accounts: a compromised admin account allows issuing fake badges.
- Username and password alone are vulnerable to phishing and password reuse.
- Passkeys (WebAuthn / FIDO2) resist phishing (they are bound to the domain), expose no secrets to the server, and can be stored on Android, iOS, password managers or physical keys.

## Decision

1. Web sign-in is **username and password followed by a WebAuthn assertion** with mandatory user verification (`userVerification: 'required'`).
2. Passkey registration is mandatory on first sign-in (including the first-Administrator wizard), before any function. Several passkeys per user are allowed.
3. On the backend, a maintained WebAuthn library (e.g. `@simplewebauthn/server`) behind a `PasskeyVerifier` port; in Angular, its browser counterpart. For each passkey, PostgreSQL stores the credential id, public key, signature counter and transports; never private material.
4. The challenge is random, single-use and short-lived (same treatment as ephemeral tokens: Redis with TTL).
5. The RP ID is the web interface's domain; HTTPS is required (except `localhost` in development).

## Consequences

- Admin accounts resist phishing and password theft.
- Deployment needs a fixed domain and TLS; changing domain invalidates registered passkeys.
- If an Administrator loses all their passkeys, another Administrator resets them; if none has access left, the recovery in [ADR-014](ADR-014-admin-setup-and-recovery-code.en.md) is used.
- End-to-end tests need a virtual authenticator (e.g. the Chrome DevTools Protocol / Playwright one).
