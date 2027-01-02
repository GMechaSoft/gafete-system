# ADR-015: Admin web session: HttpOnly cookie, server-side session and a capped "Keep me signed in"

> English translation of [ADR-015-admin-web-session.es.md](ADR-015-admin-web-session.es.md). The Spanish version is the source of truth.

**Status:** Accepted, detailed by [ADR-024](ADR-024-admin-sign-in-and-session-api.en.md) · **Date:** 2026-12-04 · **Related:** RF-11, RF-12, RNF-SEG-03, [ADR-009](ADR-009-backend-architecture.en.md), [ADR-011](ADR-011-angular-admin-web.en.md), [ADR-013](ADR-013-passkey-second-factor-for-admin-web.en.md)

## Context

- After username, password and passkey ([ADR-013](ADR-013-passkey-second-factor-for-admin-web.en.md)), the browser needs a credential for the following requests. Whoever steals it acts as Human Resources or Administrator without going through the passkey.
- A token kept in `localStorage` or `sessionStorage` can be read by any script on the page: a single XSS is enough to take it. A self-contained JWT, moreover, cannot be revoked before it expires.
- The product owner wants a "Keep me signed in" option at sign-in, so users do not have to authenticate again every day.
- The web app is served by nginx, which proxies `/api/` to the admin API on the same origin ([ADR-011](ADR-011-angular-admin-web.en.md)).

## Decision

1. **Server-side session.** When the second factor completes, the backend creates a session in PostgreSQL (user, whether it was kept signed in, creation, last activity, absolute expiry, last passkey verification) and hands out a random 32-byte identifier. Only its hash is stored, as with QR tokens ([ADR-010](ADR-010-identifiers-and-qr-tokens.en.md)). Revoking the session deletes its row.
2. **Cookie, never storage reachable from JavaScript:** `__Host-session`, with `HttpOnly`, `Secure`, `SameSite=Strict` and `Path=/`. Angular neither sees nor handles the credential; no `localStorage`, `sessionStorage` or JWT in the browser.
3. **Lifetime:**

   | Option at sign-in | Cookie | The session ends |
   | --- | --- | --- |
   | Unchecked | Session cookie (no `Max-Age`) | When the browser closes or after **30 min** without activity |
   | "Keep me signed in" | Persistent | Lasts up to an absolute cap of **30 days** from sign-in |

   Values are suggested and configurable. Last activity is updated at most once per minute, so not every request writes.
4. **Re-authentication for sensitive actions:** creating or enabling Administrators, resetting passkeys, regenerating collaborator passwords, changing roles and registering another passkey of one's own require a passkey assertion from the last **5 min**. Without it, the API answers `401` with `code: REAUTHENTICATION_REQUIRED` and the web app asks for the passkey before retrying. A stolen cookie is not enough for those actions.
5. **Revocation:** signing out deletes the server-side session and the cookie. Disabling the account, resetting its passkeys, changing its role or changing its password revokes all its sessions. Users can close all their open sessions.
6. **Fixation and CSRF:** the identifier is issued anew once the second factor completes; one from before sign-in is never reused. On top of `SameSite=Strict`, state-changing requests require the double-submit XSRF token that Angular `HttpClient` handles natively (readable `XSRF-TOKEN` cookie and `X-XSRF-TOKEN` header).
7. Neither the session identifier nor its cookie is written to logs or audit. Sign-in and sign-out, re-authentications and revocations are auditable events (RF-09).

## Rejected alternatives

- **JWT in `localStorage`:** exposed to XSS and not revocable.
- **JWT in an HttpOnly cookie:** solves XSS, but cannot be revoked instantly (disabling an account must take effect immediately), and the revocation list would end up being a server-side session.
- **"Keep me signed in" with no expiry:** a stolen cookie, e.g. through malware on the computer, would work indefinitely.

## Consequences

- An XSS cannot take the credential away. It can act while the page is open, but it cannot perform sensitive actions without the user's passkey.
- Revocation is immediate, at the cost of reading the session on every request. It can be cached in Redis, invalidating the cache on revocation.
- `__Host-` cookies require HTTPS and serving the web app and the API on the same origin, which the nginx proxy already provides.
- Stealing the cookie with access to the computer is still possible within the 30-day cap. Once browsers broadly support it, binding the session to the device (*Device Bound Session Credentials*) will be evaluated.
