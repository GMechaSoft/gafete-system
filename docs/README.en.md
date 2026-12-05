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
- **ADR statuses:** `Proposed` → `Accepted` → (`Superseded by ADR-NNN` | `Deprecated`). While no code relies on an ADR, it is edited in its own file and reflects the current decision (history stays in git). Once code depends on it, it is no longer rewritten: it is amended or superseded by a new one.
- **Requirements vs. decisions:** requirements state *what* must hold; the *how* and its rationale go into ADRs or `architecture/`.

## ADR index

| ADR | Title | Status |
| --- | --- | --- |
| [001](adr/ADR-001-mobile-app.en.md) | Unified mobile app: React Native + Expo Go, Android-only, platform ports | Accepted |
| [002](adr/ADR-002-collaborator-authentication-and-device-session.en.md) | Collaborator authentication: strong biometrics, foreground lock, single revocable device session | Accepted |
| [003](adr/ADR-003-redis-tokens-postgresql-master-data.en.md) | Redis for ephemeral tokens and PostgreSQL for master data | Accepted |
| [004](adr/ADR-004-two-tier-async-audit.en.md) | Two-tier asynchronous audit via RabbitMQ | Accepted |
| [005](adr/ADR-005-progressive-extensibility.en.md) | Progressive extensibility (clients, location, visits) | Accepted |
| [006](adr/ADR-006-domain-validation-sdk.en.md) | Domain validation SDK | Accepted |
| [007](adr/ADR-007-explicit-mapping-and-factories.en.md) | Explicit mappers and `create` / `reconstitute` factories | Accepted |
| [008](adr/ADR-008-error-taxonomy-and-http-mapping.en.md) | Error taxonomy and a single HTTP translation | Accepted |
| [009](adr/ADR-009-backend-architecture.en.md) | Backend architecture: pnpm monorepo, per-layer packages, two APIs in separate processes | Accepted |
| [010](adr/ADR-010-identifiers-and-qr-tokens.en.md) | UUIDv7 identifiers and opaque verification codes | Accepted |
| [011](adr/ADR-011-angular-admin-web.en.md) | Angular admin web interface | Accepted |
| [012](adr/ADR-012-initial-access-provisioning-port.en.md) | Initial access provisioning port | Accepted |
| [013](adr/ADR-013-passkey-second-factor-for-admin-web.en.md) | Passkey second factor for the web interface | Accepted |
| [014](adr/ADR-014-admin-setup-and-recovery-code.en.md) | Server code for the first Administrator and recovery | Accepted |
| [015](adr/ADR-015-admin-web-session.en.md) | Admin web session: HttpOnly cookie, server-side session and a capped "Keep me signed in" | Accepted |
| [016](adr/ADR-016-web-verification-and-manual-code.en.md) | Browser verification: lightweight React web app, embeddable via iframe, and a single configurable code | Accepted |
