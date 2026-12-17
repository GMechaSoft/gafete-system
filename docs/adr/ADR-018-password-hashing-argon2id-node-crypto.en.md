# ADR-018: Password hashing with Argon2id from `node:crypto`, on the latest stable Node release

> English translation of [ADR-018-password-hashing-argon2id-node-crypto.es.md](ADR-018-password-hashing-argon2id-node-crypto.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-06 · **Related:** RF-11, RF-12, [ADR-002](ADR-002-collaborator-authentication-and-device-session.en.md), [ADR-009](ADR-009-backend-architecture.en.md), [ADR-012](ADR-012-initial-access-provisioning-port.en.md), [ADR-013](ADR-013-passkey-second-factor-for-admin-web.en.md), [ADR-017](ADR-017-workspace-tooling-baseline.en.md) (amends its §1), [ADR-021](ADR-021-collaborator-onboarding.en.md)

## Context

- Collaborators ([ADR-002](ADR-002-collaborator-authentication-and-device-session.en.md)) and admin accounts ([ADR-013](ADR-013-passkey-second-factor-for-admin-web.en.md)) sign in with a password. Both generated initial passwords ([ADR-012](ADR-012-initial-access-provisioning-port.en.md)) and the ones each user chooses are stored only as a hash.
- `@adapters/security` implements that hash ([ADR-009](ADR-009-backend-architecture.en.md) §4), but no ADR set the algorithm or the library.
- Node ships Argon2 in `node:crypto` (`crypto.argon2`, since 24.7) with no native dependencies. The Node 26 documentation does not mark it as experimental: it inherits the module's stability (*Stable*).
- Third-party Argon2 libraries ship native binaries with install scripts. bcrypt truncates the password to 72 bytes and holds up worse against specialized hardware.
- The decision is to work with the latest stable Node release. At this date that is 26, the active LTS; 27 only has alpha releases.

## Decision

### 1. Algorithm and parameters

- **Argon2id** with `crypto.argon2` from `node:crypto`, in its asynchronous form: it runs on the libuv threadpool and does not block the event loop. `argon2Sync` is not used while serving a request.
- Default parameters, OWASP's minimum recommendation for Argon2id: 19 MiB of memory (`memory: 19456`, in 1 KiB blocks), 2 passes, parallelism 1, a 16-byte random salt (`nonce`) and a 32-byte hash. Each deployment may raise them.
- The hash is stored in PHC format (`$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>`), with the parameters next to the result. An old hash can therefore be verified after the parameters are raised, and the password is rehashed with the new ones on the next successful sign-in.
- Comparison is constant-time (`crypto.timingSafeEqual`).
- The password is normalized to Unicode NFKC before hashing, so the same password typed on different keyboards matches.
- On verification, a malformed hash, or one with parameters outside set bounds (memory, passes, lengths), never matches, so a tampered row cannot trigger an excessive computation.
- No pepper in the MVP.
- The `PasswordHasher` port lives in `@core/application` and its adapter, `Argon2idPasswordHasher`, in `@adapters/security`. They arrived with collaborator onboarding ([ADR-021](ADR-021-collaborator-onboarding.en.md)).

### 2. Node version

- Node is pinned per project in `devEngines.runtime` of the root `package.json` (`26.14.0`, `onFail: download`). pnpm downloads that version and runs every script with it, whatever Node the machine has installed. `.nvmrc` and the `node:26-alpine` images follow the same major version.
- `engines.node: >=26.0.0`: Node 24 is no longer supported. `@types/node` follows the pinned version.
- Updates within 26 are made with `pnpm runtime set node 26`. A new major version is adopted once it reaches LTS.
- This replaces the Node.js row of [ADR-017](ADR-017-workspace-tooling-baseline.en.md) §1.

## Rejected alternatives

- **`argon2` or `@node-rs/argon2`:** native or prebuilt binaries with install scripts, which pnpm's policy blocks. They also widen the supply chain for something Node already ships.
- **bcrypt:** truncates at 72 bytes and holds up worse against GPU attacks.
- **scrypt from `node:crypto`:** valid, but OWASP prefers Argon2id.
- **Pepper (the `secret` parameter):** it would protect the hashes if the database leaked without the secret, but it means guarding and rotating another key. To be reassessed later.
- **Keeping Node 24 as the minimum:** it would mean testing two versions and delay using the latest stable release.

## Consequences

- Password hashing adds no dependency.
- Each verification takes about 19 MiB while it runs. How many run at once is bounded by the libuv threadpool size (`UV_THREADPOOL_SIZE`, 4 by default), which is sized at deployment.
- `npm` and `npx` under a global Node other than 26 fail in the repository (`EBADDEVENGINES`); use `pnpm exec`.
