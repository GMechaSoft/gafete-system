# gafete-system documentation

> English translation of [README.es.md](README.es.md). The Spanish version is the source of truth.

Verifiable digital badge system (personal lab): unified Client/Collaborator mobile app, admin web interface (Angular) and NestJS backend.

## Map

| Folder | Contents |
| --- | --- |
| [`stories/`](stories/) | User stories. Each story is a `HU-NNN/` folder with its summary (`README`), functional and non-functional requirements. |
| [`architecture/`](architecture/) | Target system architecture and cross-cutting technical discussions (e.g. analysis of reference projects). |
| [`adr/`](adr/) | Architecture Decision Records, one per file: `ADR-NNN-<slug>`. |

## Conventions

- **Bilingual:** every document exists as `<name>.es.md` (source of truth) and `<name>.en.md` (translation). They are updated together.
- **Language-neutral identifiers:** `HU-NNN`, `RF-NN`, `RNF-<CAT>-NN` and `ADR-NNN` are the same in both versions, so they can be cited in code, tests and commits.
- **NFR categories:** `SEG` security, `PRI` privacy, `RND` performance, `ESC` scalability, `ARC` architecture, `MNT` maintainability, `UX` user experience.
- **ADR statuses:** `Proposed` → `Accepted` → (`Superseded by ADR-NNN` | `Deprecated`). An accepted ADR is not rewritten: it is superseded by a new one.
- **Requirements vs. decisions:** requirements state *what* must hold; the *how* and its rationale go into ADRs or `architecture/`.

## ADR index

| ADR | Title | Status |
| --- | --- | --- |
| [001](adr/ADR-001-unified-mobile-app.en.md) | Unified mobile application with role selection | Accepted |
| [002](adr/ADR-002-strong-biometrics-and-renewal-window.en.md) | Strong biometrics, foreground lock and renewal limit | Accepted (amended by 011) |
| [003](adr/ADR-003-redis-tokens-postgresql-master-data.en.md) | Redis for ephemeral tokens and PostgreSQL for master data | Accepted |
| [004](adr/ADR-004-two-tier-async-audit.en.md) | Two-tier asynchronous audit via RabbitMQ | Accepted |
| [005](adr/ADR-005-progressive-extensibility.en.md) | Progressive extensibility (clients, location, visits) | Accepted |
| [006](adr/ADR-006-domain-validation-sdk.en.md) | Domain validation SDK | Proposed |
| [007](adr/ADR-007-explicit-mapping-and-factories.en.md) | Explicit mappers and `create` / `reconstitute` factories | Proposed |
| [008](adr/ADR-008-error-taxonomy-and-http-mapping.en.md) | Error taxonomy and single HTTP translation | Proposed |
| [009](adr/ADR-009-shared-kernel-and-architecture-tests.en.md) | Shared kernel and tool-enforced boundaries | Proposed |
| [010](adr/ADR-010-identifiers-and-qr-tokens.en.md) | UUIDv7 identifiers and opaque QR tokens | Proposed |
| [011](adr/ADR-011-persistent-device-session-and-device-credential.en.md) | Persistent session and device credential as an alternative (amends 002) | Accepted (amended by 013 and 017) |
| [012](adr/ADR-012-angular-admin-web.en.md) | Angular admin web interface | Accepted |
| [013](adr/ADR-013-android-first-with-platform-ports.en.md) | Android-only deliverable, platform ports and local authentication policy (amends 011) | Accepted (amended by 015) |
| [014](adr/ADR-014-initial-access-provisioning-port.en.md) | Initial access provisioning port | Accepted |
| [015](adr/ADR-015-android-mvp-strong-biometrics-only.en.md) | Android in the minimum deliverable: level 3 biometrics only (amends 013) | Accepted |
| [016](adr/ADR-016-passkey-second-factor-for-admin-web.en.md) | Passkey second factor for the admin web interface | Accepted (extended by 017) |
| [017](adr/ADR-017-single-device-session-and-mobile-passkeys.en.md) | Single, revocable device session and passkeys on mobile (amends 011) | Accepted (amended by 018) |
| [018](adr/ADR-018-expo-go-mobile-toolchain.en.md) | React Native + Expo; minimum deliverable limited to Expo Go (amends 017) | Accepted |
| [019](adr/ADR-019-admin-setup-and-recovery-code.en.md) | Server code for the first Administrator and recovery | Accepted (amended by 020) |
| [020](adr/ADR-020-server-code-hardening-deferred.en.md) | Minimal server code; hardening before production (amends 019) | Accepted |
| [021](adr/ADR-021-separate-public-and-admin-apis.en.md) | Public API and admin API as separate processes over the same application layer | Accepted |
