# Digital Badge (Gafete Digital)

> English translation of [README.md](README.md). The Spanish version is the source of truth.

**Staff identity verification in seconds, with data that comes from your company's own records.**

![Gafete Digital verification flow (labels in Spanish): the collaborator confirms their identity with a fingerprint, the client scans or types the code, and the system shows the official record with a reminder to compare the photo](docs/assets/verification-flow.es.png)

> **Project status:** in development. Requirements and architecture are defined ([technical documentation](#technical-documentation)); the software is being built.

## Who is really at your door?

A plastic badge does not prove that its holder still works for your company. It can be lent, copied, forged or kept after leaving.

Your clients need to confirm who is visiting them in seconds, without paperwork. **Gafete Digital** answers with data taken from your own records at the moment of the visit.

## How it works

The badge lives on the collaborator's phone, and every verification is checked against your company's records.

1. **The collaborator confirms their identity.** They open the badge with their fingerprint; the app shows their photo, their details and a temporary code (QR and text).
2. **The client verifies at reception.** They scan the QR or type the code, with the app or from any browser, without signing up.
3. **The system shows the official record.** The server validates the code against the database and returns the photo and details of the active collaborator.

Whoever receives the visit compares the photo on screen with the person in front of them. The screen itself reminds them to.

## What your company gains

| Concern | How Gafete Digital handles it |
| --- | --- |
| Someone forwards a photo of the code | Each code works only once and expires in about 2 minutes. |
| A person no longer works for you | Once suspended or terminated, their badge stops verifying. |
| Lent or lost phone | The badge asks for a fingerprint or secure face unlock every time it opens. |
| Badge on several phones | Only one active device per collaborator. |
| Exposed personal data | The code contains no personal data. The client sees only the minimum needed to identify. |
| Clients who do not want to install anything | They verify from the browser, also inside your company's website. |
| Knowing what happened | Sign-ins, verifications and staff changes are recorded without slowing operations. |

**Your brand, your installation.** Each company has its own installation and shares no data with others. The verification page carries your logo, colors and texts.

**Adjustable security.** You decide whether the code can be typed and how many characters it has. The longer it is, the harder it is to guess; for real use we recommend 6 or more.

## Simple, controlled administration

Human Resources manages staff from a web portal meant to be used only inside the company network. Access requires a password and a passkey, such as the computer's own fingerprint reader.

| Role | What it can do |
| --- | --- |
| Collaborator | Show their own badge. |
| Human Resources, viewer | See collaborators' data and status without changing them. |
| Human Resources, manager | Onboard, edit, suspend or terminate staff, regenerate passwords and manage Human Resources accounts. |
| Administrator | All of the above, plus enabling administrators and resetting their passkeys. |

## What is included

Gafete Digital brings the app, web verification and staff administration together in one solution.

| First version | Planned evolution |
| --- | --- |
| Android app for collaborators and clients | iPhone app (clients with an iPhone can already verify from the browser) |
| Verification from any browser | Identification of the verifying client |
| Web portal for Human Resources and Administrator | Audit history in the portal |
| Record of sign-ins, verifications and changes | Email invitation for collaborators |
| Optional client location | Pre-authorized visits and mandatory location |

To use their badge, each collaborator needs an Android phone with high-security (Class 3) biometrics, usually a fingerprint. Verification requires an internet connection.

## Technology behind it

Gafete Digital relies on widely used industry technologies, which makes it easier to maintain and evolve.

| Part of the solution | Technology | Purpose |
| --- | --- | --- |
| Mobile app | React Native and Expo | Collaborator badge and client scanning. |
| Verification page | React | Verify from any browser. |
| Admin portal | Angular | Manage staff and accounts. |
| Server | Node.js, NestJS and TypeScript | Enforce security and business rules. |
| Staff data | PostgreSQL | Store the official information. |
| Temporary codes | Valkey (Redis-compatible) | Validate quickly and make each code expire. |
| Activity log | RabbitMQ, PostgreSQL and immutable S3 object storage | Record what happened without slowing operations, so it cannot be altered afterwards. |
| Secure access | Phone biometrics and passkeys | Protect the badge and the portal. |
| Installation | Docker containers | Deploy consistently across environments. |

## License

Source-available for evaluation, not open source. You may view, clone, run with test data and modify the project to evaluate it; production or commercial use requires an agreement with the owner (managed service, self-hosted deployment or source code delivery). Full terms in [LICENSE.md](LICENSE.md) (Spanish, binding) and [LICENSE.en.md](LICENSE.en.md) (English reference translation). Contact: gmechasoft@gmail.com.

## Technical documentation

Verifiable digital badge system: unified Client/Collaborator mobile app, React web verification, Angular admin interface and NestJS backend. Entry points: the [HU-001](docs/stories/HU-001/README.en.md) story (requirements and acceptance criteria) and the [target architecture](docs/architecture/overview.en.md).

### Map

| Folder | Contents |
| --- | --- |
| [`stories/`](docs/stories/) | User stories. Each story is a `HU-NNN/` folder with its summary (`README`), functional and non-functional requirements. |
| [`architecture/`](docs/architecture/) | Target system architecture and cross-cutting technical discussions (e.g. analysis of reference projects and [coding conventions](docs/architecture/coding-conventions.en.md)). |
| [`adr/`](docs/adr/) | Architecture Decision Records, one per file: `ADR-NNN-<slug>`. |
| [`assets/`](docs/assets/) | Images used by the documentation and by this `README`. When an image contains text, its name carries the language suffix (`<name>.es.png`). |

### Conventions

- **Bilingual:** every document under `docs/` exists as `<name>.es.md` (source of truth) and `<name>.en.md` (translation). The root `README.md` is the exception because it is the GitHub landing page: it is in Spanish and this file is its translation. They are updated together.
- **Language-neutral identifiers:** `HU-NNN`, `RF-NN`, `RNF-<CAT>-NN` and `ADR-NNN` are the same in both versions, so they can be cited in code, tests and commits.
- **NFR categories:** `SEG` security, `PRI` privacy, `RND` performance, `ESC` scalability, `ARC` architecture, `MNT` maintainability, `UX` user experience.
- **ADR statuses:** `Proposed` → `Accepted` → (`Superseded by ADR-NNN` | `Deprecated`). While no code relies on an ADR, it is edited in its own file and reflects the current decision (history stays in git). Once code depends on it, it is no longer rewritten: it is amended or superseded by a new one.
- **Requirements vs. decisions:** requirements state *what* must hold; the *how* and its rationale go into ADRs or `docs/architecture/`.

### ADR index

| ADR | Title | Status |
| --- | --- | --- |
| [001](docs/adr/ADR-001-mobile-app.en.md) | Unified mobile app: React Native + Expo Go, Android-only, platform ports | Accepted |
| [002](docs/adr/ADR-002-collaborator-authentication-and-device-session.en.md) | Collaborator authentication: strong biometrics, foreground lock, single revocable device session | Accepted |
| [003](docs/adr/ADR-003-redis-tokens-postgresql-master-data.en.md) | Redis for ephemeral tokens and PostgreSQL for master data | Accepted |
| [004](docs/adr/ADR-004-two-tier-async-audit.en.md) | Two-tier asynchronous audit via RabbitMQ | Accepted |
| [005](docs/adr/ADR-005-progressive-extensibility.en.md) | Progressive extensibility (clients, location, visits) | Accepted |
| [006](docs/adr/ADR-006-domain-validation-sdk.en.md) | Domain validation SDK | Accepted |
| [007](docs/adr/ADR-007-explicit-mapping-and-factories.en.md) | Explicit mappers and `create` / `reconstitute` factories | Accepted |
| [008](docs/adr/ADR-008-error-taxonomy-and-http-mapping.en.md) | Error taxonomy and a single HTTP translation | Accepted |
| [009](docs/adr/ADR-009-backend-architecture.en.md) | Backend architecture: pnpm monorepo, per-layer packages, two APIs in separate processes | Accepted; amended by 019 |
| [010](docs/adr/ADR-010-identifiers-and-qr-tokens.en.md) | UUIDv7 identifiers and opaque verification codes | Accepted |
| [011](docs/adr/ADR-011-angular-admin-web.en.md) | Angular admin web interface | Accepted |
| [012](docs/adr/ADR-012-initial-access-provisioning-port.en.md) | Initial access provisioning port | Accepted |
| [013](docs/adr/ADR-013-passkey-second-factor-for-admin-web.en.md) | Passkey second factor for the web interface | Accepted |
| [014](docs/adr/ADR-014-admin-setup-and-recovery-code.en.md) | Server code for the first Administrator and recovery | Accepted |
| [015](docs/adr/ADR-015-admin-web-session.en.md) | Admin web session: HttpOnly cookie, server-side session and a capped "Keep me signed in" | Accepted |
| [016](docs/adr/ADR-016-web-verification-and-manual-code.en.md) | Browser verification: lightweight React web app, embeddable via iframe, and a single configurable code | Accepted |
| [017](docs/adr/ADR-017-workspace-tooling-baseline.en.md) | Workspace tooling baseline: versions, ESM, Vitest, ESLint, contracts, logging and local environment | Accepted; amended by 018, 019 and 020 |
| [018](docs/adr/ADR-018-password-hashing-argon2id-node-crypto.en.md) | Password hashing with Argon2id from `node:crypto`, on the latest stable Node release | Accepted |
| [019](docs/adr/ADR-019-process-configuration-runtime-common.en.md) | Process configuration and startup: the `runtime-common` package and one schema per adapter | Accepted |
| [020](docs/adr/ADR-020-frontend-scaffolding.en.md) | Frontend scaffolding: layers, Expo versions, typed API client, tests and lint | Accepted |
| [021](docs/adr/ADR-021-collaborator-onboarding.en.md) | Collaborator onboarding: data, initial credential and authorization in the application layer | Accepted |
| [022](docs/adr/ADR-022-typeorm-persistence-and-integration-tests.en.md) | TypeORM persistence: unit of work, uniqueness and integration tests | Accepted |
| [023](docs/adr/ADR-023-chosen-passwords-sign-in-limits-and-setup-flow.en.md) | Chosen passwords, sign-in attempt limits and the first-Administrator wizard flow | Accepted |
| [024](docs/adr/ADR-024-admin-sign-in-and-session-api.en.md) | Sign-in and session API of the admin web app | Accepted |
