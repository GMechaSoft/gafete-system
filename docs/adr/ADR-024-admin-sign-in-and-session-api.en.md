# ADR-024: Sign-in and session API of the admin web app

> English translation of [ADR-024-admin-sign-in-and-session-api.es.md](ADR-024-admin-sign-in-and-session-api.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-28 · **Related:** RF-11, RF-12, CA-04, CA-31, CA-32, CA-33, CA-37, CA-55, CA-56, [ADR-008](ADR-008-error-taxonomy-and-http-mapping.en.md), [ADR-012](ADR-012-initial-access-provisioning-port.en.md), [ADR-013](ADR-013-passkey-second-factor-for-admin-web.en.md), [ADR-015](ADR-015-admin-web-session.en.md), [ADR-021](ADR-021-collaborator-onboarding.en.md), [ADR-023](ADR-023-chosen-passwords-sign-in-limits-and-setup-flow.en.md)

## Context

[ADR-013](ADR-013-passkey-second-factor-for-admin-web.en.md) and [ADR-015](ADR-015-admin-web-session.en.md) decide the two factors and the session, and [ADR-023](ADR-023-chosen-passwords-sign-in-limits-and-setup-flow.en.md) §2 the attempt limit. The steps, the first sign-in, the values of the limit and how each route is protected were still open.

## Decision

### 1. Sign-in in two steps

| Step | Route | What it does |
| --- | --- | --- |
| 1 | `POST /sign-in` | Checks username and password. Returns a `signInToken`, the WebAuthn options, whether the passkey is verified or registered (`passkeyAction`) and whether the password must change (`mustChangePassword`) |
| 2 | `POST /sign-in/passkey` | Receives the `signInToken`, the passkey's answer and, if requested, `newPassword`. Opens the session and sets the cookies |

- **There is no session until step 2 ends.** A user without a passkey registers it in that step, and one who signs in with a generated password changes it there. So there is no half-open session to restrict.
- The `signInToken` proves that the password was right: 32 random bytes, single use, 5 minutes of life. Valkey only holds its hash.
- Step 2 locks the account's row and repeats the checks. If meanwhile the account was disabled, its password changed, or whether it has passkeys changed, it answers `SIGN_IN_EXPIRED`. **Every use case that changes that data must lock the same row first** (`findByIdForUpdate`).
- The new password follows the policy of [ADR-023](ADR-023-chosen-passwords-sign-in-limits-and-setup-flow.en.md) §1 and cannot be the generated one. If it breaks the policy, it is corrected without repeating step 1. Changing it closes the account's other sessions.
- Unknown user, wrong or expired password, blank fields and account not enabled all answer the same: `401` `INVALID_CREDENTIALS`. For an unknown account a decoy hash is verified, so the response time does not give it away either.

### 2. Session

| Route | What it does |
| --- | --- |
| `GET /session` | Username and role of the session |
| `DELETE /session` · `DELETE /session/all` | Closes this session · closes all of the user's |
| `POST /session/reauthentication/passkey-options` · `POST /session/reauthentication` | Asks for the passkey again before a sensitive action |
| `POST /session/passkeys/passkey-options` · `POST /session/passkeys` | Registers another passkey |

- **Every route requires a session except those marked `@AllowAnonymous()`:** forgetting a decorator never exposes a route. A test walks the contract and fails if an open route that is not on its list appears.
- Revoking a session deletes its row. The account is read on every request, so disabling it or changing its role takes effect at once.
- The 30-day maximum applies to every session. With "Keep me signed in" there is no idle limit.
- **Registering another passkey is a sensitive action.** Otherwise a stolen cookie could register its own passkey and use it to pass reauthentication.
- Handlers of sensitive actions call `RecentPasskeyGate` next to the permission check ([ADR-021](ADR-021-collaborator-onboarding.en.md) §4).
- The XSRF token is derived from the session with HMAC. It is not stored, and an `XSRF-TOKEN` cookie planted by a third party is useless.

### 3. Attempt limit

| Variable | Default | Meaning |
| --- | --- | --- |
| `SIGN_IN_MAX_ACCOUNT_FAILURES` | 5 | Consecutive failures of an account before it has to wait |
| `SIGN_IN_MAX_IP_FAILURES` | 20 | The same for an address, which a whole office may share |
| `SIGN_IN_FIRST_WAIT_SECONDS` | 30 | First wait; it doubles with each further failure |
| `SIGN_IN_MAX_WAIT_SECONDS` | 900 | Longest wait |

- An attempt counts as failed **before** the password is checked, with an atomic script, and is taken back if the password was right. So many simultaneous attempts cannot get in before the first one is counted.
- An attempt during the wait is rejected without checking the password and does not lengthen it.
- The right password clears the account's failures, but the address only gets that attempt back: owning an account does not wipe the failures against others.
- Failures are forgotten after four times the longest wait (1 hour) without attempts. IPv6 addresses are grouped by /64 network. The username is stored as a hash, because people sometimes type their password there.

### 4. Answers

| Situation | Answer |
| --- | --- |
| Step 1 rejected, for any reason | `401` `INVALID_CREDENTIALS` |
| Must wait | `429` `SIGN_IN_ATTEMPTS_EXCEEDED` with `Retry-After` |
| Step 2 unknown, expired, used, or the account changed | `401` `SIGN_IN_EXPIRED` |
| Passkey rejected at sign-in | `401` `PASSKEY_REJECTED` |
| New password missing or invalid | `400` `ADMIN_USER_INVALID_NEW_PASSWORD` |
| New password that was not requested | `422` `PASSWORD_CHANGE_NOT_REQUIRED` |
| No active session | `401` `SESSION_REQUIRED` |
| No recent passkey for a sensitive action | `401` `REAUTHENTICATION_REQUIRED` |
| XSRF token missing or wrong | `403` `XSRF_TOKEN_REJECTED` |
| Within the session, passkey prompt expired or rejected | `422` `PASSKEY_CHALLENGE_EXPIRED` or `PASSKEY_REJECTED` |
| The passkey is already registered | `409` `ADMIN_USER_PASSKEY_TAKEN` |

Sign-ins, their failures, sign-outs, revocations, reauthentications, registered passkeys and password changes are audited. What someone typed in a failed attempt never is.

## Discarded alternatives

- **Opening a restricted session after the password** to register the passkey or change the password: every route would have to tell it from a full one.
- **A distinct answer for an expired password:** it would confirm that the password was right.
- **Counting only failures already checked:** hundreds of simultaneous attempts would get in before the first count.
- **Protecting routes one by one:** an oversight would leave a route open and nothing would fail.

## Consequences

- Someone who knows a username can make that account wait, up to 15 minutes each time, by failing on purpose. It is accepted because the admin API is only on the internal network and open sessions are not affected.
- A user whose generated password expired sees the same error as with a wrong one; Human Resources or an Administrator must regenerate it.
- Each request reads the session, the account and its passkeys from PostgreSQL. It can be cached if needed ([ADR-015](ADR-015-admin-web-session.en.md)).
- Without Valkey nobody can sign in; open sessions keep working.
