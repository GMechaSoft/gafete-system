# ADR-023: Chosen passwords, sign-in attempt limits and the first-Administrator wizard flow

> English translation of [ADR-023-chosen-passwords-sign-in-limits-and-setup-flow.es.md](ADR-023-chosen-passwords-sign-in-limits-and-setup-flow.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-28 · **Related:** RF-10, RF-11, RF-12, CA-04, CA-28, CA-34, CA-35, CA-36, RNF-SEG-03, [ADR-008](ADR-008-error-taxonomy-and-http-mapping.en.md), [ADR-012](ADR-012-initial-access-provisioning-port.en.md), [ADR-013](ADR-013-passkey-second-factor-for-admin-web.en.md), [ADR-014](ADR-014-admin-setup-and-recovery-code.en.md), [ADR-018](ADR-018-password-hashing-argon2id-node-crypto.en.md), [ADR-022](ADR-022-typeorm-persistence-and-integration-tests.en.md)

## Context

- CA-28 cites a password policy that no document defined. The first Administrator chooses theirs in the wizard, and the other users choose one when they replace the generated password.
- Only code verification had an attempt limit ([ADR-016](ADR-016-web-verification-and-manual-code.en.md)); sign-in had none.
- [ADR-014](ADR-014-admin-setup-and-recovery-code.en.md) decides who may use the wizard, but not how its steps are split: registering a passkey needs a server challenge before the account is created.

## Decision

### 1. Passwords chosen by the user

- Between **12 and 128 characters**, counted in code points after NFKC normalization, the form that is hashed ([ADR-018](ADR-018-password-hashing-argon2id-node-crypto.en.md) §1). Spaces are not trimmed.
- No composition rules (upper case, digits, symbols).
- **Common passwords** are rejected, ignoring case, with the code `COMMON_PASSWORD`. The list ships inside `@adapters/security`, behind the `CommonPasswordChecker` port: those of 12 or more characters among the NCSC's 100,000 most used, published by SecLists (MIT license). The password never leaves the process.
- It does not apply to generated passwords ([ADR-012](ADR-012-initial-access-provisioning-port.en.md)).

### 2. Sign-in attempt limit

- Failures are counted **per account and per IP** in Valkey. Past the limit, each new failure lengthens the wait, and meanwhile the answer is `429` with `Retry-After`.
- **There is never a permanent lockout:** with one, anybody could lock another person out by failing on purpose.
- The answer is the same whether or not the user exists (CA-04).
- It applies to the admin web and the app. The values are configurable and are set when sign-in is implemented. It does not cover the server code, whose limit is still pending ([ADR-014](ADR-014-admin-setup-and-recovery-code.en.md) §7).

### 3. Wizard flow

| Step | Admin API route | What it does |
| --- | --- | --- |
| Availability | `GET /setup/status` | Tells whether there is a server code and no Administrator exists |
| 1 | `POST /setup/first-administrator/passkey-options` | Checks the code and the data, and returns the WebAuthn options and a `registrationId`. It creates no account |
| 2 | `POST /setup/first-administrator` | Receives the data again with the browser's answer, verifies the passkey and creates the enabled Administrator |

- The challenge is kept in Valkey for 5 minutes, bound to the username, and consumed with `GETDEL`. The password is not stored between the two steps: the browser sends it again.
- **Concurrency:** step 2 inserts the only row of the `installation` table in the same transaction that creates the account. The primary key serializes simultaneous submissions: only one commits.
- The wizard opens no session: afterwards the Administrator signs in the normal way.

| Situation | Answer |
| --- | --- |
| No server code configured | `404` `SETUP_UNAVAILABLE` |
| An Administrator exists, or another wizard finished first | `409` `SETUP_ALREADY_COMPLETED` |
| Wrong server code | `403` `SERVER_CODE_REJECTED` |
| Passkey registration unknown, expired, used or for another username | `422` `PASSKEY_REGISTRATION_EXPIRED` |
| Passkey answer that cannot be verified | `422` `PASSKEY_REGISTRATION_REJECTED` |

### 4. Configuration

- `ADMIN_WEB_ORIGIN`: origin of the admin web; its domain is the RP ID ([ADR-013](ADR-013-passkey-second-factor-for-admin-web.en.md) §5). `SERVER_CODE`: server code, optional.
- `TRUSTED_PROXY_HOPS`: how many reverse proxies stand in front of the API, to get the client's IP. It defaults to 0 and `X-Forwarded-For` is ignored, so nobody can forge it.
- `TIME_ZONE`: time zone of the deployment (`Clock.timeZone`). Defaults to `UTC`.
- Migrations are applied with `pnpm db:migrate`, an explicit deployment step; no process migrates at startup.

## Discarded alternatives

- **Composition rules:** they push people to predictable patterns and do not stop common passwords.
- **Querying an external service of leaked passwords:** the admin API lives on an internal network, and account creation would gain an external dependency.
- **Locking the account after several failures:** it lets anyone deny access to another person.
- **Keeping the wizard's data on the server between steps:** it would leave a password hash in Valkey for no need.
- **Counting Administrators before inserting:** two simultaneous submissions would both pass the check.

## Consequences

- The list of common passwords is updated by hand, with a new version of the software.
- Someone who takes more than 5 minutes to register the passkey repeats step 1.
- If step 2 fails after the passkey was registered, the device keeps a passkey the server does not know. It is harmless and can be deleted.
- Behind nginx, `TRUSTED_PROXY_HOPS=1` must be set; otherwise the audit and the limits see the proxy's IP.
